# Takusuki Lite v2026.7.2

開発日: 2026-07-25

v2026.7.2は、SSR/BFFとruntime依存0を維持したナビゲーション更新です。

- ヘッダーを指定のTakusukiロゴへ変更し、192px PNGを同一originから配信
- favicon、Apple Touch Icon、192/512通常アイコン、512 maskableアイコンを新ロゴへ変更
- モバイルBottom Navigationを4列×2段へ再設計
- 投稿、チャンネル、ソーシャルへの常設導線を追加
- Desktop Sidebarを同じ8項目へ統一
- グローバル通常導線を認証必須ソーシャルへ移行
- 旧グローバル/ハイブリッド閲覧URLはソーシャルへ302移行
- 320〜1920px、Safe Area、44px操作領域を維持
- CSP、CSRF、MiAuth、HttpOnly Cookie、BFFを変更せず維持

## 更新

```sh
git pull --ff-only origin main
docker compose build
docker compose up -d
curl -fsS http://127.0.0.1:3000/healthz
```

## ロールバック

```sh
IMAGE_TAG=rollback-v2026.7.1 docker compose up -d --no-build
curl -fsS http://127.0.0.1:3000/healthz
```

Gitも戻す場合は`git switch --detach v2026.7.1`で内容を確認する。運用checkoutのmain履歴を破壊するresetやforce pushは行わない。

## 既知の制限

- iOSでは既存ホーム画面アイコンがcacheされるため、削除・再追加が必要な場合がある
- 実機iOS Safari/Android Chromeは未検証
- ソーシャルタイムラインは接続先Misskeyの認証が必要
