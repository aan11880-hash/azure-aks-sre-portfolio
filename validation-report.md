# Validation report

- 実行日時: 2026-08-18 (Asia/Tokyo)
- 実行場所: Windows PowerShell 7.6.3 / Node v24.18.0 / npm 11.16.0
- Azure 認証・resource creation: 実施なし

## VERIFIED_LOCAL

| コマンド | 観測結果 |
|---|---|
| `npm test` | PASS: 3 tests / 0 failures（health/readiness/quote/metrics、fault auth/error counter、404/405） |
| `npm run validate` | PASS: 11 checks / 0 failures（identity、runbook、deploy runner、container evidence guardrail を含む） |
| `npm ci --ignore-scripts` | PASS: audited 1 package / 0 vulnerabilities（外部 runtime dependencies なし） |

## NOT_RUN（ツール不在）

初回 tool probe で `docker`, `kubectl`, `helm`, `terraform`, `kind`, `trivy`, `checkov`, `az` は利用不可。このため次は実行していません。

- Docker multi-stage build / container runtime user / image scan / SBOM
- `terraform fmt`, `terraform init`, `terraform validate`, provider schema validation, plan/apply
- `helm lint`, `helm template`, kubeconform、kind smoke
- Azure Monitor ingest、Grafana query、AKS pull/rollout、alert delivery
- 負荷/zone failure/game day/rollback/recovery timing

## GitHub Actions

公開後に `main` push の CI と container job を実測し、最終 run URL、conclusion、生成された GHCR image の digest/SBOM/provenance をこの欄へ追記します。deploy workflow は private-network runner、Environment approval、OIDC federated credential、Azure/AKS variables が未構成のため **NOT_RUN** です。

## Evidence boundary

静的検査は Terraform provider または Helm renderer の代替ではありません。CI は dev/prod の両 render と専用 CLI/scans を実行する定義ですが、この report は CI 成功も Azure 成功も主張しません。ACR は public endpoint＋admin 無効＋Entra `AcrPull` で、Private Link/DNS は未実装です。Managed Prometheus は Azure CRD、DCE/DCR/association、Azure rule group/action group を宣言していますが、実 scrape/evaluation/notification は未確認です。

## 再検証（Managed Prometheus 整合性修正後）

- `npm test`: PASS 3 tests / 0 failures、duration 132.5656ms
- `npm run validate`: PASS 11 checks / 0 failures。Azure CRD、ama-metrics NetworkPolicy、Azure rule/action path、prod HPA/PDB、prod CI render、公開 identity、self-hosted deploy guardrail を含む
- `npm ci --ignore-scripts`: PASS、audited 1 package / 0 vulnerabilities
