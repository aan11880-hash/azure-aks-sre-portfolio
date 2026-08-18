# Runbook: ReliabilityApiSlowResponses

1. p95 >250ms が10分継続。平均でなく分位、リクエスト量、エラー率を同時確認。
2. HPA desired/current、CPU throttling、memory、node pressure、pending pod、zone 偏りを見る。
3. drill ヘッダーを許可した試験が残っていないか確認。単純な CPU 増量より、直近変更 rollback とボトルネック同定を優先。
4. 容量不足なら `maxReplicas` と node-pool 上限・subnet/IP・quota を確認後、承認付きで段階的に増加。
5. 回復条件は p95 が250ms未満を20分、エラー SLO 正常、pending pod なし。結果を incident 記録へ。
