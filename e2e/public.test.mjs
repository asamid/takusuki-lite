import test, { after, before } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { readFile } from 'node:fs/promises';

const fixtures = JSON.parse(await readFile(new URL('../tests/fixtures/notes.json', import.meta.url)));
const channels = JSON.parse(await readFile(new URL('../tests/fixtures/channels.json', import.meta.url)));
process.env.NODE_ENV = 'test';
process.env.PUBLIC_BASE_URL = 'http://127.0.0.1:3000';
process.env.MISSKEY_ORIGIN = 'https://takusuki.com';
process.env.MEDIA_HOSTS = '.takusuki.com';
let origin;
let server;
const nativeFetch = globalThis.fetch;
const createdBodies = [];

globalThis.fetch = async (url, options = {}) => {
  if (!String(url).startsWith('https://takusuki.com/api/')) return nativeFetch(url, options);
  const endpoint = String(url).split('/api/')[1];
  const body = options.body ? JSON.parse(options.body) : {};
  if (endpoint === 'meta') return Response.json({ name: 'TRPGがすきー！', uri: 'https://takusuki.com', version: '2026.6.0', description: 'fixture', maxNoteTextLength: 5000, policies: { ltlAvailable: true, gtlAvailable: true } });
  if (/^miauth\/[0-9a-f-]{36}\/check$/.test(endpoint)) return Response.json({ ok: true, token: 'server-only-test-token', user: fixtures.normal.user });
  if (endpoint === 'emojis') return Response.json({ emojis: [{ name: 'party', url: 'https://takusuki.com/emoji/party.webp', aliases: [], category: null }] });
  if (endpoint === 'channels/followed') return Response.json(channels);
  if (endpoint === 'channels/show') return Response.json(channels[0]);
  if (endpoint === 'channels/timeline') return Response.json([{ ...fixtures.emoji, channelId: channels[0].id, channel: { id: channels[0].id, name: channels[0].name } }]);
  if (endpoint === 'notes/create') {
    createdBodies.push(body);
    return Response.json({ createdNote: { ...fixtures.normal, id: `created${createdBodies.length}abc` } });
  }
  if (endpoint === 'notes/local-timeline' && body.untilId === 'serverfail1') return Response.json({ error: { code: 'INTERNAL_ERROR' } }, { status: 500 });
  if (endpoint === 'notes/local-timeline' || endpoint === 'notes/hybrid-timeline' || endpoint === 'notes/timeline') return Response.json([fixtures.normal, fixtures.cw]);
  if (endpoint === 'i/notifications') return Response.json([]);
  if (endpoint === 'notes/show') return body.noteId === 'missing123' ? Response.json({ error: { code: 'NO_SUCH_NOTE' } }, { status: 404 }) : Response.json(fixtures.normal);
  if (endpoint === 'notes/children') return Response.json([fixtures.reply]);
  if (endpoint === 'notes/search') {
    if (body.query === ':party:') {
      const note = structuredClone(fixtures.emoji);
      delete note.emojis;
      note.user.emojis = {};
      return Response.json([note]);
    }
    return Response.json([fixtures.normal]);
  }
  if (endpoint === 'users/search') return Response.json([fixtures.normal.user]);
  if (endpoint === 'users/show') return Response.json({ ...fixtures.normal.user, description: 'bio', notesCount: 1, followersCount: 2 });
  if (endpoint === 'users/notes') return Response.json([fixtures.normal]);
  return Response.json({ error: { code: 'AUTHENTICATION_FAILED' } }, { status: 401 });
};

before(async () => {
  ({ server } = await import('../src/server.mjs'));
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  origin = `http://127.0.0.1:${server.address().port}`;
});
after(async () => new Promise((resolve) => {
  server.close(resolve);
  server.closeAllConnections();
}));

async function authenticated() {
  const login = await nativeFetch(`${origin}/login`, { method: 'POST', redirect: 'manual' });
  const cookie = login.headers.get('set-cookie').split(';', 1)[0];
  const callback = await nativeFetch(`${origin}/auth/callback`, { headers: { cookie }, redirect: 'manual' });
  assert.equal(callback.status, 303);
  return cookie;
}

