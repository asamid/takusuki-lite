# 調査記録

確認日: 2026-07-23 UTC

## 対象

- takusuki.com `/api/meta`: `TRPGがすきー！`, Misskey `2026.6.0`, URI `https://takusuki.com`。
- Misskey安定版: GitHub release `2026.6.0`（2026-06-22公開）、tag commit `2954dee1081e601b50b372d7a39e9be361a7c774`。
- 参照リポジトリ: <https://github.com/misskey-dev/misskey/tree/2026.6.0>
- 公式開発者文書: <https://misskey-hub.net/docs/for-developers/>

## リポジトリと型

monorepoで、バックエンドは `packages/backend`、フロントエンドは `packages/frontend`、SDKとOpenAPI生成型は `packages/misskey-js` にある。API登録は `packages/backend/src/server/api/endpoints.ts`、個別入力スキーマ・権限・エラーは `packages/backend/src/server/api/endpoints/**`、生成型は `packages/misskey-js/src/autogen/types.ts`。権限一覧は `packages/misskey-js/src/consts.ts`。

本実装で照合した主なファイル:

- `notes/local-timeline.ts`, `global-timeline.ts`, `hybrid-timeline.ts`, `timeline.ts`
- `notes/show.ts`, `children.ts`, `search.ts`, `create.ts`, `delete.ts`
- `notes/reactions/{create,delete}.ts`, `notes/favorites/{create,delete}.ts`
- `users/{show,notes,search}.ts`, `i/{favorites,notifications}.ts`, `emojis.ts`, `meta.ts`
- `server/api/ApiServerService.ts`（`POST /api/miauth/:session/check`）
- `server/oauth/OAuth2ProviderService.ts`, `server/WellKnownServerService.ts`
- `server/api/stream/*`, `StreamingApiServerService.ts`

## takusuki.com 実測

低頻度・読み取り専用で確認した。

| 対象 | 結果 |
|---|---|
| `POST /api/meta` | 200、CORS `Access-Control-Allow-Origin: *` |
| `POST /api/notes/local-timeline` limit=1 | 200 |
| `POST /api/notes/global-timeline` limit=1 | 200 |
| `POST /api/notes/hybrid-timeline` limit=1 | 401（認証必須、仕様どおり） |
| `POST /api/emojis` | 200、約863 KiB。このため短期キャッシュ必須 |
| `OPTIONS /api/meta` | 204、POST/OPTIONSとContent-Typeを許可 |
| `/.well-known/nodeinfo` | NodeInfo 2.0/2.1 URLを公開 |
| `/manifest.json` | 取得可能 |
| `/.well-known/oauth-authorization-server` | 404 |

`meta.policies`: `ltlAvailable=true`, `gtlAvailable=true`, `canSearchNotes=true`, `canSearchUsers=true`, `canPublicNote=true`。`meta.features`: `localTimeline=true`, `globalTimeline=true`, `miauth=true`。したがってLTL/GTLを表示し、HTL/ホームはログイン後だけ表示する。旧称ソーシャル相当は現行APIでは `notes/hybrid-timeline` で、未認証公開APIではない。

### v2026.7.2再確認（2026-07-25）

`POST https://takusuki.com/api/meta`を再確認し、Misskey `2026.6.0`、`features.miauth=true`、`policies.ltlAvailable=true`を確認した。`POST /api/notes/hybrid-timeline`へ`{"limit":1,"withRenotes":true}`を認証なしで1回だけ送信し、HTTP 401、`CREDENTIAL_REQUIRED`を確認した。v2026.7.2の「ソーシャル」はこのendpointへサーバー側BFFからセッショントークン付きでアクセスし、公開共有cacheを使わない。GTLはサーバー側で利用可能だが、製品要件により通常UIとBFF allowlistから除外した。

指定ロゴ`https://083.takusuki.com/house/shell02/794b1f32-2791-4263-abda-1adb4b2aa7e4.png`は同日にHTTP 200、`image/png`、34,757 bytes、993×994、8-bit RGBA、非interlaceとして確認した。実行時hotlinkはせず、開発時に192×192 RGBA PNGへ縮小した`public/assets/takusuki-logo.png`を配信する。

OAuth実装自体は2026.6.0本体にあり、PKCE S256必須（`OAuth2ProviderService.ts`）。しかし対象ホストのRFC 8414メタデータを404と実測したため「利用可能」と断定せず、確認済みMiAuthを採用した。MiAuth sessionはUUIDを毎回生成し、checkは一度しかtokenを返さない（`fetched`更新）。

## データ構造

`Note`は `text`, `cw`, `visibility`, `user`, `replyId/reply`, `renoteId/renote`, `files`, `poll`, `reactions`, `reactionEmojis` 等を持つ。純Renoteは本文なし+`renote`、引用Renoteは本文あり+`renote`。投票は`multiple`, `expiresAt`, `choices[{text,votes,isVoted}]`。ファイルは`thumbnailUrl`, `webpublicUrl`, `url`, `type`, `size`, `properties.width/height`, `isSensitive`を使い、URL形式を推測変換しない。

