import http from 'node:http';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { config } from './config.mjs';
import { api, getEmojiCatalog, miauthCheck, MisskeyError, validateId } from './misskey.mjs';
import { createSession, getSession, destroySession, checkCsrf, consumeSubmission, pruneSessions } from './session.mjs';
import { channelModel, noteModel } from './model.mjs';
import { buildNoteCreate } from './post.mjs';
import { channelCard, composeForm, layout, noteCard, errorPage, renderRichText, settingsFrom, escapeHtml } from './render.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const assets = {
  '/assets/app.css': ['text/css; charset=utf-8', await readFile(`${root}/public/app.css`)],
  '/assets/settings.js': ['text/javascript; charset=utf-8', await readFile(`${root}/public/settings.js`)],
  '/assets/icons.svg': ['image/svg+xml', await readFile(`${root}/public/icons.svg`)],
  '/assets/takusuki-logo.png': ['image/png', await readFile(`${root}/public/assets/takusuki-logo.png`)],
  '/icons/favicon-32.png': ['image/png', await readFile(`${root}/public/icons/favicon-32.png`)],
  '/icons/apple-touch-icon-180.png': ['image/png', await readFile(`${root}/public/icons/apple-touch-icon-180.png`)],
  '/icons/icon-192.png': ['image/png', await readFile(`${root}/public/icons/icon-192.png`)],
  '/icons/icon-512.png': ['image/png', await readFile(`${root}/public/icons/icon-512.png`)],
  '/icons/icon-maskable-512.png': ['image/png', await readFile(`${root}/public/icons/icon-maskable-512.png`)],
  '/offline.html': ['text/html; charset=utf-8', await readFile(`${root}/public/offline.html`)],
};
const postWindow = new Map();

function headers(response, nonce) {
  const imageSources = [...new Set(config.mediaHosts.flatMap((host) => host.startsWith('.')
    ? [`https://${host.slice(1)}`, `https://*${host}`]
    : [`https://${host}`]))];
  response.setHeader('content-security-policy', `default-src 'self'; img-src 'self' ${imageSources.join(' ')}; style-src 'self'; script-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'self' ${config.misskeyOrigin}; frame-ancestors 'none'`);
  response.setHeader('referrer-policy', 'strict-origin-when-cross-origin');
  response.setHeader('permissions-policy', 'camera=(), microphone=(), geolocation=(), payment=(), usb=()');
  response.setHeader('x-content-type-options', 'nosniff');
  response.setHeader('x-frame-options', 'DENY');
  response.setHeader('cross-origin-opener-policy', 'same-origin');
  response.setHeader('x-request-id', nonce);
  if (config.secureCookies) response.setHeader('strict-transport-security', 'max-age=31536000; includeSubDomains');
}

function send(response, page) {
  response.statusCode = page.status ?? 200;
  response.setHeader('content-type', 'text/html; charset=utf-8');
  response.setHeader('cache-control', 'private, no-store');
  response.end(response.__headRequest ? undefined : page.html);
}

async function form(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 16_384) throw new MisskeyError('Form is too large', 413, 'FORM_TOO_LARGE');
    chunks.push(chunk);
  }
  return Object.fromEntries(new URLSearchParams(Buffer.concat(chunks).toString('utf8')));
}

function redirect(response, location, status = 303) {
  if (!location.startsWith('/')) location = '/';
  response.statusCode = status;
  response.setHeader('location', location);
  response.end();
}

function rateLimitWrite(request) {
  const forwarded = config.trustProxy ? request.headers['x-forwarded-for']?.split(',')[0]?.trim() : '';
  const key = forwarded || request.socket.remoteAddress || 'unknown';
  const now = Date.now();
  const recent = (postWindow.get(key) ?? []).filter((time) => now - time < 60_000);
  if (recent.length >= 20) throw new MisskeyError('Too many requests', 429, 'LOCAL_RATE_LIMIT', '60');
  recent.push(now);
  postWindow.set(key, recent);
}

