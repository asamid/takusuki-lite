# Changelog

すべての重要な変更をこのファイルへ記録します。

## [2026.7.1] - 2026-07-25

### Changed

- 320px基準のスマートフォンファーストUIへ全面更新
- スマートフォンは6項目のBottom Navigation、768px以上は固定Sidebarへ切替
- Twitter(X)の情報階層を参考にした独自の高密度タイムラインUI
- タイムライン、ノート、投稿フォーム、画像グリッド、操作領域を高密度化
- ライト、ダーク、OS追従テーマをCSS Variablesで統一
- 操作アイコンをキャッシュ可能な自前SVGスプライトへ集約
- CSSの重複整理と320〜1920pxのレスポンシブ改善
- PWA manifestをstandalone表示とSVGアイコンに対応

### Performance

- UIは引き続きSSRで描画し、追加クライアントフレームワークはなし
- 画像、アバター、絵文字のlazy loadingと寸法指定を維持
- クライアントJavaScriptはgzip 1KB未満、CSSはgzip 4KB未満
- 本番LighthouseでPerformance 97、Accessibility / Best Practices / SEO 100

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
[2026.7.1]: https://github.com/asamid/takusuki-lite/compare/v2026.7.0...v2026.7.1
