# Cloudflare Tunnel本番構成

確認日: 2026-07-24 UTC

## 構成

- 公開URL: `https://lite.takusuki.net`
- 内部origin: `http://127.0.0.1:3000`
- Tunnel方式: Cloudflare Dashboardで管理するremote-managed Tunnel
- Tunnel UUID: `85a9ce81-6a27-4170-a067-d79fa9651d7e`
- Tunnel表示名: token方式ではローカルから取得不可。Cloudflare Dashboardで確認すること
- ローカルconfig.yml: なし（remote-managed ingress）
- credentials JSON: なし（token-file方式）
- token-file: `/etc/cloudflared/token`（値は非表示、mode 600）
- systemd service: `cloudflared.service`
- service unit: `/etc/systemd/system/cloudflared.service`
- cloudflared: `2026.7.3`

Cloudflareから配信されたingress:

```yaml
ingress:
  - hostname: lite.takusuki.net
    service: http://127.0.0.1:3000
  - service: http_status:404
```

systemdは`cloudflared --no-autoupdate tunnel run --token-file /etc/cloudflared/token`を実行する。単一のcloudflared serviceだけがenabled/activeで、QUIC connector 4本を確認した。

## DNS

`takusuki.net`はCloudflare NS `gordon.ns.cloudflare.com` / `jean.ns.cloudflare.com`を使用する。`lite.takusuki.net`はTunnelへproxyされ、公開DNSではCloudflare edge A/AAAAへflattenされる。旧origin IPv6 `2400:4051:b900:7400:20c:29ff:fef1:938f`は直接返らない。

ローカルにDNS edit API token/cert.pemがないため、Dashboard上のrecord ID・Tunnel CNAME targetのAPI一覧取得は行っていない。既存DNSはすでにTunnel経由で正常応答しているため、無用な削除・再作成はしなかった。

## 操作

アプリ:

```sh
cd /home/asami/Documents/Codex/2026-07-23/takusuki-com-web-web-api-web/takusuki-lite
docker compose up -d --build
docker compose stop web
docker compose restart web
docker compose logs --tail=200 web
./scripts/healthcheck.sh
```

Tunnel:

```sh
systemctl status cloudflared --no-pager
systemctl restart cloudflared       # sudo権限が必要
journalctl -u cloudflared -n 200 --no-pager
```

systemd serviceを停止すると公開が停止する。通常運用でdisableや再インストールを行わない。

## 更新

```sh
npm run test:all
npm run build
npm run check:size
./scripts/update.sh
```

`.env`は`PUBLIC_BASE_URL=https://lite.takusuki.net`、`MISSKEY_ORIGIN=https://takusuki.com`、`TRUST_PROXY=true`とし、mode 600を維持する。`SESSION_SECRET`は出力・Git追加しない。

## MiAuth確認

1. `POST https://lite.takusuki.net/login`が303を返す。
2. Locationが`https://takusuki.com/miauth/<UUID>`から始まる。
3. callback queryが`https://lite.takusuki.net/auth/callback`である。
4. `tl_session`にSecure, HttpOnly, SameSite=Laxがある。
5. Location/Cookie/HTML/logにMisskey access tokenがない。
6. 実アカウントで認可する場合も投稿・削除・reactionは行わない。

2026-07-24に1〜5を非破壊で確認済み。実アカウントによる認可完了は行っていない。

## 障害診断

- 502: `curl http://127.0.0.1:3000/healthz`、`docker compose ps/logs`、origin URL、localhost bindを確認。
- 1033: `systemctl status cloudflared`、journalのconnector登録、token-file権限を確認。
- 1016: Cloudflare DashboardのPublic HostnameとDNS routeが同一Tunnel UUIDを向くか確認。
- MiAuth: PUBLIC_BASE_URL、Secure Cookie、Host/forwarded proto、callback URLを確認。

## ロールバック

1. `./scripts/rollback.sh`で旧Docker imageへ戻す。
2. 必要なら`.env.backup-*`を`.env`へ復元しmode 600にする。
3. この作業ではTunnel/DNSを変更していないため、通常はCloudflare側を触らない。
4. Cloudflare Dashboard側の変更が原因の場合のみ、変更履歴からPublic Hostname/DNSを復元する。
5. Tunnel CNAMEを削除する場合は`lite.takusuki.net`完全一致だけを対象にする。
6. 旧AAAAの復元は障害時かつ旧経路へ戻す判断をした場合だけ行う。

既存Tunnel、他hostname、takusuki.com、PostgreSQL、Redis、nginx、他コンテナは変更しない。