function hidden(html, name) {
  return html.match(new RegExp(`name="${name}" value="([^"]+)"`))?.[1];
}

test('top and local timeline are SSR and paginated', async () => {
  const top = await fetch(`${origin}/`);
  assert.equal(top.status, 200);
  assert.match(await top.text(), /TRPGがすきー！/);
  const timeline = await fetch(`${origin}/timeline/local`);
  const html = await timeline.text();
  assert.match(html, /hello/);
  assert.match(html, /次のページ/);
});

test('note, user, search and settings work without JavaScript', async () => {
  assert.match(await (await fetch(`${origin}/notes/a123456789`)).text(), /返信/);
  assert.match(await (await fetch(`${origin}/users/u123456789`)).text(), /公開ノート/);
  assert.match(await (await fetch(`${origin}/search?q=trpg`)).text(), /hello/);
  assert.match(await (await fetch(`${origin}/settings?images=off`)).text(), /表示設定/);
});

test('search route uses global emoji fallback for missing note dictionaries', async () => {
  const response = await fetch(`${origin}/search?q=%3Aparty%3A`);
  const html = await response.text();
  assert.equal(response.status, 200);
  assert.match(html, /class="custom-emoji"/);
  assert.match(html, /alt=":party:"/);
});

test('404 and API error have non-500 friendly status', async () => {
  const missing = await fetch(`${origin}/does-not-exist`);
  assert.equal(missing.status, 404);
  assert.match(await missing.text(), /見つかりません/);
  const auth = await fetch(`${origin}/timeline/home`);
  assert.equal(auth.status, 401);
});

test('global and hybrid timeline URLs migrate to authenticated social timeline', async () => {
  for (const path of ['/timeline/global', '/timeline/hybrid']) {
    const response = await fetch(`${origin}${path}`, { redirect: 'manual' });
    assert.equal(response.status, 302);
    assert.equal(response.headers.get('location'), '/timeline/social');
  }
  const anonymous = await fetch(`${origin}/timeline/social`);
  assert.equal(anonymous.status, 401);
  const cookie = await authenticated();
  const social = await nativeFetch(`${origin}/timeline/social`, { headers: { cookie } });
  assert.equal(social.status, 200);
  assert.match(await social.text(), /social タイムライン/);
});

test('upstream 500 renders a safe 502 page', async () => {
  const response = await fetch(`${origin}/timeline/local?untilId=serverfail1`);
  const html = await response.text();
  assert.equal(response.status, 502);
  assert.match(html, /一時的な問題/);
  assert.doesNotMatch(html, /INTERNAL_ERROR|stack|server-only-test-token/);
});

test('security headers and health check are present', async () => {
  const response = await fetch(`${origin}/healthz`);
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-security-policy'), /frame-ancestors 'none'/);
  assert.equal(response.headers.get('x-content-type-options'), 'nosniff');
});

test('PWA manifest and SVG assets are cacheable and standalone', async () => {
  const manifestResponse = await fetch(`${origin}/manifest.webmanifest`);
  const manifest = await manifestResponse.json();
  assert.equal(manifest.display, 'standalone');
  assert.deepEqual(manifest.icons.map((item) => [item.src, item.sizes, item.purpose]), [
    ['/icons/icon-192.png?v=2026.7.2', '192x192', 'any'],
    ['/icons/icon-512.png?v=2026.7.2', '512x512', 'any'],
    ['/icons/icon-maskable-512.png?v=2026.7.2', '512x512', 'maskable'],
  ]);
  const icons = await fetch(`${origin}/assets/icons.svg`);
  assert.equal(icons.status, 200);
  assert.match(icons.headers.get('content-type'), /image\/svg\+xml/);
  assert.match(icons.headers.get('cache-control'), /immutable/);
  for (const path of ['/icons/favicon-32.png', '/icons/apple-touch-icon-180.png', '/icons/icon-192.png', '/icons/icon-512.png', '/icons/icon-maskable-512.png']) {
    const response = await fetch(`${origin}${path}`);
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('content-type'), 'image/png');
    assert.match(response.headers.get('cache-control'), /immutable/);
  }
  const logo = await fetch(`${origin}/assets/takusuki-logo.png`);
  assert.equal(logo.status, 200);
  assert.equal(logo.headers.get('content-type'), 'image/png');
  assert.match(logo.headers.get('cache-control'), /immutable/);
});