MFMは公式`packages/frontend/src/components/global/MkMfm.ts`のnode分岐を基準に、安全なSSRサブセットとして実装する。テキスト、改行、HTTPS URL、ラベル付きリンク、メンション、ハッシュタグ、カスタム/Unicode絵文字、code、quote、bold、strike、italic、small、center、plain、数式の軽量code表示に加え、現行の全関数名（tada/jelly/twitch/shake/spin/jump/bounce/flip/x2/x3/x4/font/blur/rainbow/sparkle/rotate/position/scale/fg/bg/border/ruby/unixtime/clickable）を認識する。任意HTML・`innerHTML`は使わない。

## Streaming、制限、キャッシュ

Streamingは `/streaming` WebSocketで、認証アプリ利用には`read:account`が必要。初期軽量版は常時接続を実装せず手動更新とページ送りを標準とする。API個別の`meta.limit`がレート制限を定義し、利用者ポリシーの`rateLimitFactor`も適用される。429とRetry-AfterをBFFで保持し、書込みはさらにIP単位20回/分に制限した。

Misskey APIレスポンスは原則`no-store`でETagを確認できなかった。BFFは未認証公開GET相当だけ20秒共有メモリキャッシュし、認証tokenを含む要求は一切共有しない。

## ライセンス

MisskeyはAGPL-3.0-only。本成果物はMisskeyコードをコピー・リンクせず、公開HTTP APIを呼ぶ独立実装である。参照した型・スキーマは互換性確認にのみ使用した。詳細は [licenses.md](licenses.md)。

## 2026-07-24 投稿・絵文字・チャンネル追調査

Misskey `2026.6.0` tag commitは同じ`2954dee1081e601b50b372d7a39e9be361a7c774`。

- `notes/create.ts`: `write:notes`、300回/時。`text`, `cw`, `visibility`, `visibleUserIds`, `localOnly`, `replyId`, `renoteId`, `channelId`を確認。空白のみ本文はpure Renote以外拒否、CW上限100、textはinstance最大長。
- `channels/followed.ts`: credentialと`read:channels`必須。`limit` 1〜100、`untilId/sinceId`。
- `channels/show.ts`: credential任意、`channelId`必須。存在しない場合`NO_SUCH_CHANNEL`。
- `channels/timeline.ts`: credential任意、`channelId`, `limit`, `untilId/sinceId`, `allowPartial`。
- 生成型`components.schemas.Channel`: id, createdAt, lastNotedAt, name, description, userId, bannerUrl, usersCount, notesCount, isFollowing?, isFavorited?等。所有者Userオブジェクトや絵文字辞書は返さない。
- 生成型`components.schemas.Note/UserLite`: `note.emojis`, `note.reactionEmojis`, `user.emojis`はいずれも名前→URL辞書。`myReaction`も確認。

takusuki.com読み取り実測:

- `channels/featured`: 200。実レスポンスキーを上記Channel型と照合。
- `channels/followed`: tokenなし401（認証必須を確認）。
- featured channelに対する`channels/show`と`channels/timeline`: 200。
- `emojis`: `{ emojis: [{ name, url, aliases, category }] }`。実URL例は`https://083.takusuki.com/...gif`で、文字列連結は不要。

書込みAPIは本番へ送信せず、同形式のBFFモックE2Eで検証した。

### 個別絵文字辞書省略の実例

2026-07-24 14:26 UTCの公開ノート`ap2ll6ghb3`を読み取り確認した。本文に`:coc_7:`と`:blobcat_udekumi:`、表示名に`:vs::vt::ts::oki::nn:`がある一方、`note.emojis`は欠落し`user.emojis`は空だった。全体`emojis`一覧には全shortcodeが存在し、URL hostは`083.takusuki.com`だった。このため個別辞書だけでは表示できず、通常timeline・詳細・user・検索・通知・favoriteでもTTL全体catalogへフォールバックする。

2026-07-24 14:31 UTCの公開ノート`ap2lrrj915`では、reaction keyが`:blobcat_huu@.:`、`reactionEmojis`は空だった。`@.`はローカル絵文字を表し、全体一覧の名前は`blobcat_huu`なので、catalog照合時だけlocal suffixを除去する。本文`**$[font.serif ...]**`も実測し、安全な軽量MFMとして太字と許可済みfont effectを構造化する。

### MFM拡張調査

2026-07-24、同commitの`packages/frontend/src/components/global/MkMfm.ts`全分岐を確認した。アニメーション系は利用者設定`advancedMfm && animatedMfm`のときだけ動作する。Liteでは低負荷・`prefers-reduced-motion`重視のため、関数は認識して制御文字を除去するが、jelly/twitch/shake/spin/jump/bounceは静的表示、rainbow/sparkleも軽量な静的装飾とした。厳格な`style-src 'self'`を維持するため、`fg/bg/position/scale/border`の利用者指定CSS値はHTMLへ出さず固定classで意味を示し、rotateは固定90度単位classへ丸める。未認識関数も内容をHTML escapeして読める状態を保つ。
