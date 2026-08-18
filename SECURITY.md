# Security policy

このリポジトリは Azure に未デプロイの SRE reference implementation です。実際の Azure 資格情報、subscription ID、token、個人情報、Terraform state はコミットしないでください。

## 脆弱性の報告

再現手順や秘密情報を含む報告を公開 issue に貼らないでください。GitHub の [Private vulnerability reporting](https://github.com/aan11880-hash/azure-aks-sre-blueprint/security/advisories/new) が利用できる場合はそちらを使い、利用できない場合は GitHub の repository owner に非公開で連絡してください。報告に秘密情報が含まれる場合は、値を失効・ローテーションしてから最小限の再現情報だけを共有してください。

このプロジェクトは本番サービスの運用窓口ではありません。Azure resource、AKS cluster、GitHub runner、OIDC credential の事故は、それぞれの管理者・クラウド窓口へ直ちにエスカレーションしてください。

## 対応範囲

- `main` の CI は Node、Terraform、Helm、Kubernetes manifest、container の静的検査を行います。
- deploy workflow は手動・Environment approval・OIDC・private-network runner を前提にしており、未構成かつ NOT_RUN です。
- ローカル検証結果と Azure 上の実測結果を混同しないよう、[CLAIMS.md](CLAIMS.md) を更新します。
