import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { noteModel } from '../src/model.mjs';
import { channelCard, noteCard, renderRichText, settingsFrom, layout } from '../src/render.mjs';
import { channelModel } from '../src/model.mjs';

const fixtures = JSON.parse(await readFile(new URL('./fixtures/notes.json', import.meta.url)));
const normal = settingsFrom(new URL('https://lite.example/'));

test('note card escapes arbitrary HTML and safely linkifies', () => {
  const html = noteCard(noteModel(fixtures.cw), normal);
  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script&gt;/);
  assert.match(html, /<details><summary>CW:/);
});

test('renote, poll and image modes render accessibly', () => {
  assert.match(noteCard(noteModel(fixtures.renote), normal), /Renote by/);
  assert.match(noteCard(noteModel(fixtures.poll), normal), /aria-label="投票結果"/);
  assert.match(noteCard(noteModel(fixtures.image), normal), /loading="lazy"/);
  const noImages = settingsFrom(new URL('https://lite.example/?images=off'));
  assert.doesNotMatch(noteCard(noteModel(fixtures.image), noImages), /<img/);
});

test('layout has landmarks, skip link and no inline script', () => {
  const html = layout({ title: 'test', body: '<h1>Test</h1>', settings: normal }).html;
  assert.match(html, /class="skip"/);
  assert.match(html, /<main id="main"/);
  assert.match(html, /class="bottom-nav"/);
  assert.match(html, /class="sidebar"/);
  assert.match(html, /aria-label="モバイル主要ナビ"/);
  assert.match(html, /\/assets\/icons\.svg\?v=2026\.7\.2#home/);
  assert.match(html, /src="\/assets\/takusuki-logo\.png\?v=2026\.7\.2" width="32" height="32" alt="Takusuki Lite"/);
  assert.match(html, /rel="icon"[^>]+\/icons\/favicon-32\.png\?v=2026\.7\.2/);
  assert.match(html, /rel="apple-touch-icon"[^>]+\/icons\/apple-touch-icon-180\.png\?v=2026\.7\.2/);
  assert.match(html, /href="\/timeline\/social"[^>]*aria-label="ソーシャル"/);
  assert.match(html, /href="\/compose" aria-label="投稿する"/);
  assert.match(html, /href="\/channels" aria-label="チャンネル一覧"/);
  assert.doesNotMatch(html, /timeline\/global|>グローバル</);
  assert.doesNotMatch(html, /<script(?! src)/);
});

test('URL settings work without JavaScript', () => {
  const settings = settingsFrom(new URL('https://lite.example/?mode=ultra&limit=999&theme=dark'));
  assert.equal(settings.images, false);
  assert.equal(settings.avatars, false);
  assert.equal(settings.limit, 30);
  assert.equal(settings.theme, 'dark');
});

test('custom emoji renders in text, CW, display name and reactions', () => {
  const html = noteCard(noteModel(fixtures.emoji), normal);
  assert.equal((html.match(/class="custom-emoji"/g) || []).length >= 5, true);
  assert.match(html, /alt=":party:"/);
  assert.match(html, /自分が付けたリアクション/);
  assert.match(html, /<code>:party:<\/code>/);
  assert.match(html, /https:\/\/example\.com:443/);
  assert.doesNotMatch(html, /src="javascript:/);
});

test('unknown and data-saving emoji fall back to shortcode', () => {
  assert.equal(renderRichText(':missing:', normal, {}), ':missing:');
  const data = settingsFrom(new URL('https://lite.example/?mode=data'));
  assert.doesNotMatch(noteCard(noteModel(fixtures.emoji), data), /class="custom-emoji"/);
  assert.match(noteCard(noteModel(fixtures.emoji), data), /:party:/);
});

test('global catalog resolves emoji when Note and User dictionaries are missing', () => {
  const raw = structuredClone(fixtures.emoji);
  delete raw.emojis;
  raw.user.emojis = {};
  const catalog = new Map([['party', 'https://misskey.example.com/emoji/party.webp']]);
  const html = noteCard(noteModel(raw), normal, null, catalog);
  assert.match(html, /class="custom-emoji"/);
  assert.match(html, /Alice <img/);
});

test('channel card shares safe emoji rendering', async () => {
  const channels = JSON.parse(await readFile(new URL('./fixtures/channels.json', import.meta.url)));
  const catalog = new Map([['party', 'https://misskey.example.com/emoji/party.webp']]);
  const html = channelCard(channelModel(channels[0]), normal, catalog);
  assert.match(html, /class="custom-emoji"/);
  assert.match(html, /フォロー: 中/);
  assert.match(html, /お気に入り: 登録済み/);
});

test('local reaction @. suffix resolves through global catalog', () => {
  const raw = structuredClone(fixtures.normal);
  raw.reactions = { ':blobcat_huu@.:': 1 };
  raw.reactionEmojis = {};
  const catalog = new Map([['blobcat_huu', 'https://cdn.misskey.example.com/emoji/blobcat_huu.gif']]);
  const html = noteCard(noteModel(raw), normal, null, catalog);
  assert.match(html, /class="custom-emoji"/);
  assert.match(html, /alt=":blobcat_huu@\.:"/);
  assert.doesNotMatch(html, /:blobcat_huu@\.: 1/);
});

test('safe MFM subset renders bold and font effects', () => {
  const html = renderRichText('**$[font.serif 普段はガッツリメカクレてるんですよ]**', normal);
  assert.equal(html, '<strong><span class="mfm-font-serif">普段はガッツリメカクレてるんですよ</span></strong>');
  assert.equal(renderRichText('$[font.monospace code]', normal), '<span class="mfm-font-monospace">code</span>');
  assert.match(renderRichText('**<script>alert(1)</script>**', normal), /<strong>&lt;script&gt;/);
  assert.doesNotMatch(renderRichText('**<script>alert(1)</script>**', normal), /<script>/);
  assert.equal(renderRichText('$[spin.speed=1s text]', normal), '<span class="mfm-effect-static">text</span>');
});

test('MFM x2, x3 and x4 render bounded zoom classes', () => {
  assert.equal(renderRichText('$[x2 test]', normal), '<span class="mfm-x2">test</span>');
  assert.equal(renderRichText('$[x3 large]', normal), '<span class="mfm-x3">large</span>');
  assert.equal(renderRichText('$[x4 largest]', normal), '<span class="mfm-x4">largest</span>');
  assert.equal(renderRichText('$[x2 nested $[font.serif text]]', normal), '<span class="mfm-x2">nested <span class="mfm-font-serif">text</span></span>');
});

test('note and compose use compact semantic mobile UI', () => {
  const session = { csrf: 'safe', user: fixtures.normal.user };
  const html = noteCard(noteModel(fixtures.normal), normal, session);
  assert.match(html, /<article class="note"/);
  assert.match(html, /class="note-author"/);
  assert.match(html, /aria-label="ノート操作"/);
  assert.match(html, /\/assets\/icons\.svg\?v=2026\.7\.2#reply/);
});

test('expanded MFM subset renders safely without client JavaScript', () => {
  assert.equal(renderRichText('~~取消~~ <i>斜体</i>', normal), '<del>取消</del> <i>斜体</i>');
  assert.equal(renderRichText('$[font.emoji 😀]', normal), '<span class="mfm-font-emoji">😀</span>');
  assert.equal(renderRichText('$[flip.v 反転]', normal), '<span class="mfm-flip-v">反転</span>');
  assert.equal(renderRichText('$[fg.color=12abEF 色]', normal), '<span class="mfm-fg">色</span>');
  assert.equal(renderRichText('$[fg.color=red <script>]', normal), '<span class="mfm-fg">&lt;script&gt;</span>');
  assert.equal(renderRichText('$[scale.x=999.y=-999 text]', normal), '<span class="mfm-scale">text</span>');
  assert.equal(renderRichText('$[ruby 漢字 かんじ]', normal), '<ruby>漢字<rt>かんじ</rt></ruby>');
  assert.match(renderRichText('$[unixtime 0]', normal), /1970/);
  assert.equal(renderRichText('$[unknown.payload text]', normal), 'text');
  assert.equal(renderRichText('> 引用', normal), '<blockquote>引用</blockquote>');
  assert.equal(renderRichText('<center>中央</center>', normal), '<div class="mfm-center">中央</div>');
  assert.equal(renderRichText('`$[x4 code]`', normal), '<code>$[x4 code]</code>');
  assert.equal(renderRichText('[公式](https://misskey.example.com/)', normal), '<a href="https://misskey.example.com/" rel="noopener noreferrer nofollow">公式</a>');
  assert.equal(renderRichText('<plain>$[x4 解析しない]</plain>', normal), '$[x4 解析しない]');
  assert.equal(renderRichText('\\(x & y\\)', normal), '<code class="mfm-math-inline">x &amp; y</code>');
});
