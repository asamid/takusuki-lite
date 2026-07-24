# Takusuki Lite v2026.7.0

Takusuki Lite初の正式版です。低スペック端末と低速回線向けに、Misskeyの主要機能をSSR中心・runtime依存0で提供します。

## 主な機能

- 公開LTL/GTL、ホームタイムライン、ノート詳細、ユーザー、検索
- MiAuth BFFによるログイン、投稿、返信、Renote、引用、CW
- 通知、お気に入り、Unicode/カスタムリアクション
- カスタム絵文字、安全な軽量MFM
- フォロー中チャンネル一覧、詳細、投稿
- 画像非表示、省データ、超軽量表示
- Docker、healthcheck、Cloudflare Tunnel/nginx導入例

## 軽量性

- クライアントJavaScript: 1,186 bytes raw / 549 bytes gzip
- CSS: 6,167 bytes raw / 2,082 bytes gzip
- runtime npm依存: 0
- Webフォント、tracker、hydration: 0

同一時点の公開URL比較では、Misskey標準クライアントの入口資産に対し初期転送量を82.6%以上削減しました。詳細は`docs/performance.md`を参照してください。

## セキュリティ

- Misskey tokenをブラウザへ渡さないサーバー側session
- HttpOnly/Secure/SameSite Cookie、CSRF、二重送信防止
- API endpointとmedia hostのallowlist
- CSP、HSTS、response size制限、timeout、rate limit
- `.env`、秘密鍵、token、log、cacheを公開対象から除外

## 既知の課題

- sessionは単一プロセスのメモリ内にあり、再起動でログアウトする
- OAuth 2.0 + PKCEではなくMiAuthを採用している
- アニメーションMFMは軽量な静的表現になる
- 数式MFMは数式rendererを同梱せずcode表示になる
- 添付ファイルuploadと投票作成は未対応
- 外部object storageを使うインスタンスでは`MEDIA_HOSTS`の明示設定が必要

## 今後の改善候補

- OAuth 2.0 + PKCE対応
- 複数replica向け暗号化session store
- 添付ファイルuploadと投票作成
- アクセシブルなMFM表現の拡張
- Lighthouseと低速回線測定のCI自動化

アップグレード前に`.env`をバックアップし、v2026.7.0で追加された`COOKIE_SECRET`と`CSRF_SECRET`を別々のランダム値にしてください。
