# Architecture Decision Record

## 比較

| 候補 | 初期JS/ハイドレーション | SSR | 保守性 | 判断 |
|---|---:|---:|---:|---|
| Next.js / Nuxt | 大きめ | 強い | 高いが依存多数 | 不採用 |
| SvelteKit / Astro | 小さくできる | 強い | 良好 | 有力だが本用途にはビルド依存が過剰 |
| Preact / Lit | 小さい | 別途SSR設計 | 良好 | UIランタイム不要 |
| 素のTypeScript/JS + Node SSR | ほぼ0 | 強い | 小規模用途で単純 | 採用 |

Node標準HTTPサーバーによるHTML over the wire、Progressive Enhancementを採用した。ランタイム依存0、ハイドレーション0、クライアントJSは表示設定保存のみ。BFFは起動時に検証した単一の`MISSKEY_ORIGIN`だけに接続し、APIキャッシュ、サイズ上限、timeout、安全なHttpOnlyセッションを担う。

トークン保存はLocalStorage/SessionStorage/IndexedDBを不採用。サーバーメモリセッション+署名済みHttpOnly/Secure/SameSite=Lax Cookieを採用した。単一プロセス向けで、再起動時にログアウトする。水平分散時は暗号化されたRedis等へ置換し、token暗号化とTTLを必須とする。

PWAはmanifestとオフライン説明ページのみ。Service Workerは認証データの誤キャッシュを避けるため実装しない。
