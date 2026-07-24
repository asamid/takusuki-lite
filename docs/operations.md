# 運用

- 通常監視: `/healthz`を60秒以上の間隔で確認。外部からtakusuki.com APIを高頻度監視しない。
- ログ: stdout/stderrへrequest IDと一般化エラーだけを出力。Docker log rotationはdaemon側で設定する。
- 容量: 永続データなし。backupとDocker image容量を監視する。
- 429増加時: pollingを増やさず、公開cache秒数を最大300秒の範囲で上げる。
- 5xx時: retry stormを避け、上流復旧を待つ。アプリ自身は自動retryしない。
- secret rotation: 新しいSESSION_SECRETへ更新して再作成する。全セッションが失効する。
- 定期作業: 月次dependency/base image audit、Misskey更新時のendpoint差分と実API読み取り確認、四半期ごとのrestore演習。

## 本番Cloudflare Tunnel

- 公開URL: `https://lite.takusuki.net`
- app: `takusuki-lite-web-1`, localhost `127.0.0.1:3000`
- Tunnel: remote-managed, UUID `85a9ce81-6a27-4170-a067-d79fa9651d7e`
- service: `cloudflared.service`（enabled/active）
- 詳細: [deployment-cloudflare-tunnel.md](deployment-cloudflare-tunnel.md)

日常確認:

```sh
docker compose ps
curl -fsS http://127.0.0.1:3000/healthz
curl -fsS https://lite.takusuki.net/healthz
systemctl status cloudflared --no-pager
journalctl -u cloudflared --since "15 minutes ago" --no-pager
```

HTML、認証、callbackは`Cache-Control: private, no-store`。CloudflareでCache Everythingを設定しない。静的`/assets/*`以外を共有cacheしない。

各scriptは`set -Eeuo pipefail`、前提command確認、明示的終了コードを持つ。install/update/rollbackは既存Misskeyコンテナ、DB、Redis、nginxを操作しない。
