# Capacity / rollout / rollback

初期値は request 100m CPU / 64Mi、HPA 2–10、CPU 70%。負荷試験なしの仮説であり性能保証ではない。実測 p50/p95/p99、CPU throttling、working set、QPS/Pod を段階負荷で採取し、通常 p95 CPU が request の60–70%程度になるよう更新する。node autoscaler の起動遅延を見込み、急増には HPA の余裕と upstream rate limit を使う。

RollingUpdate は maxUnavailable=0/maxSurge=1、readiness と preStop で切替。イメージは digest 固定し、旧 digest と Helm revision を保持。rollback 前に Kubernetes/設定/API の後方互換性を確認。`helm rollback ... --wait` 後、probe、error ratio、p95、全 replica の digest を確認する。AKS version downgrade は rollback 手段にせず、node image/cluster upgrade は dev→canary pool→本番の順で行う。