test('authenticated compose posts through BFF with CSRF and duplicate protection', async () => {
  const cookie = await authenticated();
  const compose = await nativeFetch(`${origin}/compose`, { headers: { cookie } });
  const html = await compose.text();
  const params = new URLSearchParams({
    csrf: hidden(html, 'csrf'),
    submissionId: hidden(html, 'submissionId'),
    text: '投稿テスト',
    cw: 'CW',
    visibility: 'specified',
    visibleUserIds: 'u123456789',
    localOnly: 'on',
  });
  const posted = await nativeFetch(`${origin}/action/note`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: params, redirect: 'manual',
  });
  assert.equal(posted.status, 303);
  assert.match(posted.headers.get('location'), /^\/notes\/created/);
  assert.equal(createdBodies.at(-1).i, 'server-only-test-token');
  assert.equal(createdBodies.at(-1).localOnly, true);
  assert.deepEqual(createdBodies.at(-1).visibleUserIds, ['u123456789']);
  const duplicate = await nativeFetch(`${origin}/action/note`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: params, redirect: 'manual',
  });
  assert.equal(duplicate.status, 409);
});

test('followed channels, detail, emoji timeline and channel post work', async () => {
  const cookie = await authenticated();
  const list = await nativeFetch(`${origin}/channels`, { headers: { cookie } });
  const listHtml = await list.text();
  assert.match(listHtml, /フォロー中のチャンネル/);
  assert.match(listHtml, /custom-emoji/);
  const detail = await nativeFetch(`${origin}/channels/ch123456789`, { headers: { cookie } });
  const html = await detail.text();
  assert.match(html, /チャンネルタイムライン/);
  assert.match(html, /name="channelId" value="ch123456789"/);
  const params = new URLSearchParams({
    csrf: hidden(html, 'csrf'),
    submissionId: hidden(html, 'submissionId'),
    channelId: 'ch123456789',
    text: 'チャンネル投稿',
    visibility: 'public',
  });
  const posted = await nativeFetch(`${origin}/action/note`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: params, redirect: 'manual',
  });
  assert.equal(posted.status, 303);
  assert.equal(posted.headers.get('location'), '/channels/ch123456789?posted=1');
  assert.equal(createdBodies.at(-1).channelId, 'ch123456789');
});

test('write endpoints reject anonymous and CSRF failures', async () => {
  const anonymous = await nativeFetch(`${origin}/action/note`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ text: 'x' }), redirect: 'manual',
  });
  assert.equal(anonymous.status, 401);
  const cookie = await authenticated();
  const invalid = await nativeFetch(`${origin}/action/note`, {
    method: 'POST', headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ csrf: 'bad', submissionId: crypto.randomUUID(), text: 'x' }), redirect: 'manual',
  });
  assert.equal(invalid.status, 403);
});

test('authenticated home, notifications and logout flow work', async () => {
  const cookie = await authenticated();
  const home = await nativeFetch(`${origin}/timeline/home`, { headers: { cookie } });
  assert.equal(home.status, 200);
  const notifications = await nativeFetch(`${origin}/notifications`, { headers: { cookie } });
  assert.equal(notifications.status, 200);
  const compose = await nativeFetch(`${origin}/compose`, { headers: { cookie } });
  const csrf = hidden(await compose.text(), 'csrf');
  const logout = await nativeFetch(`${origin}/logout`, {
    method: 'POST',
    headers: { cookie, 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ csrf }),
    redirect: 'manual',
  });
  assert.equal(logout.status, 303);
  assert.match(logout.headers.get('set-cookie'), /Max-Age=0/);
});
