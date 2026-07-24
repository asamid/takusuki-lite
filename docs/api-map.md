# Misskey API対応表

対象はMisskey 2026.6.0 / commit `2954dee1081e601b50b372d7a39e9be361a7c774`。公式API概要: <https://misskey-hub.net/docs/for-developers/api/>

| 機能 | endpoint | 認証/権限 | 主入力・利用フィールド | page/cache/error | 実装ファイル | takusuki |
|---|---|---|---|---|---|---|
| インスタンス | `meta` | 不要 | 入力なし; name/version/policies/features | 共有20秒; 障害画面 | `meta.ts` | 200 |
| LTL | `notes/local-timeline` | 不要 | limit/untilId; Note | untilId; 共有20秒; LTL_DISABLED非500 | `notes/local-timeline.ts` | 200 |
| GTL | `notes/global-timeline` | 不要 | limit/untilId; Note | untilId; 共有20秒; GTL_DISABLED非500 | `notes/global-timeline.ts` | 200 |
| HTL | `notes/hybrid-timeline` | 必須/read:account | limit/untilId | untilId; private; 401 | `notes/hybrid-timeline.ts` | 認証なし401 |
| Home | `notes/timeline` | 必須/read:account | limit/untilId | untilId; private | `notes/timeline.ts` | コード確認 |
| ノート詳細 | `notes/show` | 公開は不要 | noteId; Note | 非page; 短期共有 | `notes/show.ts` | コード確認 |
| 返信 | `notes/children` | 公開は不要 | noteId/limit/untilId | untilId; 短期共有 | `notes/children.ts` | コード確認 |
| ノート検索 | `notes/search` | 不要 | query/limit/untilId; Note | untilId/offset; 短期共有 | `notes/search.ts` | policy有効 |
| ユーザー | `users/show` | 不要 | userId又はusername/host; User | 非page; 短期共有 | `users/show.ts` | コード確認 |
| ユーザーノート | `users/notes` | 不要 | userId/limit/untilId; Note | untilId; 短期共有 | `users/notes.ts` | コード確認 |
| ユーザー検索 | `users/search` | 不要 | query/origin/limit/offset; User | offset; 短期共有 | `users/search.ts` | policy有効 |
| 絵文字 | `emojis` | 不要 | emojis | 非page; 大容量なので共有 | `emojis.ts` | 200 |
| 自分 | `i` | 必須/read:account | User | private | `i.ts` | コード確認 |
| 通知 | `i/notifications` | 必須/read:notifications | limit/untilId/markAsRead=false | untilId; private | `i/notifications.ts` | コード確認 |
| お気に入り | `i/favorites` | 必須/read:favorites | limit/untilId; favorite.note | untilId; private | `i/favorites.ts` | コード確認 |
| 投稿/返信/Renote | `notes/create` | 必須/write:notes | text,cw,visibility,replyId,renoteId | private; rate limit尊重 | `notes/create.ts` | コード確認 |
| 削除 | `notes/delete` | 必須/write:notes | noteId | private | `notes/delete.ts` | コード確認 |
| reaction +/- | `notes/reactions/create`,`delete` | 必須/write:reactions | noteId,reaction | private | 同名ファイル | コード確認 |
| favorite +/- | `notes/favorites/create`,`delete` | 必須/write:favorites | noteId | private | 同名ファイル | コード確認 |
| MiAuth check | `/api/miauth/:session/check` | session一回 | ok/token/user | no-store | `ApiServerService.ts` | feature有効 |
| フォロー中チャンネル | `channels/followed` | 必須/read:channels | limit/untilId; Channel | untilId; private | `channels/followed.ts` | 未認証401、コード確認 |
| チャンネル詳細 | `channels/show` | 公開は不要、ログイン時flags | channelId; Channel | private利用 | `channels/show.ts` | 読取200 |
| チャンネルTL | `channels/timeline` | 公開は不要 | channelId/limit/untilId/allowPartial; Note | untilId; ログイン時private | `channels/timeline.ts` | 読取200 |

APIエラーのHTTP 401/403/404/429を維持し、それ以外の上流5xxは502/503へ正規化する。認証応答は共有キャッシュしない。
