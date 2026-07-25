# Takusuki Lite v2026.7.1

リリース日: 2026-07-25

v2026.7.1は「スマートフォンファースト」「Twitter(X)風の分かりやすさ」「圧倒的な軽量さ」をテーマにしたUI更新です。Xの余白、情報階層、操作配置を参考にしつつ、TakusukiグリーンとSSR中心の独自設計を維持しています。

## UI

- 320pxから利用できるBottom Navigation
- 768px以上で固定Sidebarへ自動切替
- 高密度なタイムラインと境界線中心のノート
- 表示名、ID、時刻、公開範囲を整理
- 44px以上の操作領域と自前SVGアイコン
- 画像を最大2列で表示する軽量グリッド
- 本文を優先し、詳細設定を折りたたんだ投稿フォーム
- ライト、ダーク、OS追従テーマ

## 軽量性

- runtime依存0、UI frameworkなし
- SSR描画、hydrationなし
- client JavaScript 707 bytes gzip
- CSS 3,313 bytes gzip
- Webフォント、icon font、trackerなし
- SVG spriteは同一originでimmutable cache

## PWA

- standalone表示
- TakusukiカラーのSVGアイコン
- theme/background color設定
- 認証情報の誤キャッシュを避けるためService Workerは追加していません

## 互換性

既存のMiAuth、BFF、CSRF、CSP、投稿、返信、Renote、チャンネル、カスタム絵文字、MFM、表示設定は維持しています。
