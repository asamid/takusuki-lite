import crypto from 'node:crypto';
import { config } from './config.mjs';
import { safeMediaUrl } from './misskey.mjs';

export const escapeHtml = (value) => String(value ?? '').replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const attr = escapeHtml;

function icon(name) {
  return `<svg class="icon" aria-hidden="true"><use href="/assets/icons.svg?v=${attr(config.version)}#${name}"></use></svg>`;
}

export function settingsFrom(url) {
  const q = url.searchParams;
  const mode = ['normal', 'data', 'ultra'].includes(q.get('mode')) ? q.get('mode') : 'normal';
  return {
    mode,
    images: q.get('images') !== 'off' && mode !== 'ultra',
    avatars: q.get('avatars') !== 'off' && mode !== 'ultra',
    emoji: q.get('emoji') !== 'text' && q.get('images') !== 'off' && mode === 'normal' ? 'image' : 'text',
    media: q.get('media') === 'click' || mode === 'data' ? 'click' : 'auto',
    motion: q.get('motion') !== 'on',
    theme: ['light', 'dark', 'auto'].includes(q.get('theme')) ? q.get('theme') : 'auto',
    font: Math.min(24, Math.max(14, Number(q.get('font')) || 16)),
    spacing: ['compact', 'normal', 'wide'].includes(q.get('spacing')) ? q.get('spacing') : 'normal',
    limit: Math.min(30, Math.max(5, Number(q.get('limit')) || config.defaultPageSize)),
  };
}

function emojiUrl(name, dictionaries) {
  const plain = name.replace(/^:|:$/g, '');
  const candidates = plain.endsWith('@.') ? [plain, plain.slice(0, -2)] : [plain];
  for (const dictionary of dictionaries) {
    for (const candidate of candidates) {
      const value = dictionary instanceof Map ? dictionary.get(candidate) : dictionary?.[candidate];
      if (value && safeMediaUrl(value)) return safeMediaUrl(value);
    }
  }
  return null;
}

function emojiImage(name, url, settings) {
  const shortcode = `:${name}:`;
  if (settings.emoji !== 'image' || !url) return escapeHtml(shortcode);
  return `<img class="custom-emoji" src="${attr(url)}" alt="${attr(shortcode)}" title="${attr(shortcode)}" width="20" height="20" loading="lazy" decoding="async">`;
}

function richSegment(text, settings, dictionaries) {
  const pattern = /(\[[^\]\n]{1,256}\]\(https:\/\/[^\s<>()]+\)|https:\/\/[^\s<]+|@[a-zA-Z0-9_]+(?:@[a-zA-Z0-9.-]+)?|#[\p{L}\p{N}_]+|:[a-zA-Z0-9_+-]+(?:@[a-zA-Z0-9.-]+)?:)/gu;
  let cursor = 0;
  let output = '';
  for (const match of String(text ?? '').matchAll(pattern)) {
    output += escapeHtml(text.slice(cursor, match.index));
    const token = match[0];
    if (token.startsWith('[')) {
      const link = token.match(/^\[([^\]\n]+)\]\((https:\/\/[^\s<>()]+)\)$/);
      try {
        const url = new URL(link[2]);
        output += `<a href="${attr(url.href)}" rel="noopener noreferrer nofollow">${escapeHtml(link[1])}</a>`;
      } catch { output += escapeHtml(token); }
    } else if (token.startsWith(':')) {
      const name = token.slice(1, -1);
      output += emojiImage(name, emojiUrl(name, dictionaries), settings);
    } else if (token.startsWith('https://')) {
      try {
        const url = new URL(token);
        output += `<a href="${attr(url.href)}" rel="noopener noreferrer nofollow">${escapeHtml(token)}</a>`;
      } catch { output += escapeHtml(token); }
    } else if (token.startsWith('#')) {
      output += `<a href="/search?type=notes&amp;q=${encodeURIComponent(token)}">${escapeHtml(token)}</a>`;
    } else {
      output += `<span class="mention">${escapeHtml(token)}</span>`;
    }
    cursor = (match.index ?? 0) + token.length;
  }
  return output + escapeHtml(text.slice(cursor)).replace(/\n/g, '<br>');
}

