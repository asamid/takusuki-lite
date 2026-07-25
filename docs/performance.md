# パフォーマンス

## v2026.7.2

2026-07-25、production buildと一時Docker container（Node直結）で実測。

| 指標 | v2026.7.1 | v2026.7.2 | 差分 |
|---|---:|---:|---:|
| CSS raw | 11,444 bytes | 11,675 bytes | +231 bytes |
| CSS gzip | 3,305 bytes | 3,364 bytes | +59 bytes |
| JavaScript raw | 1,595 bytes | 1,676 bytes | +81 bytes |
| JavaScript gzip | 707 bytes | 739 bytes | +32 bytes |
| モバイルLTL HTML（画像off、browser DOM） | 21,081 bytes | 22,349 bytes | +1,268 bytes |
| DOM node（画像off、15 notes） | 372 | 388 | +16 |
| Bottom Navigation | 6項目 | 8項目 | +2 |

HTML/DOM比較は公開v2026.7.1とローカルv2026.7.2を同じ390px、`images=off`で取得した。投稿内容は取得時点で変動するため、HTML差にはノート本文の差も含む。DOM増加16 nodeは、Bottom Navigation 2項目×SVG/use/label/linkと、header logoへの置換が中心。

指定ロゴは993×994 RGBA PNG、34,757 bytesから、192×192 RGBA PNG、10,020 bytesへ最適化（24,737 bytes、71.2%削減）。同一originから1年immutable cacheで配信し、実行時hotlinkは行わない。

Lighthouse 12.8.2、Chromium 140相当、mobile simulation、一時Dockerの`/timeline/local`:

| Performance | Accessibility | Best Practices | SEO | FCP | LCP | TBT | CLS |
|---:|---:|---:|---:|---:|---:|---:|---:|
| **100** | **100** | **100** | **100** | 1.44秒 | 1.44秒 | 0ms | 0 |

v2026.7.1の本番Cloudflare経由Performance 97/LCP 2.0秒と、v2026.7.2のNode直結値は経路が異なるため単純比較しない。CSS gzip 5KB未満、JS gzip 1KB未満、runtime依存0、hydrationなしは維持した。

PWA用PNGはfavicon 1,229 bytes、Apple Touch 5,860 bytes、192px 6,388 bytes、512px 21,352 bytes、maskable 14,034 bytes。manifest/HTMLからバージョン付きURLで参照し、1年immutable cacheを利用する。

320 / 375 / 390 / 430 / 768 / 1024 / 1920pxをChromiumで検証し、全幅で横overflowなし、15 notes表示、Console error 0。最小操作領域はモバイル56px、desktop 48px。Safe AreaはBottom Navigationの下paddingへ加算する。

2026-07-25のv2026.7.1 production assets測定:

- 初期client JS: 1,595 bytes raw / 707 bytes gzip（目標50 KiB以下）
- CSS: 11,444 bytes raw / 3,313 bytes gzip
- UI SVG sprite: 2,238 bytes raw（immutable cache、必要時1回）
- Webフォント、tracker、polyfill: 0
- hydration/runtime framework: 0
- 1ページ既定15件、最大30件。無限スクロールなし。

SSR HTMLはAPI内容で変動するが、15件とthumbnail利用を標準にし100 KiBを目標とする。画像非表示・超軽量・クリックまで読まないモードを提供する。アニメーションと自動更新は標準で無効。

### v2026.7.0からの差分

| 資産 | v2026.7.0 gzip | v2026.7.1 gzip | 差分 |
|---|---:|---:|---:|
| JavaScript | 549 bytes | 707 bytes | +158 bytes |
| CSS | 2,082 bytes | 3,313 bytes | +1,231 bytes |

CSS/JSは機能追加により削減ではなく合計1,389 bytes増加した。Bottom Navigation、Sidebar、3テーマ、タップ領域、現在地表示を追加したうえで、合計は4,020 bytes gzipである。フレームワーク、Webフォント、JavaScript animationは追加していない。SVG pathは各ノートへ埋め込まず、immutableな1ファイルへ集約した。

### Lighthouse 12.8.2

Chromium 140、mobile simulation、`/timeline/local`、Nodeへ直接接続して実測。通常表示は実タイムラインの外部画像とAPI応答による振れを考慮して3回測定した。

