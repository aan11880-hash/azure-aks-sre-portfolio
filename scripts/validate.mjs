import { readFile, readdir, stat } from 'node:fs/promises';
import { join, relative } from 'node:path';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const checks = [];
async function text(path) { return readFile(join(root, path), 'utf8'); }
async function check(name, fn) {
  try { await fn(); checks.push({ name, status: 'PASS' }); }
  catch (error) { checks.push({ name, status: 'FAIL', detail: error.message }); }
}
async function files(dir = root) {
  const out = [];
  for (const entry of await readdir(dir)) {
    if (entry === '.git' || entry === 'node_modules') continue;
    const full = join(dir, entry); const info = await stat(full);
    if (info.isDirectory()) out.push(...await files(full)); else out.push(full);
  }
  return out;
}

await check('required blueprint files exist', async () => {
  for (const path of ['README.md','CLAIMS.md','SECURITY.md','CONTRIBUTING.md','Dockerfile','infra/main.tf','helm/reliability-api/Chart.yaml','ops/SLO.md','ops/GAME_DAY.md','.github/workflows/ci.yml','.github/workflows/deploy.yml','.github/dependabot.yml']) assert.ok((await text(path)).length > 20, path);
});
await check('JSON artifacts parse', async () => {
  for (const path of ['package.json','helm/reliability-api/values.schema.json','ops/grafana/dashboard.json']) JSON.parse(await text(path));
});
await check('application metric names match monitoring assets', async () => {
  const app = await text('src/app.js'); const rule = await text('infra/main.tf'); const dashboard = await text('ops/grafana/dashboard.json');
  for (const metric of ['reliability_api_requests_total','reliability_api_failures_total','reliability_api_request_duration_seconds_bucket']) {
    assert.match(app, new RegExp(metric)); assert.match(rule + dashboard, new RegExp(metric));
  }
});
await check('Azure Managed Prometheus scrape and alert path is coherent', async () => {
  const sm = await text('helm/reliability-api/templates/servicemonitor.yaml');
  const np = await text('helm/reliability-api/templates/networkpolicy.yaml');
  const tf = await text('infra/main.tf');
  assert.match(sm, /apiVersion: azmonitoring\.coreos\.com\/v1/);
  for (const limit of ['labelLimit: 63','labelNameLengthLimit: 511','labelValueLengthLimit: 1023']) assert.ok(sm.includes(limit), limit);
  assert.match(np, /kubernetes\.io\/metadata\.name: kube-system/);
  assert.match(np, /rsName: ama-metrics/);
  for (const token of ['azurerm_monitor_alert_prometheus_rule_group','azurerm_monitor_action_group','action_group_id','runbook_url','sre_alert_email']) assert.ok(tf.includes(token), token);
  assert.match(tf, /scopes\s*=\s*\[azurerm_monitor_workspace\.main\.id\]/);
  assert.doesNotMatch(tf, /scopes\s*=\s*\[[^\]]*azurerm_kubernetes_cluster/);
});
await check('production HPA, PDB, and CI render path are coherent', async () => {
  const prod = await text('helm/reliability-api/values/prod.yaml');
  const ci = await text('.github/workflows/ci.yml');
  assert.match(prod, /minReplicas:\s*3/);
  assert.match(prod, /minAvailable:\s*2/);
  assert.match(prod, /ossPrometheusRule:\s*\{ enabled: false/);
  assert.match(ci, /values\/prod\.yaml/);
  assert.match(ci, /rendered-prod\.yaml/);
});
await check('public identity and deployment guardrails are coherent', async () => {
  const identity = 'aan11880-hash/azure-aks-sre-blueprint';
  const readme = await text('README.md');
  const values = await text('helm/reliability-api/values.yaml');
  const tf = await text('infra/main.tf');
  const vars = await text('infra/variables.tf');
  const rule = await text('helm/reliability-api/templates/prometheusrule.yaml');
  const ci = await text('.github/workflows/ci.yml');
  const deploy = await text('.github/workflows/deploy.yml');
  const all = [readme, values, tf, rule, ci, deploy].join('\n');
  assert.match(readme, new RegExp(identity));
  assert.match(values, /ghcr\.io\/aan11880-hash\/azure-aks-sre-blueprint\/reliability-api/);
  for (const path of ['high-error-rate.md', 'high-latency.md']) {
    assert.match(tf, new RegExp(`github\\.com/${identity}/blob/main/ops/runbooks/${path}`));
    assert.match(rule, new RegExp(`github\\.com/${identity}/blob/main/ops/runbooks/${path}`));
  }
  assert.doesNotMatch(all, /ORG\/REPO|ghcr\.io\/example|example\/reliability-api/);
  const legacyWord = ['port', 'folio'].join('');
  const legacySlug = ['azure-aks-sre', legacyWord].join('-');
  const legacyJapanese = '\u30dd\u30fc\u30c8\u30d5\u30a9\u30ea\u30aa';
  assert.doesNotMatch(all, new RegExp(`${legacySlug}|${legacyWord}|${legacyJapanese}`, 'i'));
  assert.match(vars, /owner\s*=\s*"blueprint"/);
  assert.match(ci, /ghcr\.io\/\$\{\{ github\.repository \}\}\/reliability-api/);
  assert.match(ci, /org\.opencontainers\.image\.source=https:\/\/github\.com\/\$\{\{ github\.repository \}\}/);
  assert.match(ci, /org\.opencontainers\.image\.revision=\$\{\{ github\.sha \}\}/);
  assert.match(ci, /provenance:\s*true/);
  assert.match(ci, /sbom:\s*true/);
  assert.match(ci, /attest-build-provenance@v2/);
  assert.match(deploy, /workflow_dispatch/);
  assert.match(deploy, /runs-on:\s*\[self-hosted,\s*linux,\s*x64,\s*aks-private\]/);
  assert.doesNotMatch(deploy, /runs-on:\s*ubuntu-/);
  assert.match(deploy, /id-token:\s*write/);
  assert.match(deploy, /--atomic/);
  assert.match(deploy, /--wait/);
  assert.match(deploy, /IMAGE_REPOSITORY:\s*ghcr\.io\/\$\{\{ github\.repository \}\}\/reliability-api/);
});
await check('container and pod run non-root with restricted security', async () => {
  assert.match(await text('Dockerfile'), /USER 10001:10001/);
  const deployment = await text('helm/reliability-api/templates/deployment.yaml');
  for (const token of ['runAsNonRoot: true','readOnlyRootFilesystem: true','allowPrivilegeEscalation: false','drop: ["ALL"]','seccompProfile']) assert.ok(deployment.includes(token), token);
});
await check('Helm resilience objects and probes are present', async () => {
  const all = (await Promise.all((await files(join(root, 'helm'))).map(p => readFile(p, 'utf8')))).join('\n');
  for (const token of ['startupProbe','readinessProbe','livenessProbe','HorizontalPodAutoscaler','PodDisruptionBudget','NetworkPolicy','topologySpreadConstraints','ServiceMonitor','PrometheusRule']) assert.ok(all.includes(token), token);
});
await check('Terraform production controls are present', async () => {
  const tf = (await Promise.all((await files(join(root, 'infra'))).map(p => readFile(p, 'utf8')))).join('\n');
  const normalized = tf.replace(/\s+/g, ' ');
  for (const token of ['workload_identity_enabled = true','oidc_issuer_enabled = true','local_account_disabled = true','azure_policy_enabled = true','network_data_plane = "cilium"','azurerm_monitor_workspace','azurerm_monitor_data_collection_rule','azurerm_monitor_data_collection_rule_association','azurerm_monitor_alert_prometheus_rule_group','azurerm_monitor_action_group','Microsoft-PrometheusMetrics','Monitoring Data Reader','azurerm_dashboard_grafana','AcrPull','zones = ["1", "2", "3"]']) assert.ok(normalized.includes(token), token);
  assert.doesNotMatch(tf, /default\s*=\s*\[\s*"0\.0\.0\.0\/0"/, 'public API CIDR cannot be a default');
});
await check('no credential-shaped assignments in tracked source', async () => {
  const source = (await Promise.all((await files()).filter(p => !p.endsWith('validation-report.md')).map(p => readFile(p, 'utf8')))).join('\n');
  const withoutWorkflowReferences = source.replace(/^.*\$\{\{[^}]+\}\}.*$/gm, '<workflow-reference>');
  assert.doesNotMatch(withoutWorkflowReferences, /(client_secret|password|access_key)\s*[:=]\s*["'][^"']+/i);
  assert.doesNotMatch(source, /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/);
});
await check('claims ledger uses all evidence states', async () => {
  const claims = await text('CLAIMS.md');
  for (const state of ['VERIFIED_LOCAL','STATIC_VALIDATED','VERIFIED_GITHUB_CI','REQUIRES_AZURE','NOT_RUN']) assert.ok(claims.includes(state), state);
});

for (const result of checks) console.log(`${result.status} ${result.name}${result.detail ? `: ${result.detail}` : ''}`);
if (checks.some(c => c.status === 'FAIL')) process.exitCode = 1;