const mfmEffectClasses = new Map([
  ['x2', 'mfm-x2'],
  ['x3', 'mfm-x3'],
  ['x4', 'mfm-x4'],
  ['tada', 'mfm-tada'],
  ['jelly', 'mfm-effect-static'],
  ['twitch', 'mfm-effect-static'],
  ['shake', 'mfm-effect-static'],
  ['spin', 'mfm-effect-static'],
  ['jump', 'mfm-effect-static'],
  ['bounce', 'mfm-effect-static'],
  ['blur', 'mfm-blur'],
  ['rainbow', 'mfm-rainbow'],
  ['sparkle', 'mfm-sparkle'],
]);

const mfmFontClasses = new Map([
  ['serif', 'mfm-font-serif'],
  ['monospace', 'mfm-font-monospace'],
  ['cursive', 'mfm-font-cursive'],
  ['fantasy', 'mfm-font-fantasy'],
  ['emoji', 'mfm-font-emoji'],
  ['math', 'mfm-font-math'],
]);

function mfmSpec(raw) {
  const [name, ...rawArgs] = raw.split('.');
  const args = new Map();
  for (const item of rawArgs) {
    const separator = item.indexOf('=');
    args.set(separator < 0 ? item : item.slice(0, separator), separator < 0 ? true : item.slice(separator + 1));
  }
  return { name, args };
}

function renderMfmEffect(raw, content, plainContent) {
  const directClass = mfmEffectClasses.get(raw);
  if (directClass) return `<span class="${directClass}">${content}</span>`;
  const { name, args } = mfmSpec(raw);
  const baseClass = mfmEffectClasses.get(name);
  if (baseClass) return `<span class="${baseClass}">${content}</span>`;
  if (name === 'font') {
    const family = [...mfmFontClasses.keys()].find((key) => args.has(key));
    return family ? `<span class="${mfmFontClasses.get(family)}">${content}</span>` : content;
  }
  if (name === 'flip') {
    const direction = args.has('h') && args.has('v') ? 'hv' : args.has('v') ? 'v' : 'h';
    return `<span class="mfm-flip-${direction}">${content}</span>`;
  }
  if (name === 'rotate') {
    const parsed = Number.parseFloat(args.get('deg'));
    const degrees = Number.isFinite(parsed) ? ((Math.round(parsed / 90) * 90) % 360 + 360) % 360 : 90;
    return `<span class="mfm-rotate-${degrees}">${content}</span>`;
  }
  if (name === 'position') return `<span class="mfm-position">${content}</span>`;
  if (name === 'scale') return `<span class="mfm-scale">${content}</span>`;
  if (name === 'fg' || name === 'bg') return `<span class="mfm-${name}">${content}</span>`;
  if (name === 'border') return `<span class="mfm-border">${content}</span>`;
  if (name === 'ruby') {
    const separator = plainContent.lastIndexOf(' ');
    if (separator > 0) return `<ruby>${escapeHtml(plainContent.slice(0, separator))}<rt>${escapeHtml(plainContent.slice(separator + 1))}</rt></ruby>`;
    return content;
  }
  if (name === 'unixtime' && /^\d{1,12}$/.test(plainContent.trim())) {
    const date = new Date(Number(plainContent.trim()) * 1000);
    if (!Number.isNaN(date.valueOf())) return `<time class="mfm-unixtime" datetime="${attr(date.toISOString())}">${escapeHtml(date.toLocaleString('ja-JP', { timeZone: 'UTC' }))} UTC</time>`;
  }
  if (name === 'clickable') return `<span class="mfm-clickable">${content}</span>`;
  return content;
}

