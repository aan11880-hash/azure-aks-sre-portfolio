# Runbook: ReliabilityApiHighErrorBudgetBurn

**目的:** 5分エラー率が 1.44% を超えた page。担当は on-call、Incident Commander を指名する。

1. アラート時刻、影響リージョン、直近デプロイ、総リクエスト数（低トラフィック誤検知）を確認。
2. `kubectl -n reliability get deploy,pods,hpa,pdb`、`kubectl -n reliability logs deploy/reliability-api --since=15m`。認証情報はログに貼らない。
3. 直近変更と相関し、旧 digest が既知良好なら `helm rollback reliability-api <revision> -n reliability --wait --timeout 5m`。DB migration はない stateless API だが、一般化時は後方互換性を先に確認。
4. 変更無関係ならノード/AKS/依存先/NetworkPolicy/容量を切り分け。fault injection が有効なら即座に無効化し Secret をローテーション。
5. 15分ごとに影響と次回更新を通知。SLI が2窓連続で回復し rollout と probe が安定したら監視継続へ。
6. バジェット消費を計算し、24時間以内にタイムライン、5営業日以内に非難しない事後検証。

**エスカレーション:** cluster/control plane 障害、複数サービス影響、15分で緩和不能なら Platform Lead と Microsoft support 契約窓口へ。Azure 障害と断定する前に Service Health と証拠を確認。
