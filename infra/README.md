# Terraform 運用メモ

このコードは設計レビュー用で、`terraform apply` は自動化していません。`prod` は private AKS、3-zone、system/apps 各3台以上、Standard tier を要求します。`dev` も既定で private ですが最小台数を1に落とします。Managed Grafana は費用を明確に opt-in にしています。

実行直前に `az aks get-versions --location japaneast -o table` で版を確認し、`kubernetes_version` を固定します。2026-08-18 時点の公式カレンダーでは 1.35 が GA ですが、リージョン展開はずれるため既定値は `null` です。Azure Linux 2.0 は廃止済みのため `AzureLinux`（Azure Linux 3 世代）を使用します。

```powershell
terraform init -backend=false
terraform fmt -check -recursive
terraform validate
terraform plan -out plan.tfplan
# 費用、private DNS/接続、plan を人が承認した場合だけ apply
terraform apply plan.tfplan
```

注意: コンパクトな基準線として ACR のデータ endpoint は public のままですが、admin account を無効化し kubelet identity の `AcrPull` のみにしています。インターネットから匿名 pull できる意味ではありません。本番 hub-spoke では Private Endpoint、`privatelink.azurecr.io` DNS、build runner/AKS の到達性を追加し、確認後に public access を無効化します。Managed Prometheus は DCE/DCR/AKS association を明示し、Grafana には workspace scope の `Monitoring Data Reader` を付与しますが、実データ到達は Azure 上で要確認です。

SLO の recording/alert rules は `azurerm_monitor_alert_prometheus_rule_group`、通知経路は Action Group です。dev で `sre_alert_email=null` の場合は receiver のない Action Groupとなり通知しません。prod は email 未指定を AKS lifecycle precondition で拒否します。通知先の承認、通知確認、GitHub runbook URL の到達性は apply 前に人が確認します。Helm の `ossPrometheusRule` は別途 Prometheus Operator を導入する場合だけ有効化し、Azure addon 経路とは混ぜません。

削除は `terraform plan -destroy` のレビュー後に `terraform destroy`。Log Analytics、Grafana、ACR の保管物と resource lock の有無を先に確認してください。Terraform state は秘密情報を含み得るため、実運用では暗号化・RBAC・ロック付き Azure Storage backend を使います。
