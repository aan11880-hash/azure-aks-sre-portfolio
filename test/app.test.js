'use strict';
const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const { createHandler, resetForTest } = require('../src/app');

beforeEach(resetForTest);
async function withServer(handler, fn) {
  const server = http.createServer(handler);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  try { return await fn(`http://127.0.0.1:${server.address().port}`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
test('health, readiness, quote and metrics are deterministic', async () => withServer(createHandler({ drillToken: 'test' }), async base => {
  assert.equal((await fetch(`${base}/healthz`)).status, 200);
  assert.equal((await fetch(`${base}/readyz`)).status, 200);
  const quote = await (await fetch(`${base}/api/v1/quote`)).json();
  assert.equal(quote.service, 'reliability-api');
  const metrics = await (await fetch(`${base}/metrics`)).text();
  assert.match(metrics, /reliability_api_requests_total 1/);
}));
test('fault injection requires token and records failure', async () => withServer(createHandler({ drillToken: 'test', slowMs: 1 }), async base => {
  assert.equal((await fetch(`${base}/api/v1/quote?fault=error`)).status, 403);
  assert.equal((await fetch(`${base}/api/v1/quote?fault=error`, { headers: { 'x-drill-token': 'test' } })).status, 503);
  assert.match(await (await fetch(`${base}/metrics`)).text(), /reliability_api_failures_total 1/);
}));
test('unsupported methods and paths are explicit', async () => withServer(createHandler(), async base => {
  assert.equal((await fetch(`${base}/missing`)).status, 404);
  assert.equal((await fetch(`${base}/healthz`, { method: 'POST' })).status, 405);
}));
