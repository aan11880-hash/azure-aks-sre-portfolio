# Azure AKS Reliability Blueprint — SRE Reference Implementation

[![CI](https://github.com/aan11880-hash/azure-aks-sre-blueprint/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/aan11880-hash/azure-aks-sre-blueprint/actions/workflows/ci.yml)

Azure / AKS / SRE コンサルティングの設計判断を、動く小さな API から IaC、運用まで一本につないだ日本語主体のリファレンス実装です。架空の stateless quote API は health/readiness/Prometheus metrics と認可付き deterministic fault injection を持ちます。**これは Azure 設計、ローカル検証、GitHub Actions の証拠を示すリファレンス実装であり、Azure には未デプロイで、課金リソースは一切作成していません。** 実測範囲は [CLAIMS.md](CLAIMS.md) と [validation report](validation-report.md) に分離しています。

面接で最初に確認してほしいもの: [証拠台帳](CLAIMS.md)、[CI workflow](.github/workflows/ci.yml)、[承認付き deploy workflow](.github/workflows/deploy.yml)、[runbook](ops/runbooks/high-error-rate.md)。

## アーキテクチャ

```mermaid
flowchart LR
  U["利用者 / Ingress"] --> NP["Cilium NetworkPolicy"]
  NP --> SVC["Service"] --> POD["API Pods / zones"]
  POD --> M["Managed Prometheus"] --> G["Azure Managed Grafana"]
  POD --> L["Log Analytics"]
  ACR["ACR / public endpoint + Entra auth"] --> POD
  GH["GitHub Actions / OIDC / approval"] --> ACR
  GH --> AKS["Private AKS"]
  TF["Terraform"] --> AKS
  TF --> ACR
  TF --> M
  M --> AL["SLO alerts"] --> RB["Runbooks / incident response"]
```

Azure CNI Overlay + Cilium で IP 消費を抑えつつ NetworkPolicy を強制し、system/apps pool を分離。Workload Identity/OIDC、local account 無効、Azure Policy、Defender、control-plane audit、Managed Prometheus（DCE/DCR association）を宣言します。workload scrape は Azure 専用 `azmonitoring.coreos.com/v1` ServiceMonitor、通信元は `kube-system` の `ama-metrics` に限定します。SLO rule/alert/action は Azure Monitor Prometheus rule group と Action Group で管理し、prod は通知先 email が必須です。Managed Grafana は追加費用のため既定 OFF。ACR は compact baseline では public endpoint＋Entra `AcrPull` です。

## 3分 quick start（Azure 不要）

要件: Node 22–24。依存 package はありません。

```powershell
cd C:\path\to\azure-aks-sre-blueprint
npm test
npm run validate
$env:DRILL_TOKEN = 'local-only-random-value'
npm start
# 別ターミナル
Invoke-RestMethod http://localhost:8080/healthz
Invoke-RestMethod http://localhost:8080/api/v1/quote
Invoke-WebRequest http://localhost:8080/metrics | Select-Object -Expand Content
Invoke-WebRequest 'http://localhost:8080/api/v1/quote?fault=error' -Headers @{'x-drill-token'='local-only-random-value'} -SkipHttpErrorCheck
```

fault は `none|error|slow` のみ。token 未設定/不一致なら injection を拒否します。Kubernetes では既存 Secret を参照し、既定 OFF。通常の readiness を fault で壊さないため、利用者系 SLI と platform health を別に診断できます。

Docker があれば `docker build -t reliability-api:local .`、`docker run --rm -p 8080:8080 reliability-api:local`。kind/Helm があれば digest またはローカル tag を明示し `helm lint` → `helm template` → dev values の順で確認してください。完全なコマンドは CI を参照。

## 5分面接デモ

1. 45秒: 上図と [CLAIMS.md](CLAIMS.md) を示し「Azure 未デプロイ」を先に宣言。
2. 60秒: `npm test` と API/metrics を実演。認可なし fault が 403、認可あり error が 503、failure counter が増えることを示す。
3. 60秒: Helm の non-root/read-only/probes/PDB/HPA/spread/NetworkPolicy と、prod/dev 差分を説明。
4. 60秒: Terraform の private cluster、Cilium overlay、Workload Identity、3-zone pools、Managed Prometheus DCR/rule group/action group を説明。
5. 75秒: [SLO](ops/SLO.md) → Azure Monitor rule group → Action Group → [error runbook](ops/runbooks/high-error-rate.md) → [game day](ops/GAME_DAY.md) → postmortem の閉ループを示す。

## 設計トレードオフ

- 可搬性より Azure managed services を優先。Azure ServiceMonitor は toggle、Azure rule group は Terraform 管理。OSS PrometheusRule は別 Operator 用 `ossPrometheusRule` として既定 OFF で、Azure addon は読み取らない。
- production 可用性のため各 pool 3 zone/3 nodes。一方 dev は最小1で費用を抑え、同等の耐障害性は主張しない。
- API server は private のため、deploy workflow は `self-hosted`, `linux`, `x64`, `aks-private` ラベルの runner、VPN/Private DNS、GitHub Environment approval が必要。通常の CI は GitHub-hosted Ubuntu で実行する。ACR はこの compact baseline では public endpoint＋認証必須とし、Private Link 化との完成度/再利用性の差を明示する。
- HPA は CPU の簡潔な入口。実運用では Managed Prometheus adapter/KEDA と request-rate 指標を評価する。
- AKS version は region rollout が変動するので Terraform 既定は service-selected。apply 前に region 版を確認して pin する。

## リポジトリ案内

```text
src/, test/                  dependency-free API + tests
infra/                       AKS/ACR/Monitor Terraform
helm/reliability-api/        workload chart + dev/prod values
ops/                         SLO, alerts, dashboard, runbooks, game day
.github/workflows/           PR validation, signed evidence, approved OIDC deploy
.github/dependabot.yml       npm と GitHub Actions の更新設定
scripts/validate.mjs         Azure credentials不要の横断検査
CLAIMS.md                    証拠境界
validation-report.md         この環境での実測結果
SECURITY.md                  脆弱性報告の窓口と秘密情報の扱い
CONTRIBUTING.md              小さな変更と証拠境界の手順
```

## Delivery / security

PR は test、Terraform、Helm の dev/prod 両 render、kubeconform、Trivy、Checkov を gate。main の container job は `ghcr.io/aan11880-hash/azure-aks-sre-blueprint/reliability-api:sha-<commit>` を公開し、build digest に対する SBOM/provenance attestation を発行します。rename implementation commit `b8b892173f58e89ca15d786bf4e0def5cf8eefa8` の fixed-as-of [CI run 32123820928](https://github.com/aan11880-hash/azure-aks-sre-blueprint/actions/runs/32123820928) は success で、新 GHCR image の anonymous manifest accessibility は subject digest `sha256:201247f4c51e94643dab051422320db5660e69d68834bc82e3dae3684d50d642` との一致により verified です。詳細は [CLAIMS.md](CLAIMS.md) と [validation report](validation-report.md) を参照してください。これは image build/publish の証拠であり、AKS rollout の証拠ではありません。

deploy は手動 `workflow_dispatch`、GitHub Environment reviewer、Azure federated credential (OIDC) を前提とし、client secret は使いません。private AKS に到達できる `self-hosted`, `linux`, `x64`, `aks-private` runner だけを選び、入力 digest を Helm に渡して `--atomic --wait` します。runner、Environment approval、OIDC federated credential、Azure/AKS variables は未構成なので、[deploy workflow](.github/workflows/deploy.yml) は **NOT_RUN** です。Azure 認証・plan/apply・resource creation・rollout・SLO/障害測定の結果をこのリポジトリは主張しません。

## 費用と破棄

課金要因は AKS node VM、Standard AKS tier(prod)、ACR、Defender、Log Analytics ingest、Managed Prometheus、opt-in Grafana、通信。価格は契約/リージョン/時点で変わるため [Azure Pricing Calculator](https://azure.microsoft.com/pricing/calculator/) で plan 前に見積もります。`terraform apply` は CI に含めていません。

破棄は対象 subscription/tenant/workspace、resource group `rg-<prefix>-<env>`、Terraform plan の削除件数、保持すべき logs/ACR images、resource locks を人が再確認し、`terraform plan -destroy` を承認してから `terraform destroy`。state/backend と外部 Private DNS は別管理の可能性があります。削除は復元不能になり得ます。

## 公式リファレンス（2026-08-18 確認）

- [AKS supported Kubernetes versions](https://learn.microsoft.com/azure/aks/supported-kubernetes-versions) — version はリージョンごとに apply 直前確認
- [AKS baseline architecture](https://learn.microsoft.com/azure/architecture/reference-architectures/containers/aks/baseline-aks)
- [Azure CNI Overlay](https://learn.microsoft.com/azure/aks/azure-cni-overlay) / [Cilium data plane](https://learn.microsoft.com/azure/aks/azure-cni-powered-by-cilium)
- [Microsoft Entra Workload ID on AKS](https://learn.microsoft.com/azure/aks/workload-identity-overview)
- [Managed Prometheus / Grafana for AKS](https://learn.microsoft.com/azure/azure-monitor/containers/kubernetes-monitoring-enable)
- [Managed Prometheus ServiceMonitor CRD](https://learn.microsoft.com/azure/azure-monitor/containers/prometheus-metrics-scrape-crd) / [Prometheus rule groups](https://learn.microsoft.com/azure/azure-monitor/essentials/prometheus-rule-groups)
- [AKS system node pools](https://learn.microsoft.com/azure/aks/use-system-pools)
- [Kubernetes Pod Security Standards](https://kubernetes.io/docs/concepts/security/pod-security-standards/), [Probes](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/), [PDB](https://kubernetes.io/docs/tasks/run-application/configure-pdb/), [NetworkPolicy](https://kubernetes.io/docs/concepts/services-networking/network-policies/)

## 採用側への確認ポイント

`CLAIMS.md` の正直な境界、Terraform の production precondition、fault injection の閉鎖性、metric 名の cross-file test、rollback が「旧版へ戻す」だけでなく互換性/観測/停止条件を含む点をレビューしてください。
