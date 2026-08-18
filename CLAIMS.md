# Evidence / claims ledger

更新日: 2026-08-18。状態は「確認した境界」を示し、上位状態を暗黙に含まない。

| 状態 | 主張 | 証拠 / 限界 |
|---|---|---|
| VERIFIED_LOCAL | Node の単体・HTTP 統合テストが成功 | `npm test` の実測。Azure/Kubernetes を含まない |
| VERIFIED_LOCAL | 横断不変条件と JSON parse が成功 | `npm run validate` の実測 |
| STATIC_VALIDATED | Terraform は network/identity/RBAC/monitor/policy/cost guardrail をコード化 | 目視＋プロジェクト検査。ローカル Terraform CLI は不在だが、下記 historical CI baseline で `fmt`/`init`/`validate` が success |
| STATIC_VALIDATED | Helm は probes/security/HPA/PDB/spread/NetworkPolicy と Azure `azmonitoring` ServiceMonitor をコード化 | ama-metrics の namespace/label を静的照合。ローカル Helm CLI は不在だが、下記 historical CI baseline で lint/dev/prod render が success |
| STATIC_VALIDATED | Azure Monitor Prometheus rule group → Action Group → runbook URL を Terraform に実装 | metric/resource/action/runbook を横断検査。Azure 上の評価・通知は未実施。prod は通知 email 必須 |
| VERIFIED_GITHUB_CI | pre-rename の GitHub-hosted CI が Node、Terraform、Helm、kubeconform、Trivy、分割した blocking Checkov を実行 | 下記の歴史的 baseline run `32110450686` が success。Azure deploy ではない |
| VERIFIED_GITHUB_CI | pre-rename の container job が GHCR image、SBOM、provenance attestation を生成 | 下記 baseline の旧 image URI、subject digest、attestation URL を記録。AKS rollout ではない |
| PENDING | rename 後の `azure-aks-sre-blueprint` CI/GHCR evidence | supervisor から新名称での run URL が未提供。新 GHCR package の public visibility / anonymous pull は **UNVERIFIED** |
| REQUIRES_AZURE | AKS/ACR/Monitor/Grafana の作成、接続、OIDC、権限、実費 | 認証も `plan/apply` もしていない |
| REQUIRES_AZURE | private AKS DNS・通信、ACR Private Link 化、Managed Prometheus scrape/rule evaluation/Action Group delivery | Azure 上で統合確認が必要。現 IaC の ACR endpoint は public＋認証必須 |
| NOT_RUN_LOCALLY | Docker build、non-root runtime、image scan/SBOM/attestation の Windows 実行 | ローカル Docker 不在。ただし下記 GitHub Actions baseline では container build/scan/SBOM/attestation が success |
| NOT_RUN_LOCALLY | Helm lint/render/kubeconform、Terraform fmt/validate の Windows 実行 | ローカル CLI 不在。ただし下記 GitHub Actions baseline では各チェックが success。`plan` は未実施 |
| NOT_RUN | 負荷試験、zone/node 障害、game day、rollback、RTO/MTTR | 未観測。性能・復旧成果は主張しない |

## GitHub Actions

### Pre-rename historical verified baseline（2026-08-18）

- Implementation commit: `5f9e948f2c55a5b79374f103f2b05eeea6c5f99c`
- Workflow run (pre-rename repository; link resolves through the renamed repository): [32110450686](https://github.com/aan11880-hash/azure-aks-sre-blueprint/actions/runs/32110450686) — **success**
- `npm ci` / `npm test` / `npm run validate`、Terraform `fmt` / `init -backend=false` / `validate`、Helm lint、dev/prod render、kubeconform、Trivy、blocking Checkov（Terraform/Kubernetes/Dockerfile）が成功。
- Container build/push と SBOM/provenance 生成、attestation push が成功。
- Image tag: `sha-5f9e948f2c55a5b79374f103f2b05eeea6c5f99c`
- Pre-rename full GHCR URI (preserved historical artifact): `ghcr.io/aan11880-hash/azure-aks-sre-portfolio/reliability-api:sha-5f9e948f2c55a5b79374f103f2b05eeea6c5f99c`
- Subject digest: `sha256:915f9df64e9cc3f788a8802aac315fab69cefb9c6a7f10d38c66eaf933a16d24`
- Attestation (pre-rename artifact; link resolves through the renamed repository): [GitHub attestation 41292773](https://github.com/aan11880-hash/azure-aks-sre-blueprint/attestations/41292773)
- Pre-rename GHCR package の public visibility / anonymous pull は **UNVERIFIED**。push は成功したが、確認時の token に `read:packages` がなく、匿名 pull の実測はしていない。
- これは rename 前の上記 commit 時点の証拠 baseline であり、その後の rename/docs commit はこの run の結果を遡及変更しない。新名称の CI/GHCR evidence は **PENDING**。`deploy-approved` は private runner、Environment approval、OIDC、Azure variables が未構成のため **NOT_RUN**。

詳細な当日結果は `validation-report.md`。この台帳はデプロイ済み、Microsoft 認定、可用性達成を意味しない。