function findMfmClose(text, start) {
  let depth = 1;
  for (let index = start; index < text.length; index += 1) {
    if (text.startsWith('$[', index)) {
      depth += 1;
      index += 1;
    } else if (text[index] === ']') {
      depth -= 1;
      if (depth === 0) return index;
    }
  }
  return -1;
}

function decoratedSegment(text, settings, dictionaries, depth = 0) {
  if (depth > 8) return richSegment(text, settings, dictionaries);
  let cursor = 0;
  let output = '';
  while (cursor < text.length) {
    const boldStart = text.indexOf('**', cursor);
    const strikeStart = text.indexOf('~~', cursor);
    const italicStart = text.indexOf('<i>', cursor);
    const mfmStart = text.indexOf('$[', cursor);
    const starts = [boldStart, strikeStart, italicStart, mfmStart].filter((value) => value >= 0);
    if (starts.length === 0) {
      output += richSegment(text.slice(cursor), settings, dictionaries);
      break;
    }
    const start = Math.min(...starts);
    output += richSegment(text.slice(cursor, start), settings, dictionaries);
    if (start === boldStart) {
      const close = text.indexOf('**', start + 2);
      if (close < 0) {
        output += richSegment(text.slice(start), settings, dictionaries);
        break;
      }
      output += `<strong>${decoratedSegment(text.slice(start + 2, close), settings, dictionaries, depth + 1)}</strong>`;
      cursor = close + 2;
      continue;
    }
    if (start === strikeStart) {
      const close = text.indexOf('~~', start + 2);
      if (close < 0) {
        output += richSegment(text.slice(start), settings, dictionaries);
        break;
      }
      output += `<del>${decoratedSegment(text.slice(start + 2, close), settings, dictionaries, depth + 1)}</del>`;
      cursor = close + 2;
      continue;
    }
    if (start === italicStart) {
      const close = text.indexOf('</i>', start + 3);
      if (close < 0) {
        output += richSegment(text.slice(start), settings, dictionaries);
        break;
      }
      output += `<i>${decoratedSegment(text.slice(start + 3, close), settings, dictionaries, depth + 1)}</i>`;
      cursor = close + 4;
      continue;
    }
    const separator = text.indexOf(' ', start + 2);
    const close = findMfmClose(text, start + 2);
    if (separator < 0 || close < 0 || separator > close) {
      output += richSegment(text.slice(start, start + 2), settings, dictionaries);
      cursor = start + 2;
      continue;
    }
    const effect = text.slice(start + 2, separator);
    const plainContent = text.slice(separator + 1, close);
    const content = decoratedSegment(plainContent, settings, dictionaries, depth + 1);
    output += renderMfmEffect(effect, content, plainContent);
    cursor = close + 1;
  }
  return output;
}

