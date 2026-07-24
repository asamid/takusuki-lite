import { MisskeyError, validateId } from './misskey.mjs';

const visibilities = new Set(['public', 'home', 'followers', 'specified']);

export function buildNoteCreate(data, maxLength = 5000) {
  const text = typeof data.text === 'string' ? data.text : '';
  const cw = typeof data.cw === 'string' ? data.cw.trim() : '';
  const visibility = String(data.visibility ?? 'home');
  const replyId = data.replyId ? String(data.replyId) : null;
  const renoteId = data.renoteId ? String(data.renoteId) : null;
  const channelId = data.channelId ? String(data.channelId) : null;

  if (!visibilities.has(visibility)) throw new MisskeyError('公開範囲が不正です。', 400, 'INVALID_VISIBILITY');
  if (text.length > maxLength) throw new MisskeyError(`本文は${maxLength}文字以内にしてください。`, 400, 'TEXT_TOO_LONG');
  if (cw.length > 100) throw new MisskeyError('CWは100文字以内にしてください。', 400, 'CW_TOO_LONG');
  if (replyId && !validateId(replyId)) throw new MisskeyError('返信先ノートIDが不正です。', 400, 'INVALID_REPLY_ID');
  if (renoteId && !validateId(renoteId)) throw new MisskeyError('Renote先ノートIDが不正です。', 400, 'INVALID_RENOTE_ID');
  if (channelId && !validateId(channelId)) throw new MisskeyError('チャンネルIDが不正です。', 400, 'INVALID_CHANNEL_ID');
  if (!text.trim() && !renoteId) throw new MisskeyError('本文を入力してください。', 400, 'EMPTY_NOTE');

  const visibleUserIds = visibility === 'specified'
    ? String(data.visibleUserIds ?? '').split(/[\s,]+/).filter(Boolean)
    : [];
  if (visibility === 'specified' && visibleUserIds.length === 0) throw new MisskeyError('宛先ユーザーを指定してください。', 400, 'RECIPIENT_REQUIRED');
  if (visibleUserIds.length > 20 || visibleUserIds.some((id) => !validateId(id))) throw new MisskeyError('宛先ユーザーIDが不正です。', 400, 'INVALID_RECIPIENT');

  return {
    text: text.trim() ? text : null,
    cw: cw || null,
    visibility,
    visibleUserIds,
    localOnly: data.localOnly === 'on',
    ...(replyId ? { replyId } : {}),
    ...(renoteId ? { renoteId } : {}),
    ...(channelId ? { channelId } : {}),
  };
}
