import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { noteModel } from '../src/model.mjs';
import { safeMediaUrl, validateId, validateUsername } from '../src/misskey.mjs';

const fixtures = JSON.parse(await readFile(new URL('./fixtures/notes.json', import.meta.url)));

test('normal, reply, CW, poll and reaction models', () => {
  const normal = noteModel(fixtures.normal);
  assert.equal(normal.text, 'hello #trpg https://example.com');
  assert.equal(normal.reactions[0].count, 2);
  assert.equal(noteModel(fixtures.reply).replyId, 'a123456789');
  assert.equal(noteModel(fixtures.cw).cw, '内容注意');
  assert.equal(noteModel(fixtures.poll).poll.choices[0].votes, 3);
});

test('renote and quote preserve source recursively', () => {
  assert.equal(noteModel(fixtures.renote).renote.text, 'original');
  assert.equal(noteModel(fixtures.quote).text, 'comment');
});

test('files use only allowlisted HTTPS host', () => {
  assert.match(noteModel(fixtures.image).files[0].thumbnailUrl, /^https:/);
  assert.equal(noteModel(fixtures.remote).user.avatarUrl, null);
  assert.equal(safeMediaUrl('javascript:alert(1)'), null);
  assert.equal(safeMediaUrl('https://evil.example/a'), null);
});

test('ids and usernames are validated', () => {
  assert.equal(validateId('a123456789'), true);
  assert.equal(validateId('../secret'), false);
  assert.equal(validateUsername('alice_1'), true);
  assert.equal(validateUsername('a@evil'), false);
});