export function renderRichText(text, settings, ...dictionaries) {
  const parts = String(text ?? '').split(/(<plain>[\s\S]*?<\/plain>|```[\s\S]*?```|`[^`\n]*`|\\\([\s\S]*?\\\)|\\\[[\s\S]*?\\\])/g);
  return parts.map((part) => part.startsWith('```') && part.endsWith('```')
    ? `<pre><code>${escapeHtml(part.slice(3, -3))}</code></pre>`
    : part.startsWith('<plain>') && part.endsWith('</plain>')
      ? escapeHtml(part.slice(7, -8)).replace(/\n/g, '<br>')
      : part.startsWith('\\(') && part.endsWith('\\)')
        ? `<code class="mfm-math-inline">${escapeHtml(part.slice(2, -2))}</code>`
        : part.startsWith('\\[') && part.endsWith('\\]')
          ? `<pre class="mfm-math-block"><code>${escapeHtml(part.slice(2, -2))}</code></pre>`
    : part.startsWith('`') && part.endsWith('`')
      ? `<code>${escapeHtml(part.slice(1, -1))}</code>`
      : /^>\s?[^]*$/.test(part) && part.split('\n').every((line) => /^>\s?/.test(line))
        ? `<blockquote>${decoratedSegment(part.split('\n').map((line) => line.replace(/^>\s?/, '')).join('\n'), settings, dictionaries)}</blockquote>`
        : part.startsWith('<center>') && part.endsWith('</center>')
          ? `<div class="mfm-center">${decoratedSegment(part.slice(8, -9), settings, dictionaries)}</div>`
          : part.startsWith('<small>') && part.endsWith('</small>')
            ? `<small>${decoratedSegment(part.slice(7, -8), settings, dictionaries)}</small>`
            : decoratedSegment(part, settings, dictionaries)).join('');
}

function media(file, settings) {
  const label = `${file.name} (${file.type}, ${Math.ceil(file.size / 1024)} KiB)`;
  if (!settings.images || file.sensitive || settings.media === 'click') {
    return `<li><a href="${attr(file.url || '#')}" rel="noopener noreferrer">${escapeHtml(label)}${file.sensitive ? '（センシティブ）' : ''}</a></li>`;
  }
  if (file.type.startsWith('image/') && file.thumbnailUrl) {
    const width = file.width ? ` width="${file.width}"` : ' width="320"';
    const height = file.height ? ` height="${file.height}"` : ' height="240"';
    return `<li><a href="${attr(file.url || file.thumbnailUrl)}" rel="noopener noreferrer"><img src="${attr(file.thumbnailUrl)}" alt="${attr(file.name)}" loading="lazy" decoding="async"${width}${height}></a></li>`;
  }
  return `<li><a href="${attr(file.url || '#')}" rel="noopener noreferrer">${escapeHtml(label)}</a></li>`;
}

export function noteCard(note, settings, session = null, catalog = new Map()) {
  if (!note) return '<article class="note"><p>このノートは削除済み、または閲覧できません。</p></article>';
  if (note.renote && !note.text && note.files.length === 0) {
    return `<article class="note renote"><p class="meta">Renote by ${renderRichText(note.user.name, settings, note.user.emojis, catalog)}</p>${noteCard(note.renote, settings, session, catalog)}</article>`;
  }
  const account = `@${note.user.username}${note.user.host ? `@${note.user.host}` : ''}`;
  const avatar = settings.avatars && note.user.avatarUrl ? `<img class="avatar" src="${attr(note.user.avatarUrl)}" alt="" width="40" height="40" loading="lazy" decoding="async">` : '';
  const dictionaries = [note.emojis, note.user.emojis, catalog];
  const body = `<div class="note-text">${renderRichText(note.text || (note.files.length ? '添付ファイル' : '（本文なし）'), settings, ...dictionaries)}</div>`;
  const content = note.cw ? `<details><summary>CW: ${renderRichText(note.cw, settings, ...dictionaries)}</summary>${body}</details>` : body;
  const files = note.files.length ? `<ul class="media">${note.files.map((f) => media(f, settings)).join('')}</ul>` : '';
  const poll = note.poll ? `<section aria-label="投票結果"><p>投票${note.poll.multiple ? '（複数選択）' : ''}</p><ul>${note.poll.choices.map((c) => `<li>${escapeHtml(c.text)}: ${c.votes}票${c.isVoted ? '（投票済み）' : ''}</li>`).join('')}</ul></section>` : '';
  const reactions = note.reactions.length ? `<p class="reactions" aria-label="リアクション">${note.reactions.map((r) => {
    const name = r.name.replace(/^:|:$/g, '');
    const icon = r.name.startsWith(':') ? emojiImage(name, emojiUrl(name, [note.reactionEmojis, note.emojis, catalog]), settings) : escapeHtml(r.name);
    return `<span${note.myReaction === r.name ? ' aria-label="自分が付けたリアクション"' : ''}>${icon} ${r.count}${note.myReaction === r.name ? ' ✓' : ''}</span>`;
  }).join(' ')}</p>` : '';
  const submission = () => crypto.randomUUID();
  const actions = session ? `<div class="note-actions" aria-label="ノート操作"><a class="icon-action" href="/compose?replyId=${attr(note.id)}">${icon('reply')}<span>返信</span></a><a class="icon-action" href="/compose?renoteId=${attr(note.id)}">${icon('quote')}<span>引用</span></a><form class="inline write-form" method="post" action="/action/note"><input type="hidden" name="csrf" value="${attr(session.csrf)}"><input type="hidden" name="submissionId" value="${submission()}"><input type="hidden" name="renoteId" value="${attr(note.id)}">${note.channel ? `<input type="hidden" name="channelId" value="${attr(note.channel.id)}">` : ''}<input type="hidden" name="visibility" value="public"><button class="icon-action" aria-label="Renote">${icon('renote')}<span>Renote</span></button></form><form class="inline reaction-form write-form" method="post" action="/action/reaction"><input type="hidden" name="csrf" value="${attr(session.csrf)}"><input type="hidden" name="submissionId" value="${submission()}"><input type="hidden" name="noteId" value="${attr(note.id)}"><label><span class="visually-hidden">リアクション</span><input name="reaction" value="👍" size="3" maxlength="64" required></label><button class="icon-action" aria-label="リアクションを追加">${icon('reaction')}<span>追加</span></button></form>${note.myReaction ? `<form class="inline write-form" method="post" action="/action/reaction-delete"><input type="hidden" name="csrf" value="${attr(session.csrf)}"><input type="hidden" name="submissionId" value="${submission()}"><input type="hidden" name="noteId" value="${attr(note.id)}"><button class="icon-action">${icon('reaction')}<span>解除</span></button></form>` : ''}<form class="inline write-form" method="post" action="/action/favorite"><input type="hidden" name="csrf" value="${attr(session.csrf)}"><input type="hidden" name="submissionId" value="${submission()}"><input type="hidden" name="noteId" value="${attr(note.id)}"><button class="icon-action" aria-label="お気に入り">${icon('star')}<span>お気に入り</span></button></form></div>` : '';
  const quote = note.renote ? `<div class="quote">${noteCard(note.renote, settings, session, catalog)}</div>` : '';
  const reply = note.reply ? `<div class="reply-source"><p>返信元:</p>${noteCard(note.reply, settings, null, catalog)}</div>` : '';
  const channel = note.channel ? ` · <a href="/channels/${attr(note.channel.id)}">${renderRichText(note.channel.name, settings, catalog)}</a>` : '';
  return `<article class="note" aria-labelledby="note-${attr(note.id)}"><header class="note-author">${avatar}<div class="note-author-text"><div class="note-identity"><a class="display-name" href="/users/${attr(note.user.id)}">${renderRichText(note.user.name, settings, note.user.emojis, catalog)}</a><span class="account">${escapeHtml(account)}</span><span aria-hidden="true">·</span><a class="note-time" id="note-${attr(note.id)}" href="/notes/${attr(note.id)}"><time datetime="${attr(note.createdAt)}">${escapeHtml(note.createdAt.replace('T', ' ').slice(0, 16))}</time></a></div><div class="note-visibility">${escapeHtml(note.visibility)}${note.localOnly ? ' · ローカルのみ' : ''}${channel}</div></div></header><div class="note-content">${reply}${content}${files}${poll}${quote}${reactions}<footer><span class="note-counts">返信 ${note.repliesCount} · Renote ${note.renoteCount}</span>${actions}</footer></div></article>`;
}

export function composeForm({ session, values = {}, reply = null, channel = null, maxLength = 5000 }) {
  const visibility = values.visibility || 'home';
  const target = reply ? `<p class="target">返信先: ${renderRichText(reply.user.name, { emoji: 'image' }, reply.user.emojis)} (@${escapeHtml(reply.user.username)})</p>` : '';
  const userAvatar = session.user?.avatarUrl ? `<img class="avatar compose-avatar" src="${attr(session.user.avatarUrl)}" alt="" width="40" height="40" loading="lazy" decoding="async">` : '';
  return `${target}<form class="write-form compose-form" method="post" action="/action/note" data-writing-label="投稿中…"><input type="hidden" name="csrf" value="${attr(session.csrf)}"><input type="hidden" name="submissionId" value="${crypto.randomUUID()}">${reply ? `<input type="hidden" name="replyId" value="${attr(reply.id)}">` : ''}${values.renoteId ? `<input type="hidden" name="renoteId" value="${attr(values.renoteId)}">` : ''}${channel ? `<input type="hidden" name="channelId" value="${attr(channel.id)}"><p class="compose-target">投稿先: <strong>${escapeHtml(channel.name)}</strong></p>` : ''}<div class="compose-main">${userAvatar}<label class="compose-text" for="note-text"><span class="visually-hidden">本文</span><textarea id="note-text" name="text" maxlength="${maxLength}" placeholder="いまどうしてる？"${values.renoteId && !reply ? '' : ' required'}>${escapeHtml(values.text || '')}</textarea></label></div><details class="compose-options"><summary>公開範囲・CWなど</summary><div class="form-grid"><label for="note-visibility">公開範囲<select id="note-visibility" name="visibility">${['public', 'home', 'followers', 'specified'].map((v) => `<option value="${v}"${visibility === v ? ' selected' : ''}>${v}</option>`).join('')}</select></label><label for="note-recipients">宛先ユーザーID<input id="note-recipients" name="visibleUserIds" value="${attr(values.visibleUserIds || '')}" maxlength="1300" placeholder="specified時のみ"></label><label for="note-cw">CW<input id="note-cw" name="cw" value="${attr(values.cw || '')}" maxlength="100"></label><label class="check"><input type="checkbox" name="localOnly"${values.localOnly ? ' checked' : ''}> ローカルのみ</label></div></details><div class="compose-footer"><span class="form-status" aria-live="polite"></span><button class="primary" type="submit">${icon('compose')}投稿</button></div></form>`;
}

export function channelCard(channel, settings, catalog = new Map()) {
  const banner = settings.images && channel.bannerUrl && !channel.isSensitive ? `<img class="channel-banner" src="${attr(channel.bannerUrl)}" alt="" width="640" height="200" loading="lazy" decoding="async">` : '';
  return `<article class="channel-card"><h2><a href="/channels/${attr(channel.id)}">${renderRichText(channel.name, settings, catalog)}</a></h2>${banner}<p>${renderRichText(channel.description, settings, catalog)}</p><dl><dt>フォロワー</dt><dd>${channel.usersCount}</dd><dt>ノート</dt><dd>${channel.notesCount}</dd><dt>最終更新</dt><dd>${escapeHtml(channel.lastNotedAt || '不明')}</dd><dt>所有者ID</dt><dd>${escapeHtml(channel.userId || 'なし')}</dd></dl><p>フォロー: ${channel.isFollowing ? '中' : '未確認'} / お気に入り: ${channel.isFavorited ? '登録済み' : '未登録'}</p></article>`;
}

export function layout({ title, body, settings, session = null, status = 200, description = '' }) {
  const theme = settings?.theme ?? 'auto';
  const classes = [`theme-${theme}`, `space-${settings?.spacing ?? 'normal'}`, `font-${settings?.font ?? 16}`, settings?.motion ? 'reduce-motion' : ''].join(' ');
  return {
    status,
    html: `<!doctype html><html lang="ja" class="${classes}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="theme-color" content="#176b43"><meta name="color-scheme" content="light dark"><meta name="description" content="${attr(description || `${config.misskeyHost} 非公式軽量Webクライアント`)}"><title>${escapeHtml(title)} - ${escapeHtml(config.appName)}</title><link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png?v=${attr(config.version)}"><link rel="apple-touch-icon" sizes="180x180" href="/icons/apple-touch-icon-180.png?v=${attr(config.version)}"><link rel="stylesheet" href="/assets/app.css?v=${attr(config.version)}"><link rel="manifest" href="/manifest.webmanifest"></head><body><a class="skip" href="#main">本文へ移動</a><div class="app-shell"><aside class="sidebar"><a class="brand" href="/" aria-label="${escapeHtml(config.appName)} ホーム"><img class="brand-logo" src="/assets/takusuki-logo.png?v=${attr(config.version)}" width="32" height="32" alt="${escapeHtml(config.appName)}" decoding="async"><span class="brand-text" aria-hidden="true">${escapeHtml(config.appName)}</span></a>${navigation(session, 'side')}<a class="settings-link" href="/settings">${icon('settings')}<span>表示設定</span></a></aside><div class="content-column"><header class="mobile-header"><a class="brand" href="/"><img class="brand-logo" src="/assets/takusuki-logo.png?v=${attr(config.version)}" width="32" height="32" alt="${escapeHtml(config.appName)}" decoding="async"><span aria-hidden="true">${escapeHtml(config.appName)}</span></a><a href="/settings" aria-label="表示設定">${icon('settings')}</a></header><main id="main" tabindex="-1">${body}</main><footer class="site-footer"><a href="${attr(config.misskeyOrigin)}" rel="noopener">${escapeHtml(config.misskeyHost)}</a> · <a href="/about">このクライアントについて</a> · <a href="/privacy">プライバシー</a> · <a href="/licenses">ライセンス</a></footer></div></div>${navigation(session, 'bottom')}<script src="/assets/settings.js?v=${attr(config.version)}" defer></script></body></html>`,
  };
}

