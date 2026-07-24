import { safeMediaUrl } from './misskey.mjs';

export function noteModel(note) {
  if (!note || typeof note !== 'object') return null;
  const user = note.user ?? {};
  return {
    id: String(note.id ?? ''),
    createdAt: String(note.createdAt ?? ''),
    text: typeof note.text === 'string' ? note.text : '',
    cw: typeof note.cw === 'string' ? note.cw : null,
    visibility: ['public', 'home', 'followers', 'specified'].includes(note.visibility) ? note.visibility : 'unknown',
    user: {
      id: String(user.id ?? ''),
      name: String(user.name || user.username || '不明なユーザー'),
      username: String(user.username ?? ''),
      host: user.host ? String(user.host) : null,
      avatarUrl: safeMediaUrl(user.avatarUrl),
      emojis: cleanEmojiMap(user.emojis),
    },
    replyId: note.replyId ? String(note.replyId) : null,
    reply: note.reply ? noteModel(note.reply) : null,
    renote: note.renote ? noteModel(note.renote) : null,
    files: Array.isArray(note.files) ? note.files.map((file) => ({
      id: String(file.id ?? ''),
      name: String(file.name ?? 'file'),
      type: String(file.type ?? 'application/octet-stream'),
      size: Number(file.size ?? 0),
      sensitive: Boolean(file.isSensitive),
      thumbnailUrl: safeMediaUrl(file.thumbnailUrl || file.webpublicUrl),
      url: safeMediaUrl(file.webpublicUrl || file.url),
      width: Number(file.properties?.width ?? 0) || null,
      height: Number(file.properties?.height ?? 0) || null,
    })) : [],
    poll: note.poll && Array.isArray(note.poll.choices) ? {
      multiple: Boolean(note.poll.multiple),
      expiresAt: note.poll.expiresAt ? String(note.poll.expiresAt) : null,
      choices: note.poll.choices.map((choice) => ({ text: String(choice.text ?? ''), votes: Number(choice.votes ?? 0), isVoted: Boolean(choice.isVoted) })),
    } : null,
    reactions: note.reactions && typeof note.reactions === 'object'
      ? Object.entries(note.reactions).map(([name, count]) => ({ name, count: Number(count) })).filter((r) => Number.isFinite(r.count))
      : [],
    reactionEmojis: cleanEmojiMap(note.reactionEmojis),
    emojis: cleanEmojiMap(note.emojis),
    myReaction: typeof note.myReaction === 'string' ? note.myReaction : null,
    localOnly: Boolean(note.localOnly),
    channel: note.channel && typeof note.channel === 'object' ? {
      id: String(note.channel.id ?? ''),
      name: String(note.channel.name ?? ''),
    } : null,
    repliesCount: Number(note.repliesCount ?? 0),
    renoteCount: Number(note.renoteCount ?? 0),
  };
}

function cleanEmojiMap(value) {
  if (!value || typeof value !== 'object') return {};
  return Object.fromEntries(Object.entries(value)
    .filter(([name, url]) => /^[a-zA-Z0-9_+-]+(?:@[a-zA-Z0-9.-]+)?$/.test(name) && safeMediaUrl(url))
    .map(([name, url]) => [name, safeMediaUrl(url)]));
}

export function channelModel(channel) {
  if (!channel || typeof channel !== 'object') return null;
  return {
    id: String(channel.id ?? ''),
    createdAt: String(channel.createdAt ?? ''),
    lastNotedAt: channel.lastNotedAt ? String(channel.lastNotedAt) : null,
    name: String(channel.name ?? '名称未設定'),
    description: typeof channel.description === 'string' ? channel.description : '',
    userId: channel.userId ? String(channel.userId) : null,
    bannerUrl: safeMediaUrl(channel.bannerUrl),
    usersCount: Number(channel.usersCount ?? 0),
    notesCount: Number(channel.notesCount ?? 0),
    isSensitive: Boolean(channel.isSensitive),
    isFollowing: channel.isFollowing === true,
    isFavorited: channel.isFavorited === true,
    isArchived: Boolean(channel.isArchived),
  };
}
