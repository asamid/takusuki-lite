# デプロイ

現在の本番`https://lite.takusuki.net`はnginx/Let's EncryptではなくCloudflare Tunnelを使用する。実環境の手順は[deployment-cloudflare-tunnel.md](deployment-cloudflare-tunnel.md)を正とする。以下はTunnelを利用できない別環境向けのnginx構成例である。

1. Cloudflare DNSに`lite`のA/AAAAをUbuntu Serverへ向ける。初回証明書発行中はDNS only、確認後proxyを有効化する。
2. Cloudflare SSL/TLSはFull (strict)、Always Use HTTPSを有効化。Cache Ruleは`/assets/*`だけ、HTML/APIはBypassとする。
3. リポジトリを独立ディレクトリへ配置し、`.env.example`を`.env`へコピー。`PUBLIC_BASE_URL=https://lite.takusuki.com`、32 bytes以上の`SESSION_SECRET`、必要なら`APP_NAME/HOST_PORT`を設定する。
4. `./scripts/install.sh`を一般ユーザーで実行する。Docker利用権限だけが必要でroot実行は不要。
5. `deploy/nginx/takusuki-lite.conf`のhostと証明書pathを調整して新規siteとして配置し、`nginx -t`後にreloadする。既存設定を上書きしない。

nginxはlocalhost:3000へproxyし、connect 5秒/read 30秒、body 2MiB、rate limitを設定済み。現版はWebSocketを使わない。将来追加時は専用locationでUpgrade/Connectionを明示し、1ブラウザ1接続と再接続上限を守る。

確認:

```sh
docker compose ps
./scripts/healthcheck.sh
curl -I https://lite.takusuki.com/
./scripts/diagnose.sh
```

更新は`./scripts/update.sh`。更新前にsourceとmode 600相当の`.env` backupを作り、旧image IDを保存する。失敗時は`./scripts/rollback.sh`。永続DBはなく、backup対象はsource、`.env`、nginx site設定。セッションは意図的に永続化せず再起動でログアウトする。

障害時はcontainer health、`docker compose logs --since=30m`、DNS/TLS、disk/memory、takusuki.com `/api/meta`、429/401/403/5xxを順に確認する。tokenやCookieをログへ貼らない。
