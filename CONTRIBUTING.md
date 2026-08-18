# Contributing

小さくレビュー可能な変更を歓迎します。実装を変えた場合は、対象フォルダで次を実行してください。

```powershell
npm ci --ignore-scripts
npm test
npm run validate
```

Terraform、Helm、Docker、Azure CLI がない環境では、実行できない項目を `CLAIMS.md` と `validation-report.md` に `NOT_RUN` として残します。Azure への login、`terraform apply`、AKS deploy、実費の発生する操作はこのリファレンス実装の通常の CI に含めません。

変更説明には、観測した結果、未実行の結果、秘密情報を含まない再現手順を記載してください。runbook、image repository、workflow の変更では、公開 URL と証拠境界も確認してください。
