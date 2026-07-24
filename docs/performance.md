# パフォーマンス

2026-07-24のproduction assets測定:

- 初期client JS: 1,186 bytes raw / 549 bytes gzip（目標50 KiB以下）
- CSS: 6,167 bytes raw / 2,082 bytes gzip
- Webフォント、tracker、polyfill: 0
- hydration/runtime framework: 0
- 1ページ既定15件、最大30件。無限スクロールなし。

SSR HTMLはAPI内容で変動するが、15件とthumbnail利用を標準にし100 KiBを目標とする。画像非表示・超軽量・クリックまで読まないモードを提供する。アニメーションと自動更新は標準で無効。

Lighthouse実ブラウザ測定は、この環境にChromium/Lighthouseがないため未取得。CIまたはステージングでPerformance 90 / Accessibility 95 / Best Practices 95 / SEO 90を閾値として記録する。静的テストでlandmark、skip link、遅延画像、CSPを確認済み。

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
