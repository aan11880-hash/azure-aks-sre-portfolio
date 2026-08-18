# SLI / SLO とエラーバジェット

対象は `/api/v1/quote` の利用者リクエスト。`/healthz`、`/readyz`、`/metrics` と意図的な drill リクエストは本番集計ではラベル/ゲートウェイログで除外する（このサンプルのアプリ内メトリクスは簡素なため drill も含む）。

| 指標 | 定義 | 30日 SLO |
|---|---|---|
| 可用性 | `1 - failures / completed requests` | 99.9% |
| レイテンシ | 正常応答の p95 | 250 ms 以下 |

99.9% の失敗許容量は 0.1%。30日で 1,000,000 件なら `1,000,000 × 0.001 = 1,000件`。時間換算の参考値は `30日 × 24時間 × 60分 × 0.001 = 43.2分` だが、リクエスト比 SLI と停止時間を混同しない。

Fast burn は 5分窓で `14.4 × 0.1% = 1.44%` 超を5分継続したら page。Terraform の Azure Monitor Prometheus rule group が評価し Action Group へ送ります。prod は `sre_alert_email` がない plan を拒否します。運用では multi-window multi-burn-rate と低トラフィック件数条件を追加します。本デモの単一ルールは学習用です。Helm の OSS PrometheusRule は別 Operator 向けで Azure 本経路では無効です。

バジェット残が 25% 未満なら高リスク変更を凍結し、信頼性作業を優先。0% なら例外承認なしの機能リリースを停止する。四半期ごとに SLO が利用者体験を表しているか見直す。
