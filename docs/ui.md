# UI

## ナビゲーション

v2026.7.2の主要項目は、ホーム、ローカル、ソーシャル、投稿、チャンネル、通知、検索、プロフィールの8件。

- 320〜767px: 4列×2段の固定Bottom Navigation
- 768px以上: 左Sidebar
- 各項目は44px以上。投稿はTakusukiグリーンで主要操作と分かる
- Bottom Navigationの高さに`env(safe-area-inset-bottom)`を加算
- `main`とfooterの下余白はナビ高さを含み、本文を隠さない
- 外部icon libraryは使わず、同一originのSVG spriteを共有

横スクロール式は項目の発見性を下げ、展開menuは操作数とJavaScriptを増やすため採用しなかった。4列×2段は320pxでも各項目80px幅を確保でき、CSSだけで成立する。

## ロゴ

取得元: <https://083.takusuki.com/house/shell02/794b1f32-2791-4263-abda-1adb4b2aa7e4.png>

元画像は993×994、34,757 bytesのRGBA PNG。ヘッダー用途に192×192、10,020 bytesへ縮小し、`/assets/takusuki-logo.png?v=2026.7.2`として同一originから配信する。HTMLに32×32の寸法とaltを指定し、隣接するアプリ名は画像失敗時にも残る。主要ロゴなのでlazy loadingは付けない。

PWA用にはfavicon 32px、Apple Touch 180px、通常192/512px、maskable 512pxだけを生成する。通常・Apple・faviconは白背景へ黒いロゴを収める。maskableは主要部分を中央58%へ縮めてsafe zone内へ置き、Takusukiグリーン背景を付ける。すべて同一origin、PNG、バージョン付きURLで配信する。
