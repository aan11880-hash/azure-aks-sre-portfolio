# Evidence / claims ledger

更新日: 2026-08-18。状態は「確認した境界」を示し、上位状態を暗黙に含まない。

| 状態 | 主張 | 証拠 / 限界 |
|---|---|---|
| VERIFIED_LOCAL | Node の単体・HTTP 統合テストが成功 | `npm test` の実測。Azure/Kubernetes を含まない |
| VERIFIED_LOCAL | 横断不変条件と JSON parse が成功 | `npm run validate` の実測 |
| STATIC_VALIDATED | Terraform は network/identity/RBAC/monitor/policy/cost guardrail をコード化 | 目視＋プロジェクト検査。Terraform CLI 不在のため provider schema validation ではない |
| STATIC_VALIDATED | Helm は probes/security/HPA/PDB/spread/NetworkPolicy と Azure `azmonitoring` ServiceMonitor をコード化 | ama-metrics の namespace/label を静的照合。Helm CLI 不在のため render/lint は未実施 |
| STATIC_VALIDATED | Azure Monitor Prometheus rule group → Action Group → runbook URL を Terraform に実装 | metric/resource/action/runbook を横断検査。Azure 上の評価・通知は未実施。prod は通知 email 必須 |
| VERIFIED_GITHUB_CI | 公開後の GitHub-hosted CI が Node、Terraform、Helm、kubeconform、Trivy、Checkov を実行 | push run の URL と conclusion を下記 `GitHub Actions` 欄に記録。Azure deploy ではない |
| VERIFIED_GITHUB_CI | 公開後の container job が GHCR image、SBOM、provenance attestation を生成 | container run の URL、digest、GHCR の公開状態を下記欄に記録。AKS rollout ではない |
| REQUIRES_AZURE | AKS/ACR/Monitor/Grafana の作成、接続、OIDC、権限、実費 | 認証も `plan/apply` もしていない |
| REQUIRES_AZURE | private AKS DNS・通信、ACR Private Link 化、Managed Prometheus scrape/rule evaluation/Action Group delivery | Azure 上で統合確認が必要。現 IaC の ACR endpoint は public＋認証必須 |
| NOT_RUN | Docker build、non-root runtime、image scan/SBOM/attestation | Docker 不在。CI 定義のみ |
| NOT_RUN | Helm lint/render/kubeconform、Terraform fmt/validate/plan | CLI 不在。CI 定義のみ |
| NOT_RUN | 負荷試験、zone/node 障害、game day、rollback、RTO/MTTR | 未観測。性能・復旧成果は主張しない |

## GitHub Actions

公開後に `main` の CI と container job を実行し、最終 run URL、conclusion、GHCR の image/digest/attestation 状態をここへ追記します。`deploy-approved` は private runner、Environment approval、OIDC、Azure variables が未構成のため実行しません。

詳細な当日結果は `validation-report.md`。この台帳はデプロイ済み、Microsoft 認定、可用性達成を意味しない。
