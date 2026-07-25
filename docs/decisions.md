# 重要判断

- 2026-07-23: ランタイム依存0のNode SSRを採用。初期JSと保守面積を最小化するため。
- 2026-07-23: BFFを採用。tokenをブラウザへ渡さず、公開キャッシュとtimeout/size制限を集中管理するため。
- 2026-07-23: OAuth metadata 404の実測を受け、利用可能なMiAuthを採用。将来metadataとclient登録手順を確認できた場合だけOAuth+PKCEへ切替える。
- 2026-07-23: Streaming/自動更新を標準搭載しない。低速回線とサーバー負荷を優先し手動更新を提供。
- 2026-07-23: Service Workerを採用しない。認証APIの誤保存リスクに対して効果が小さいため。
- 2026-07-24: 絵文字描画はAPI内辞書優先+チャンネル用TTL catalogとした。ノートごとの一覧取得を避けるため。
- 2026-07-24: 投稿二重送信はJS補助に依存せず、セッション内submission IDを10分間一回利用にした。
- 2026-07-24: チャンネル所有者名はN+1取得せず、APIが返すuserIdだけを表示する。
- 2026-07-24: MFMは公式rendererの全関数名を依存0のSSR scannerで認識する。低負荷を守るため連続animationと数式rendererは追加せず、動的効果は意味を保つ静的装飾へ落とす。CSS値はallowlist/range検証する。
- 2026-07-24: 標準クライアントとのサイズ比較は、変動する画像を除き、公開URLを`--compressed`で取得したHTML・直接CSS・entry JSの転送量で記録する。標準側の遅延chunkを除く保守的な下限比較と明記する。
- 2026-07-24: v2026.7.1のUIは320pxを基準にし、768px未満はBottom Navigation、以上はSidebarとする。画面判定はCSSだけで行い、SSRとJavaScriptなしの操作性を維持する。
- 2026-07-24: アイコンは外部ライブラリを導入せず、同一originのSVG spriteへ集約する。各ノートへのpath重複、外部通信、icon fontを避けるため。
- 2026-07-24: PWAはmanifestとstandalone表示だけを改善し、Service Workerは引き続き採用しない。認証済み応答の誤キャッシュを避けるため。
- 2026-07-25: 8項目のモバイルナビは横スクロールや極小文字を避け、4列×2段を採用する。各行56pxで44px以上の操作領域と判読可能なラベルを維持し、Safe Area分は下端へ加算する。
- 2026-07-25: 「ソーシャル」はtakusuki.comで実測した認証必須`notes/hybrid-timeline`を使用する。公開GTLの通常導線とallowlistは削除し、旧閲覧URLだけを302で移行する。
- 2026-07-25: 指定ロゴは実行時hotlinkせず、取得元のRGBA PNGを192pxへ縮小して同一originからimmutable配信する。PWAアイコンは既存の汎用SVGを維持し、第三者ロゴの用途を拡大しない。
