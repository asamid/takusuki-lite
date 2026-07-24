# セキュリティ

- 起動時に検証する単一HTTPS `MISSKEY_ORIGIN`とendpoint allowlistでSSRFを防止。利用者がリクエストごとにhostを指定する機能はない。
- 全ユーザー文字列をHTMLエスケープし、MFM軽量変換も許可したHTTPS URLだけを構築。任意HTML/innerHTMLなし。
- セッションCookieはHttpOnly, SameSite=Lax、本番HTTPSでSecure。IDはHMAC署名しtokenはサーバーメモリだけに保持。
- 状態変更はランダムCSRF tokenをtiming-safe比較。MiAuth UUIDは一回ごとに生成し再利用しない。
- CSP、HSTS（HTTPS時）、Referrer-Policy、Permissions-Policy、nosniff、frame-ancestorsを付与。
- API timeout 8秒、最大応答2MiB、フォーム16KiB、書込み20回/分。429/Retry-Afterを保持。
- URL遷移は相対pathだけ。media URLはHTTPSかつ`MEDIA_HOSTS` allowlistだけ。
- ログへtoken/body/cookieを出さず、エラーには秘密を表示しない。
- `.env`と秘密鍵をGit/Docker build contextから除外。本番はnon-root、read-only、capabilitiesなし。
- 本番はCloudflare Tunnelから`127.0.0.1:3000`だけへ接続し、host側で0.0.0.0:3000やTCP 80/443を新規公開しない。
- Tunnel tokenは`/etc/cloudflared/token`（mode 600）からsystemdが読む。値は文書、Git、ログへ記録しない。

2026-07-24の本番確認では、HTTPS応答にCSP/HSTS/nosniff/Referrer-Policy/Permissions-Policy/frame-ancestorsがあり、MiAuth開始CookieはSecure/HttpOnly/SameSite=Lax、callbackは`https://lite.takusuki.net/auth/callback`だった。

投稿追加後も全状態変更でcredential、CSRF、submission ID一回利用、16KiB form上限、IP rate limitを検証する。本文/CW/ID/公開範囲はBFFで再検証し、Misskey tokenはサーバー側request bodyにだけ付加する。

絵文字URLはAPI辞書から取得し、HTTPSかつ`MEDIA_HOSTS`で明示したhostだけを許可する。URL推測や画像proxyは行わない。CSP `img-src`も同じallowlistから生成し、`*`, `data:`, `blob:`は追加しない。

MFMは任意HTMLへ変換せず、依存0の文字列scannerが固定tag/classだけを生成する。現行の関数名を認識するが、ユーザー指定の色・border・transform値をstyle属性へ出力せず、固定classの静的表現へ変換する。rotateも有限数を90度単位の固定classへ丸める。深さは8に制限し、拡大・transform要素は幅100%以内で折返す。未知のeffectも装飾を実行せず、escape済みの本文だけを表示する。code内はMFM解析しない。ユーザー文字列を`innerHTML`へ渡すクライアント処理はなく、`style-src 'self'`を維持する。

既知事項: メモリセッションは単一プロセス専用で再起動時に消える。Cloudflare/nginxでもrequest/body制限を併用する。将来マルチインスタンス化はallowlistだけで拡張せず、DNS rebinding/IP検証を含む別設計とする。
