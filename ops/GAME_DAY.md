# Game day: 制御されたエラー注入

前提: 本番禁止。隔離した dev namespace、変更承認、担当/中止権限、監視画面、既知良好 digest を確認。`faultInjection.enabled=true` と、ランダム値を入れた既存 Secret を用いる。値は Git/画面共有/ログへ出さない。

1. ベースラインを10分記録（QPS、error ratio、p95、replica）。
2. 低レートのクライアントから `?fault=error` と `x-drill-token` を送る。対象トラフィックを1%以下から開始。
3. アラート発火、runbook 発見、担当者応答、ダッシュボード相関を観測。
4. **中止条件:** 利用者トラフィック影響、エラー5%、想定外 namespace、監視欠落、担当者不在。直ちに試験停止、fault 設定無効化、必要なら rollback。
5. 20分正常を確認し Secret を削除/ローテーション。`POSTMORTEM_TEMPLATE.md` に「仮説/観測/ギャップ」を記録。

成功判定は「アラートした」だけでなく、検知時間、runbook 到達、緩和時間が記録され、通常トラフィックが SLO 内であること。実環境で未実施なので本リポジトリは結果を主張しない。