| 表示 | Performance | Accessibility | Best Practices | SEO | LCP | CLS |
|---|---:|---:|---:|---:|---:|---:|
| 通常・中央値 | **95** | **100** | **100** | **100** | 1.5秒 | 0〜0.005 |
| 通常・範囲 | 89〜100 | 100 | 100 | 100 | 1.1〜2.6秒 | 0〜0.005 |
| 画像非表示 | **100** | **100** | **100** | **100** | 1.4秒 | 0 |
| 本番Cloudflare経由 | **97** | **100** | **100** | **100** | 2.0秒 | 0 |

通常表示の変動は投稿内の外部画像取得に依存する。画像非表示では全カテゴリ100となった。本番値は2026-07-25に`https://lite.takusuki.net/timeline/local`を測定し、FCP/LCP 2.0秒、TBT 10ms、CLS 0だった。Node直結測定ではtext compressionが無効だが、本番構成ではCloudflareが圧縮する。静的・HTTPテストでもlandmark、skip link、48px以上の操作領域、遅延画像、CSP、manifestを確認した。

## Misskey標準Webクライアントとの実測比較

確認日時: 2026-07-24 14:55 UTC。`curl --compressed`でCloudflare公開URLをコールド取得し、レスポンスbodyの実転送量を比較した。画像・manifest・遅延importは除外し、HTMLとHTMLから直に起動されるCSS/entry JavaScriptだけを集計している。標準クライアントは起動後にさらに多数のJavaScript chunkとAPIを取得するため、これはTakusuki Liteに有利ではなく、標準側の下限値である。ページ内容も時刻で変わるため再測定時には多少変動する。

| 初期資産 | Takusuki Lite（公開LTL、15件をSSR済み） | takusuki.com標準（入口） | 削減率 |
|---|---:|---:|---:|
| HTML（圧縮転送） | 6,906 bytes | 7,751 bytes | 10.9% |
| CSS（圧縮転送） | 2,216 bytes（1件） | 28,056 bytes（15件） | 92.1% |
| JavaScript（圧縮転送） | 578 bytes（1件） | 20,015 bytes（entry 1件のみ） | 97.1%以上 |
| 上記合計 | 9,700 bytes | 55,822 bytes | **82.6%以上** |
| 初期request数（上記のみ） | 3 | 17 | **82.4%削減** |

Takusuki LiteのHTMLには既に15件のノート本文が含まれ、JavaScript無効でも閲覧できる。一方、標準クライアントの数値はアプリ入口のため、タイムライン表示に必要な動的chunk、API、画像は含まない。この条件でもLiteは初期JavaScriptが約1/35、CSSが約1/13、合計が約1/5.8である。メディア量は投稿内容に左右されるため表から除外したが、Liteは`loading="lazy"`、thumbnail、画像非表示・省データ・超軽量モードを提供する。

カスタム絵文字はノート/ユーザー/reaction内辞書を優先し、ノートごとの`emojis` API要求は行わない。takusuki.comが個別辞書を省略する場合と、辞書を持たないチャンネル文字列は全体一覧で補完する。全体一覧はサーバー側1時間TTL、最大5000件、同時要求統合、障害時stale/shortcode fallback。絵文字画像もlazy/async。チャンネルは既定15件、最大30件とuntilIdページング。

MFM拡張後もクライアントJavaScriptは増えていない。解析と安全なHTML生成はSSR側で行い、CSS増加はgzip約0.6 KiBに留めた。アニメーション系MFMは静的表示とし、CPU/GPUの継続負荷を発生させない。

## v2026.7.1 UIの負荷対策

- 320〜767pxはBottom Navigation、768px以上はSidebar。切替はCSS media queryのみ。
- ノート本文・ナビゲーション・投稿フォームはSSRし、hydrationなし。
- 操作SVGは同一originのsprite 1件へ統合し、1年immutable cache。
- 画像、アバター、絵文字は`loading="lazy"`、`decoding="async"`と寸法を維持。
- Timelineの既定15件、最大30件、ページ送り方式を維持。
- 自動更新、無限スクロール、MutationObserver、JavaScript animationはなし。

実ブラウザで320 / 375 / 390 / 430 / 768 / 1024 / 1920pxを検証した。全幅で15件を描画し、Console errorなし、横スクロールなし。最小操作領域はモバイル67px、デスクトップ48px。保存したダークテーマは再読込後に`color-scheme: dark`と背景色`rgb(16, 21, 18)`が適用された。
