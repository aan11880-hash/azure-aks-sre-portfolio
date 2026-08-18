# Validation report

- 実行日時: 2026-08-18 (Asia/Tokyo)
- 実行場所: Windows PowerShell 7.6.3 / Node v24.18.0 / npm 11.16.0
- Azure 認証・resource creation: 実施なし
- License: 未選択（この baseline に `LICENSE` ファイルは含まれない）

## VERIFIED_LOCAL

| コマンド | 観測結果 |
|---|---|
| `npm test` | PASS: 3 tests / 0 failures（health/readiness/quote/metrics、fault auth/error counter、404/405） |
| `npm run validate` | PASS: 11 checks / 0 failures（identity、runbook、deploy runner、container evidence guardrail を含む） |
| `npm ci --ignore-scripts` | PASS: audited 1 package / 0 vulnerabilities（外部 runtime dependencies なし） |

## Pre-rename historical verified GitHub Actions baseline

- Implementation commit: `5f9e948f2c55a5b79374f103f2b05eeea6c5f99c`
- Workflow run (pre-rename repository; link resolves through the renamed repository): [32110450686](https://github.com/aan11880-hash/azure-aks-sre-blueprint/actions/runs/32110450686) — **success**
- The run succeeded for `npm ci` / `npm test` / `npm run validate`; Terraform `fmt`, `init -backend=false`, `validate`; Helm lint and dev/prod render; kubeconform; Trivy; and blocking Checkov Terraform/Kubernetes/Dockerfile jobs.
- The container job succeeded for image build/push with SBOM/provenance and attestation push.
- Image tag: `sha-5f9e948f2c55a5b79374f103f2b05eeea6c5f99c`
- Pre-rename full GHCR URI (preserved historical artifact): `ghcr.io/aan11880-hash/azure-aks-sre-portfolio/reliability-api:sha-5f9e948f2c55a5b79374f103f2b05eeea6c5f99c`
- Subject digest: `sha256:915f9df64e9cc3f788a8802aac315fab69cefb9c6a7f10d38c66eaf933a16d24`
- Attestation (pre-rename artifact; link resolves through the renamed repository): [GitHub attestation 41292773](https://github.com/aan11880-hash/azure-aks-sre-blueprint/attestations/41292773)
- Pre-rename GHCR package public visibility / anonymous pull is **UNVERIFIED**: push succeeded, but the token used for verification lacked `read:packages`, so anonymous pull was not measured.
- This is an as-of baseline for the pre-rename implementation commit. Later rename/docs commits do not retroactively change the result of this run.

## Post-rename verified baseline（fixed as of 2026-08-18）

- Rename implementation commit: `b8b892173f58e89ca15d786bf4e0def5cf8eefa8`
- Workflow run: [32123820928](https://github.com/aan11880-hash/azure-aks-sre-blueprint/actions/runs/32123820928) — **success**。`test-and-validate` と `container` の両 job が成功。
- The run succeeded for npm, Terraform `fmt`/`init -backend=false`/`validate`, Helm lint/render, kubeconform, Trivy, blocking Checkov, container build/push, SBOM/provenance, and attestation.
- Image: `ghcr.io/aan11880-hash/azure-aks-sre-blueprint/reliability-api:sha-b8b892173f58e89ca15d786bf4e0def5cf8eefa8`
- Subject digest: `sha256:201247f4c51e94643dab051422320db5660e69d68834bc82e3dae3684d50d642`
- Attestation: [GitHub attestation 41320109](https://github.com/aan11880-hash/azure-aks-sre-blueprint/attestations/41320109)
- Anonymous GHCR manifest accessibility: **VERIFIED**。Unauthenticated manifest `HEAD` returned HTTP 200 and `Docker-Content-Digest` matched the subject digest. This does not claim AKS pull or runtime success.
- This is a fixed-as-of baseline for the rename implementation commit. The final docs-only commit will have its own later CI run and is not retroactively represented here.

## NOT_RUN_LOCALLY（Windows tool 不在）

初回 Windows tool probe で `docker`, `kubectl`, `helm`, `terraform`, `kind`, `trivy`, `checkov`, `az` は利用不可。このため次はローカルでは実行していません。上記 GitHub Actions baseline は別環境での実測です。

- Docker multi-stage build / container runtime user / image scan / SBOM（GitHub Actions では成功）
- `terraform fmt`, `terraform init`, `terraform validate`（GitHub Actions では成功）、provider schema validation の追加確認、plan/apply
- `helm lint`, `helm template`, kubeconform（GitHub Actions では成功）、kind smoke

## Azure / runtime boundary

次は **NOT_RUN / REQUIRES_AZURE** です。GitHub Actions の build/push は AKS deploy の証拠ではありません。

- Azure login、OIDC federation、Terraform plan/apply、resource creation、AKS/ACR/Monitor/Grafana 接続
- AKS pull/rollout/deploy、Azure Monitor ingest、Grafana query、alert delivery、SLO measurement
- 負荷試験、zone/node failure、game day、rollback、RTO/MTTR、cost measurement

## GitHub Actions

上記の pre-rename historical baseline と post-rename fixed-as-of baseline が `main` push の CI と container job の実測です。`deploy-approved` は private-network runner、Environment approval、OIDC federated credential、Azure/AKS variables が未構成のため **NOT_RUN** です。

## Evidence boundary

GitHub Actions baseline は記載した commit の CI/container checks の成功を示しますが、Terraform provider または Helm renderer による Azure apply、AKS rollout、Azure runtime 成功の代替ではありません。ACR は public endpoint＋admin 無効＋Entra `AcrPull` で、Private Link/DNS は未実装です。Managed Prometheus は Azure CRD、DCE/DCR/association、Azure rule group/action group を宣言していますが、実 scrape/evaluation/notification は未確認です。

## 再検証（Managed Prometheus 整合性修正後）

- `npm test`: PASS 3 tests / 0 failures、duration 132.5656ms
- `npm run validate`: PASS 11 checks / 0 failures。Azure CRD、ama-metrics NetworkPolicy、Azure rule/action path、prod HPA/PDB、prod CI render、公開 identity、self-hosted deploy guardrail を含む
- `npm ci --ignore-scripts`: PASS、audited 1 package / 0 vulnerabilities