async function timeline(type, url, settings, session) {
  const endpoints = { local: 'notes/local-timeline', social: 'notes/hybrid-timeline', home: 'notes/timeline' };
  const endpoint = endpoints[type];
  if (!endpoint) throw new MisskeyError('Not found', 404);
  if ((type === 'social' || type === 'home') && !session?.token) throw new MisskeyError('Login required', 401);
  const params = { limit: settings.limit, withRenotes: true };
  const untilId = url.searchParams.get('untilId');
  if (untilId && validateId(untilId)) params.untilId = untilId;
  const notes = await api(endpoint, params, session?.token);
  const models = notes.map(noteModel).filter(Boolean);
  const catalog = await getEmojiCatalog();
  const next = models.at(-1)?.id;
  return `<h1>${escapeHtml(type)} タイムライン</h1><p><a href="${escapeHtml(url.pathname + url.search)}">更新</a></p><section class="timeline" aria-label="ノート一覧">${models.length ? models.map((n) => noteCard(n, settings, session, catalog)).join('') : '<p>表示できるノートがありません。</p>'}</section>${next ? `<p><a class="next" href="${url.pathname}?untilId=${encodeURIComponent(next)}&amp;limit=${settings.limit}">次のページ</a></p>` : ''}`;
}

async function handle(request, response) {
  const nonce = crypto.randomUUID();
  headers(response, nonce);
  if (request.method === 'HEAD') {
    response.__headRequest = true;
    request.method = 'GET';
  }
  const url = new URL(request.url ?? '/', config.publicBaseUrl);
  const settings = settingsFrom(url);
  let session = getSession(request);

  if (request.method === 'GET' && assets[url.pathname]) {
    const [type, content] = assets[url.pathname];
    response.setHeader('content-type', type);
    response.setHeader('cache-control', 'public, max-age=31536000, immutable');
    response.end(response.__headRequest ? undefined : content);
    return;
  }
  if (request.method === 'GET' && url.pathname === '/manifest.webmanifest') {
    response.setHeader('content-type', 'application/manifest+json');
    response.setHeader('cache-control', 'public, max-age=3600');
    response.end(response.__headRequest ? undefined : JSON.stringify({
      name: config.appName,
      short_name: config.appName.slice(0, 12),
      id: '/',
      start_url: '/',
      scope: '/',
      display: 'standalone',
      background_color: '#ffffff',
      theme_color: '#176b43',
      icons: [
        { src: `/icons/icon-192.png?v=${config.version}`, sizes: '192x192', type: 'image/png', purpose: 'any' },
        { src: `/icons/icon-512.png?v=${config.version}`, sizes: '512x512', type: 'image/png', purpose: 'any' },
        { src: `/icons/icon-maskable-512.png?v=${config.version}`, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/healthz') {
    response.setHeader('content-type', 'application/json');
    response.setHeader('cache-control', 'no-store');
    response.end(response.__headRequest ? undefined : JSON.stringify({ status: 'ok' }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/') {
    const meta = await api('meta', {}, null, { cache: true });
    const links = [`<a href="/timeline/local">ローカルタイムライン</a>`];
    if (session) links.push('<a href="/timeline/home">ホームタイムライン</a>', '<a href="/timeline/social">ソーシャルタイムライン</a>');
    send(response, layout({ title: 'トップ', settings, session, description: meta.description, body: `<h1>${escapeHtml(config.appName)}</h1><p>Misskey「<a href="${escapeHtml(meta.uri)}">${escapeHtml(meta.name)}</a>」の非公式軽量クライアントです。</p><dl><dt>バージョン</dt><dd>${escapeHtml(meta.version)}</dd><dt>最大ノート長</dt><dd>${Number(meta.maxNoteTextLength)}文字</dd></dl><nav class="cards">${links.join(' ')}</nav>` }));
    return;
  }
  if (request.method === 'GET' && (url.pathname === '/timeline/global' || url.pathname === '/timeline/hybrid')) {
    redirect(response, '/timeline/social', 302);
    return;
  }
  const timelineMatch = url.pathname.match(/^\/timeline\/(local|social|home)$/);
  if (request.method === 'GET' && timelineMatch) {
    send(response, layout({ title: 'タイムライン', settings, session, body: await timeline(timelineMatch[1], url, settings, session) }));
    return;
  }
  const noteMatch = url.pathname.match(/^\/notes\/([0-9a-zA-Z]{8,64})$/);
  if (request.method === 'GET' && noteMatch) {
    const note = noteModel(await api('notes/show', { noteId: noteMatch[1] }, session?.token));
    const children = (await api('notes/children', { noteId: noteMatch[1], limit: settings.limit }, session?.token)).map(noteModel).filter(Boolean);
    const catalog = await getEmojiCatalog();
    const posted = url.searchParams.get('posted') === '1' ? '<p class="success" role="status">投稿しました。</p>' : '';
    send(response, layout({ title: 'ノート詳細', settings, session, body: `<h1>ノート詳細</h1>${posted}${noteCard(note, settings, session, catalog)}<h2>返信</h2>${children.map((n) => noteCard(n, settings, session, catalog)).join('') || '<p>返信はありません。</p>'}` }));
    return;
  }
  const userMatch = url.pathname.match(/^\/users\/([0-9a-zA-Z]{8,64})$/);
  if (request.method === 'GET' && userMatch) {
    const user = await api('users/show', { userId: userMatch[1] }, session?.token);
    const notes = (await api('users/notes', { userId: userMatch[1], limit: settings.limit, withRenotes: true }, session?.token)).map(noteModel).filter(Boolean);
    const catalog = await getEmojiCatalog();
    send(response, layout({ title: user.name || user.username, settings, session, body: `<h1>${renderRichText(user.name || user.username, settings, user.emojis, catalog)}</h1><p>@${escapeHtml(user.username)}${user.host ? `@${escapeHtml(user.host)}` : ''}</p><div>${renderRichText(user.description || '', settings, user.emojis, catalog)}</div><dl><dt>ノート</dt><dd>${Number(user.notesCount || 0)}</dd><dt>フォロワー</dt><dd>${Number(user.followersCount || 0)}</dd></dl><h2>公開ノート</h2>${notes.map((n) => noteCard(n, settings, session, catalog)).join('')}` }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/search') {
    const q = url.searchParams.get('q')?.slice(0, 100) ?? '';
    const type = url.searchParams.get('type') === 'users' ? 'users' : 'notes';
    let results = '';
    if (q) {
      if (type === 'users') {
        const users = await api('users/search', { query: q, limit: settings.limit, origin: 'combined' }, session?.token);
        const catalog = await getEmojiCatalog();
        results = `<ul>${users.map((u) => `<li><a href="/users/${escapeHtml(u.id)}">${renderRichText(u.name || u.username, settings, u.emojis, catalog)} (@${escapeHtml(u.username)}${u.host ? `@${escapeHtml(u.host)}` : ''})</a></li>`).join('')}</ul>`;
      } else {
        const notes = (await api('notes/search', { query: q, limit: settings.limit }, session?.token)).map(noteModel).filter(Boolean);
        const catalog = await getEmojiCatalog();
        results = notes.map((n) => noteCard(n, settings, session, catalog)).join('');
      }
    }
    send(response, layout({ title: '検索', settings, session, body: `<h1>検索</h1><form method="get"><label>種類 <select name="type"><option value="notes">ノート・ハッシュタグ</option><option value="users"${type === 'users' ? ' selected' : ''}>ユーザー</option></select></label><label>検索語 <input name="q" value="${escapeHtml(q)}" maxlength="100" required></label><button>検索</button></form>${results}` }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/settings') {
    send(response, layout({ title: '表示設定', settings, session, body: `<h1>表示設定</h1><form id="settings-form" method="get"><label>表示 <select name="mode"><option value="normal">通常</option><option value="data">省データ</option><option value="ultra">超軽量</option></select></label><label>画像 <select name="images"><option value="on">表示</option><option value="off">非表示</option></select></label><label>アバター <select name="avatars"><option value="on">表示</option><option value="off">非表示</option></select></label><label>カスタム絵文字 <select name="emoji"><option value="image">画像</option><option value="text">shortcode</option></select></label><label>メディア <select name="media"><option value="auto">自動読込</option><option value="click">クリックまで読まない</option></select></label><label>テーマ <select name="theme"><option value="auto">OS設定</option><option value="light">ライト</option><option value="dark">ダーク</option></select></label><label>文字サイズ <input name="font" type="number" min="14" max="24" value="${settings.font}"></label><label>余白 <select name="spacing"><option value="normal">通常</option><option value="compact">狭い</option><option value="wide">広い</option></select></label><label>1ページ件数 <input name="limit" type="number" min="5" max="30" value="${settings.limit}"></label><button>適用</button></form><p>設定はURLに反映され、JavaScript有効時のみブラウザにも保存されます。自動更新やアニメーションは標準で無効です。</p>` }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/login') {
    if (session?.token) return redirect(response, '/');
    send(response, layout({ title: 'ログイン', settings, session, body: `<h1>ログイン</h1><p>${escapeHtml(config.misskeyHost)}のMiAuthで認証します。トークンはこのサーバー内のセッションだけに保存され、ブラウザへ渡しません。</p><form method="post" action="/login"><button>${escapeHtml(config.misskeyHost)}で認証</button></form>` }));
    return;
  }
  if (request.method === 'POST' && url.pathname === '/login') {
    rateLimitWrite(request);
    session = createSession(response, { miauth: crypto.randomUUID() });
    const permissions = ['read:account', 'write:notes', 'read:notifications', 'read:favorites', 'write:favorites', 'write:reactions', 'read:channels'];
    const callback = `${config.publicBaseUrl}/auth/callback`;
    const auth = `${config.misskeyOrigin}/miauth/${session.miauth}?name=${encodeURIComponent(config.appName)}&callback=${encodeURIComponent(callback)}&permission=${encodeURIComponent(permissions.join(','))}`;
    response.statusCode = 303;
    response.setHeader('location', auth);
    response.end();
    return;
  }
  if (request.method === 'GET' && url.pathname === '/auth/callback') {
    if (!session?.miauth) throw new MisskeyError('MiAuth session not found', 400);
    const result = await miauthCheck(session.miauth);
    session.token = result.token;
    session.user = result.user;
    delete session.miauth;
    redirect(response, '/');
    return;
  }
  if (request.method === 'POST' && url.pathname === '/logout') {
    const data = await form(request);
    if (!checkCsrf(session, data.csrf)) throw new MisskeyError('CSRF validation failed', 403);
    destroySession(request, response);
    redirect(response, '/');
    return;
  }
  if (request.method === 'GET' && url.pathname === '/compose') {
    if (!session?.token) throw new MisskeyError('Login required', 401);
    const meta = await api('meta', {}, null, { cache: true });
    const replyId = url.searchParams.get('replyId');
    const renoteId = url.searchParams.get('renoteId');
    if (replyId && !validateId(replyId)) throw new MisskeyError('返信先ノートIDが不正です。', 400);
    if (renoteId && !validateId(renoteId)) throw new MisskeyError('Renote先ノートIDが不正です。', 400);
    const reply = replyId ? noteModel(await api('notes/show', { noteId: replyId }, session.token)) : null;
    send(response, layout({ title: '投稿', settings, session, body: `<h1>${reply ? '返信' : renoteId ? '引用Renote' : 'ノート作成'}</h1>${composeForm({ session, values: { renoteId }, reply, channel: reply?.channel, maxLength: Number(meta.maxNoteTextLength) || 5000 })}` }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/channels') {
    if (!session?.token) throw new MisskeyError('Login required', 401);
    const params = { limit: settings.limit };
    const untilId = url.searchParams.get('untilId');
    if (untilId) {
      if (!validateId(untilId)) throw new MisskeyError('ページIDが不正です。', 400);
      params.untilId = untilId;
    }
    const channels = (await api('channels/followed', params, session.token)).map(channelModel).filter(Boolean);
    const catalog = await getEmojiCatalog();
    const next = channels.at(-1)?.id;
    send(response, layout({ title: 'フォロー中のチャンネル', settings, session, body: `<h1>フォロー中のチャンネル</h1><section aria-label="チャンネル一覧">${channels.map((channel) => channelCard(channel, settings, catalog)).join('') || '<p>フォロー中のチャンネルはありません。</p>'}</section>${next ? `<p><a class="next" href="/channels?untilId=${encodeURIComponent(next)}&amp;limit=${settings.limit}">さらに読み込む</a></p>` : ''}` }));
    return;
  }
  const channelMatch = url.pathname.match(/^\/channels\/([0-9a-zA-Z]{8,64})$/);
  if (request.method === 'GET' && channelMatch) {
    if (!session?.token) throw new MisskeyError('Login required', 401);
    const channel = channelModel(await api('channels/show', { channelId: channelMatch[1] }, session.token));
    const params = { channelId: channel.id, limit: settings.limit, allowPartial: true };
    const untilId = url.searchParams.get('untilId');
    if (untilId) {
      if (!validateId(untilId)) throw new MisskeyError('ページIDが不正です。', 400);
      params.untilId = untilId;
    }
    const notes = (await api('channels/timeline', params, session.token)).map(noteModel).filter(Boolean);
    const catalog = await getEmojiCatalog();
    const next = notes.at(-1)?.id;
    const posted = url.searchParams.get('posted') === '1' ? '<p class="success" role="status">投稿しました。</p>' : '';
    send(response, layout({ title: channel.name, settings, session, body: `<h1>${renderRichText(channel.name, settings, catalog)}</h1>${posted}${channelCard(channel, settings, catalog)}<h2>チャンネルへ投稿</h2>${composeForm({ session, channel })}<h2>チャンネルタイムライン</h2><section class="timeline" aria-label="チャンネルノート">${notes.map((note) => noteCard(note, settings, session, catalog)).join('') || '<p>ノートはありません。</p>'}</section>${next ? `<p><a class="next" href="/channels/${encodeURIComponent(channel.id)}?untilId=${encodeURIComponent(next)}&amp;limit=${settings.limit}">次のページ</a></p>` : ''}` }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/notifications') {
    if (!session?.token) throw new MisskeyError('Login required', 401);
    const items = await api('i/notifications', { limit: settings.limit, markAsRead: false }, session.token);
    const catalog = await getEmojiCatalog();
    send(response, layout({ title: '通知', settings, session, body: `<h1>通知</h1><ul>${items.map((item) => `<li>${escapeHtml(item.type)} ${item.user ? `— ${renderRichText(item.user.name || item.user.username, settings, item.user.emojis, catalog)}` : ''}${item.reaction ? ` ${renderRichText(item.reaction, settings, item.note?.reactionEmojis, item.note?.emojis, catalog)}` : ''}${item.note ? ` <a href="/notes/${escapeHtml(item.note.id)}">ノートを表示</a>` : ''}</li>`).join('') || '<li>通知はありません。</li>'}</ul>` }));
    return;
  }
  if (request.method === 'GET' && url.pathname === '/favorites') {
    if (!session?.token) throw new MisskeyError('Login required', 401);
    const items = await api('i/favorites', { limit: settings.limit }, session.token);
    const catalog = await getEmojiCatalog();
    send(response, layout({ title: 'お気に入り', settings, session, body: `<h1>お気に入り</h1>${items.map((item) => noteCard(noteModel(item.note), settings, session, catalog)).join('') || '<p>お気に入りはありません。</p>'}` }));
    return;
  }
  if (request.method === 'POST' && url.pathname.startsWith('/action/')) {
    rateLimitWrite(request);
    const data = await form(request);
    if (!session?.token) throw new MisskeyError('Login required', 401);
    if (!checkCsrf(session, data.csrf)) throw new MisskeyError('CSRF validation failed', 403);
    if (!consumeSubmission(session, data.submissionId)) throw new MisskeyError('この操作は送信済みです。', 409, 'DUPLICATE_SUBMISSION');
    if (url.pathname === '/action/reaction' && validateId(data.noteId) && data.reaction?.length <= 64) await api('notes/reactions/create', { noteId: data.noteId, reaction: data.reaction }, session.token);
    else if (url.pathname === '/action/reaction-delete' && validateId(data.noteId)) await api('notes/reactions/delete', { noteId: data.noteId }, session.token);
    else if (url.pathname === '/action/favorite' && validateId(data.noteId)) await api('notes/favorites/create', { noteId: data.noteId }, session.token);
    else if (url.pathname === '/action/unfavorite' && validateId(data.noteId)) await api('notes/favorites/delete', { noteId: data.noteId }, session.token);
    else if (url.pathname === '/action/delete' && validateId(data.noteId)) await api('notes/delete', { noteId: data.noteId }, session.token);
    else if (url.pathname === '/action/note') {
      const result = await api('notes/create', buildNoteCreate(data), session.token);
      const createdId = result?.createdNote?.id;
      if (validateId(data.channelId)) return redirect(response, `/channels/${data.channelId}?posted=1`);
      if (validateId(createdId)) return redirect(response, `/notes/${createdId}?posted=1`);
      return redirect(response, '/timeline/home?posted=1');
    }
    else throw new MisskeyError('Invalid action input', 400);
    redirect(response, validateId(data.noteId) ? `/notes/${data.noteId}` : '/');
    return;
  }
  if (request.method === 'GET' && ['/about', '/privacy', '/licenses'].includes(url.pathname)) {
    const content = url.pathname === '/privacy' ? '<h1>プライバシー</h1><p>認証トークンはサーバーメモリ内のセッションに保存し、ブラウザやアクセスログには出力しません。セッションは再起動時に消去されます。</p>' : url.pathname === '/licenses' ? '<h1>ライセンス</h1><p>本クライアントはMIT Licenseです。MisskeyはAGPL-3.0-onlyであり、本ソフトウェアはそのコードを複製しない独立APIクライアントです。</p>' : `<h1>このクライアントについて</h1><p>${escapeHtml(config.misskeyHost)}公式ではない、独立した軽量Webクライアントです。</p>`;
    send(response, layout({ title: '情報', settings, session, body: content }));
    return;
  }
  throw new MisskeyError('Not found', 404);
}

export const server = http.createServer((request, response) => {
  handle(request, response).catch((error) => {
    if (!(error instanceof MisskeyError)) console.error('request failed', { requestId: response.getHeader('x-request-id'), message: error?.message });
    const url = new URL(request.url ?? '/', config.publicBaseUrl);
    send(response, errorPage(error, settingsFrom(url), getSession(request)));
  });
});

server.requestTimeout = config.requestTimeoutMs;
server.headersTimeout = Math.min(10_000, config.requestTimeoutMs);
server.keepAliveTimeout = 5_000;
const timer = setInterval(pruneSessions, 60_000);
timer.unref();

if (process.env.NODE_ENV !== 'test') {
  server.listen(config.port, config.host, () => {
    if (config.logLevel === 'debug' || config.logLevel === 'info') console.info(`${config.appName} v${config.version} listening on ${config.host}:${config.port}`);
  });
  for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(() => process.exit(0)));
}
