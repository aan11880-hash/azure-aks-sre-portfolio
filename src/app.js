'use strict';

const state = {
  startedAt: Date.now(), requests: 0, failures: 0, inflight: 0,
  latencyBuckets: new Map([[0.05, 0], [0.1, 0], [0.25, 0], [0.5, 0], [1, 0], [2.5, 0], [5, 0], [Infinity, 0]])
};

function parseFault(url, headers, token) {
  const requested = url.searchParams.get('fault') || 'none';
  const allowed = new Set(['none', 'error', 'slow']);
  if (!allowed.has(requested)) return { error: 'fault must be none, error, or slow' };
  if (requested !== 'none' && (!token || headers['x-drill-token'] !== token)) return { unauthorized: true };
  return { mode: requested };
}

function observe(seconds, failed) {
  state.requests += 1;
  if (failed) state.failures += 1;
  for (const [bound, count] of state.latencyBuckets) {
    if (seconds <= bound) state.latencyBuckets.set(bound, count + 1);
  }
}

function metrics() {
  const lines = [
    '# HELP reliability_api_requests_total Completed API requests.',
    '# TYPE reliability_api_requests_total counter',
    `reliability_api_requests_total ${state.requests}`,
    '# HELP reliability_api_failures_total Failed API requests.',
    '# TYPE reliability_api_failures_total counter',
    `reliability_api_failures_total ${state.failures}`,
    '# HELP reliability_api_inflight_requests Current API requests.',
    '# TYPE reliability_api_inflight_requests gauge',
    `reliability_api_inflight_requests ${state.inflight}`,
    '# HELP reliability_api_request_duration_seconds Request duration.',
    '# TYPE reliability_api_request_duration_seconds histogram'
  ];
  for (const [bound, count] of state.latencyBuckets) {
    lines.push(`reliability_api_request_duration_seconds_bucket{le="${bound === Infinity ? '+Inf' : bound}"} ${count}`);
  }
  lines.push(`reliability_api_request_duration_seconds_count ${state.requests}`, '');
  return lines.join('\n');
}

function json(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8', 'content-length': Buffer.byteLength(data), 'cache-control': 'no-store' });
  res.end(data);
}

function createHandler(options = {}) {
  const drillToken = options.drillToken ?? process.env.DRILL_TOKEN;
  const slowMs = Number(options.slowMs ?? process.env.DRILL_SLOW_MS ?? 1200);
  const readyAfterMs = Number(options.readyAfterMs ?? process.env.READY_AFTER_MS ?? 0);
  return async function handler(req, res) {
    const url = new URL(req.url, 'http://localhost');
    if (req.method !== 'GET') return json(res, 405, { error: 'method_not_allowed' });
    if (url.pathname === '/healthz') return json(res, 200, { status: 'ok' });
    if (url.pathname === '/readyz') {
      const ready = Date.now() - state.startedAt >= readyAfterMs;
      return json(res, ready ? 200 : 503, { status: ready ? 'ready' : 'not_ready' });
    }
    if (url.pathname === '/metrics') {
      const body = metrics();
      res.writeHead(200, { 'content-type': 'text/plain; version=0.0.4; charset=utf-8' });
      return res.end(body);
    }
    if (url.pathname !== '/api/v1/quote') return json(res, 404, { error: 'not_found' });
    const fault = parseFault(url, req.headers, drillToken);
    if (fault.error) return json(res, 400, { error: fault.error });
    if (fault.unauthorized) return json(res, 403, { error: 'drill_token_required' });
    state.inflight += 1;
    const started = process.hrtime.bigint();
    let failed = false;
    try {
      if (fault.mode === 'slow') await new Promise(resolve => setTimeout(resolve, slowMs));
      if (fault.mode === 'error') { failed = true; return json(res, 503, { error: 'injected_failure' }); }
      return json(res, 200, { service: 'reliability-api', quote: 'Small, reversible changes reduce risk.', version: process.env.APP_VERSION || 'dev' });
    } finally {
      state.inflight -= 1;
      observe(Number(process.hrtime.bigint() - started) / 1e9, failed);
    }
  };
}

function resetForTest() {
  state.startedAt = Date.now(); state.requests = 0; state.failures = 0; state.inflight = 0;
  for (const key of state.latencyBuckets.keys()) state.latencyBuckets.set(key, 0);
}

module.exports = { createHandler, resetForTest };
