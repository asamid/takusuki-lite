# v2026.7.2作業前 Docker整理記録

確認・整理日: 2026-07-25

## 整理前

- `/`: 24G中21G使用、2.3G空き、使用率91%
- Docker images: 20件、5.676GB
- Build cache: 202 records、5.459GB（private/reclaimable 2.767GB）
- 稼働container: `takusuki-lite-web-1` 1件、healthy
- 停止container: 0件

## 削除対象の事前確認

- 旧開発image `takusuki-lite:latest`
- 旧検証image `takusuki-lite:verify`
- 24時間を超え、現行ビルドから参照されないbuild cache

container/network/volumeのpruneは実施していない。

## 整理後

- `/`: 24G中20G使用、2.5G空き、使用率89%
- Docker images: 18件、5.675GB
- Build cache: 190 records、5.169GB（private/reclaimable 2.476GB）
- Dockerが報告したbuild cache解放量: 290.8MB
- 削除image: 2件、build cache record: 12件
- 削除container/network/volume: 0件

## 保護したもの

- 稼働中`takusuki-lite:2026.7.1`
- ロールバック用`takusuki-lite:2026.7.0`と`takusuki-lite:rollback-v2026.7.0`
- 他プロジェクトの全image/container
- `discord-watch-notifier-discord-ntfy-pwa_postgres_data`
- `discord-watch-notifier_postgres_data`
- `dwn_codex_pip_cache`

`docker system prune -a`、`docker volume prune`、`docker compose down -v`は実行していない。
