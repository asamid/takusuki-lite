# Changelog

すべての重要な変更をこのファイルへ記録します。

## [2026.7.0] - 2026-07-24

初の正式版リリース。

### Added

- SSRによる公開・ホームタイムライン、ノート詳細、ユーザー、検索
- MiAuth BFF、通知、お気に入り、リアクション
- 通常投稿、CW、返信、Renote、引用、公開範囲、ローカルのみ
- フォロー中チャンネル一覧、詳細、タイムライン、チャンネル投稿
- カスタム絵文字と安全な軽量MFM
- 画像非表示、省データ、超軽量表示
- Docker、healthcheck、Cloudflare Tunnel/nginx運用資料
- 単体、component、E2E、GitHub Actions

### Security

- HttpOnly/Secure/SameSite Cookie、CSRF検証、submission重複防止
- 固定API endpoint allowlist、HTTPS origin検証、media host allowlist
- CSP、HSTS、Referrer-Policy、Permissions-Policy
- API timeout、最大応答サイズ、書込みrate limit

### Changed

- Misskey origin、公開URL、Cookie、秘密鍵、画像host、timeout、User-Agentなどを`.env`だけで変更可能にした
- package、Docker image、asset versionを`2026.7.0`へ統一した

[2026.7.0]: https://github.com/asamid/takusuki-lite/releases/tag/v2026.7.0
