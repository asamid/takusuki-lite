# Security Policy

## Supported Versions

| Version | Supported |
|---|---|
| 2026.7.x | Yes |
| earlier | No |

## Reporting a Vulnerability

GitHubのリポジトリ画面から **Security → Report a vulnerability** を使用し、非公開で報告してください。Private vulnerability reportingが利用できない場合は、機密情報を除いた概要だけをIssueで知らせてください。

報告には影響範囲、再現条件、期待する挙動を含めてください。アクセストークン、Cookie、session ID、CSRF token、`.env`、Cloudflare token、個人情報、非公開ノートは送らないでください。

受領確認を可能な限り7日以内に行い、修正方針と公開時期を調整します。

## Deployment Notes

- `SESSION_SECRET`、`COOKIE_SECRET`、`CSRF_SECRET`は別々のランダム値にする
- HTTPSでは`COOKIE_SECURE=true`
- `MEDIA_HOSTS`を必要なhostだけに限定する
- reverse proxy以外からDocker portへ到達させない
- `.env`とbackupをmode 600で管理する
