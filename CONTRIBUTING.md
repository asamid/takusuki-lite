# Contributing

Takusuki Liteへの貢献を歓迎します。

## 方針

- 軽量性、SSR、Progressive Enhancementを維持する
- API仕様を推測せず、対象Misskeyの現行コードまたは実レスポンスで確認する
- runtime依存や大規模UI frameworkを安易に追加しない
- token、`.env`、実ユーザーの非公開データをcommitしない
- takusuki.comを含む実インスタンスへ高負荷・破壊的なテストを行わない

## 開発

```sh
cp .env.example .env
npm ci
npm run test:all
npm run build
npm run check:size
```

Pull Requestには目的、変更内容、テスト結果、性能・セキュリティへの影響を記載してください。コード変更に対応するテストと文書も更新してください。

参加者は[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)に従ってください。
