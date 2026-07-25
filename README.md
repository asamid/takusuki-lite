# Takusuki Lite

[![CI](https://github.com/asamid/takusuki-lite/actions/workflows/ci.yml/badge.svg)](https://github.com/asamid/takusuki-lite/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-v2026.7.2-blue.svg)](CHANGELOG.md)

## 概要

Takusuki Liteは、Misskeyを古いPC、低スペック端末、低速回線、JavaScript無効環境でも閲覧・操作できる、非公式の軽量Webクライアントです。Node.js標準ライブラリだけで動くSSR/BFF構成で、Misskeyアクセストークンをブラウザへ渡しません。

デモ: [lite.takusuki.net](https://lite.takusuki.net)<br>
対象Misskeyの例: [takusuki.com](https://takusuki.com)

Misskeyおよび各インスタンス運営とは独立したOSSです。

## 特徴

- SSR中心。JavaScriptなしでもタイムライン、ノート、ユーザー、検索を閲覧可能
- runtime依存0、UI framework・hydration・Webフォント・trackerなし
- 公開LTL、認証済みホーム/ソーシャル、通知、お気に入り、チャンネル
- 投稿、返信、Renote、引用、CW、公開範囲、ローカルのみ
- カスタム絵文字、リアクション、安全な軽量MFM
- MiAuthとHttpOnly Cookieを使うBFF。Misskey tokenはサーバーメモリ内だけに保持
- 画像非表示、省データ、超軽量、手動ページ送り
- 320px基準の4列×2段Bottom Navigation、768px以上の固定Sidebar
- ローカル配信する軽量ロゴ、投稿・チャンネルへの常設導線
- 新ロゴを使うfavicon、Apple Touch Icon、通常・maskable PWAアイコン
- ライト・ダーク・OS設定追従テーマ
- CSP、CSRF、SSRF対策、API allowlist、timeout、応答サイズ制限

クライアントJavaScriptはgzip約1KB、CSSはgzip 5KB未満を維持しています。UI frameworkやhydrationはありません。Misskey標準クライアントとの測定条件と結果は[パフォーマンス記録](docs/performance.md)を参照してください。

## スクリーンショット

![Takusuki Liteのタイムライン画面](docs/screenshots/timeline.svg)

スマートフォンのダークモード:

![Takusuki Liteのモバイル・ダークモード](docs/screenshots/mobile-dark.svg)

## PWAインストール

対応ブラウザの「ホーム画面に追加」または「アプリをインストール」からstandalone表示で利用できます。Service Workerは使用せず、認証済みHTMLやAPI応答を端末cacheへ保存しません。

v2026.7.2では新しい卓すきーロゴへPWAアイコンを更新しました。iOSでは既存アイコンがSafari cacheに残る場合があります。その場合は、既存のホーム画面アイコンを削除し、必要に応じてSafariのWebサイトデータを消去してから、再度「ホーム画面に追加」してください。反映まで時間がかかる場合があります。

## 必要環境

- Docker Engine 24以降とDocker Compose v2（推奨）
- またはNode.js 22以降
- HTTPSで利用できる公開URL
- MiAuthが有効なMisskeyインスタンス

## インストール

最小構成は次の2コマンドです。

```sh
cp .env.example .env
docker compose up -d --build
```

このままでも起動確認できますが、公開前に`.env`のURLと秘密鍵を変更してください。秘密鍵を安全に生成する補助コマンド:

```sh
node scripts/configure-production.mjs
docker compose up -d --build
```

## Docker起動

```sh
docker compose up -d --build
docker compose ps
curl http://127.0.0.1:3000/healthz
```

停止:

```sh
docker compose down
```

永続DBはありません。セッションはメモリ内にあり、再起動するとログアウトします。

## .env設定

| 変数 | 説明 | 既定・例 |
|---|---|---|
| `PORT` | コンテナ内HTTP port | `3000` |
| `HOST` | Node.js待受アドレス | `0.0.0.0` |
| `PUBLIC_BASE_URL` | このクライアントの公開origin | `https://lite.example.com` |
| `MISSKEY_ORIGIN` | 接続するMisskey origin | `https://misskey.example.com` |
| `MEDIA_HOSTS` | 許可する画像host。カンマ区切り、`.example.com`でsubdomain許可 | `.example.com` |
| `SESSION_SECRET` | session署名用。32文字以上 | 要変更 |
| `COOKIE_SECRET` | Cookie署名用。32文字以上 | 要変更 |
| `CSRF_SECRET` | CSRF token用。32文字以上 | 要変更 |
| `COOKIE_NAME` | session Cookie名 | `takusuki-lite` |
| `COOKIE_SECURE` | HTTPS時は`true` | `true` |
| `COOKIE_DOMAIN` | 必要な場合だけCookie domain | 空 |
| `TRUST_PROXY` | 信頼できるproxyの転送元IPを使用 | `false` |
| `REQUEST_TIMEOUT` | API/HTTP timeout、ミリ秒 | `15000` |
| `USER_AGENT` | Misskey APIへ送るUser-Agent | `TakusukiLite/2026.7.2` |
| `LOG_LEVEL` | `debug/info/warn/error` | `info` |
| `APP_NAME` | 表示名 | `Takusuki Lite` |
| `BIND_ADDRESS` | Dockerがhost側で公開するアドレス | `127.0.0.1` |
| `IMAGE_TAG` | Docker image tag | `2026.7.2` |

`MEDIA_HOSTS`にはMisskeyが返す実際の画像hostだけを設定してください。任意hostを広く許可しないでください。

## Cloudflare Tunnel構成例

Dockerは既定で`127.0.0.1:3000`だけへ公開します。Cloudflare DashboardのPublic Hostnameを次のように設定します。

```text
Hostname: lite.example.com
Service:  http://127.0.0.1:3000
```

`.env`:

```dotenv
PUBLIC_BASE_URL=https://lite.example.com
MISSKEY_ORIGIN=https://misskey.example.com
COOKIE_SECURE=true
TRUST_PROXY=true
BIND_ADDRESS=127.0.0.1
```

Tunnel tokenをリポジトリ、`.env`、Composeファイルへコミットしないでください。詳細は[Cloudflare Tunnel手順](docs/deployment-cloudflare-tunnel.md)を参照してください。

## nginx構成例

[deploy/nginx/takusuki-lite.conf](deploy/nginx/takusuki-lite.conf)をコピーし、`lite.example.com`と証明書pathを実環境へ置換します。nginxからは`http://127.0.0.1:3000`へproxyします。

```nginx
location / {
    proxy_pass http://127.0.0.1:3000;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
}
```

## Misskey設定

1. `POST /api/meta`で`features.miauth`とLTL policyを確認
2. `.env`の`MISSKEY_ORIGIN`をHTTPS originへ設定
3. APIが返す画像hostを`MEDIA_HOSTS`へ限定追加
4. クライアント側にtokenやclient secretを設定しない

Takusuki Liteはデータベース、Redis、Misskey本体へ直接接続しません。

## MiAuth設定

専用のclient登録は不要です。ログイン時にTakusuki Liteが一回限りのMiAuth session IDを生成し、callbackを`PUBLIC_BASE_URL/auth/callback`へ設定します。要求権限は投稿、通知、お気に入り、リアクション、チャンネルに必要な範囲です。

tokenはBFFのメモリsessionにのみ保存され、HTML、JavaScript、Cookie、URL、ログへ出しません。

ソーシャルタイムラインはMisskeyの認証必須`notes/hybrid-timeline`をBFFから呼びます。旧`/timeline/global`と`/timeline/hybrid`は閲覧用GETに限り`/timeline/social`へ302移行します。

## 開発方法

```sh
cp .env.example .env
npm ci
npm run dev
```

確認:

```sh
npm run lint
npm run typecheck
npm test
npm run test:e2e
npm run build
npm run check:size
```

## ディレクトリ構成

```text
src/                 SSR、BFF、Misskey API、session、描画
public/              CSSとProgressive Enhancement用JavaScript
tests/               単体・componentテストとfixture
e2e/                 HTTP統合テスト
scripts/             install、update、backup、診断
deploy/nginx/        nginx設定例
docs/                調査、設計、セキュリティ、運用資料
.github/workflows/   CI
```

## ビルド

```sh
npm ci
npm run build
```

成果物は`dist/`へ生成されます。source map、fixture、開発依存は本番Docker imageへ含みません。

## 更新方法

```sh
./scripts/update.sh
```

更新前に`backups/`へソースと`.env`を権限600で保存します。ロールバック:

```sh
./scripts/rollback.sh
```

Docker image tagを明示して戻す場合:

```sh
IMAGE_TAG=rollback-v2026.7.1 docker compose up -d --no-build
curl -fsS http://127.0.0.1:3000/healthz
```

## セキュリティ

脆弱性を公開Issueへ書く前に[SECURITY.md](SECURITY.md)を確認してください。秘密情報、token、Cookie、投稿本文をIssueへ添付しないでください。

## ライセンス

[MIT License](LICENSE)。MisskeyはAGPL-3.0-onlyです。本プロジェクトはMisskeyのコードを同梱せず、公開HTTP APIを利用する独立クライアントです。

開発参加方法は[CONTRIBUTING.md](CONTRIBUTING.md)、行動規範は[CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md)を参照してください。