function navigation(session, location) {
  const profile = session?.user?.id ? `/users/${attr(session.user.id)}` : '/login';
  const home = session ? '/timeline/home' : '/';
  const item = (href, name, label, className = '') => `<a${className ? ` class="${className}"` : ''} href="${href}" aria-label="${label === '投稿' ? '投稿する' : label === 'チャンネル' ? 'チャンネル一覧' : label}">${icon(name)}<span>${label}</span></a>`;
  return `<nav class="${location}-nav" aria-label="${location === 'bottom' ? 'モバイル主要ナビ' : '主要ナビ'}">${item(home, 'home', 'ホーム')}${item('/timeline/local', 'local', 'ローカル')}${item('/timeline/social', 'social', 'ソーシャル')}${item('/compose', 'compose', '投稿', 'nav-compose')}${item('/channels', 'channel', 'チャンネル')}${item('/notifications', 'bell', '通知')}${item('/search', 'search', '検索')}${item(profile, 'user', 'プロフィール')}</nav>`;
}

export function errorPage(error, settings, session = null) {
  const status = Number(error?.status) || 500;
  const friendly = status === 429 ? 'アクセスが集中しています。しばらく待ってから再試行してください。' : status === 401 ? 'この機能にはログインが必要です。' : status === 403 ? 'この操作の権限がありません。' : status === 404 ? 'ページまたは情報が見つかりません。' : status >= 500 ? `${config.misskeyHost}またはこのサービスに一時的な問題があります。` : '入力内容を確認してください。';
  const login = status === 401 ? '<p><a class="primary" href="/login">ログインする</a></p>' : '';
  return layout({ title: `エラー ${status}`, status, settings, session, body: `<h1>エラー ${status}</h1><p>${friendly}</p>${login}${error?.retryAfter ? `<p>再試行まで: ${escapeHtml(error.retryAfter)}秒</p>` : ''}<p><a href="/">トップへ戻る</a></p>` });
}
