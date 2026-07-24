import test from 'node:test';
import assert from 'node:assert/strict';
import { buildNoteCreate } from '../src/post.mjs';

test('builds normal, CW, visibility and local-only notes', () => {
  assert.deepEqual(buildNoteCreate({ text: 'hello', cw: '注意', visibility: 'public', localOnly: 'on' }), {
    text: 'hello', cw: '注意', visibility: 'public', visibleUserIds: [], localOnly: true,
  });
  for (const visibility of ['public', 'home', 'followers']) {
    assert.equal(buildNoteCreate({ text: 'x', visibility }).visibility, visibility);
  }
});

test('builds specified, reply, renote, quote and channel notes', () => {
  const specified = buildNoteCreate({ text: 'direct', visibility: 'specified', visibleUserIds: 'u123456789, u223456789' });
  assert.deepEqual(specified.visibleUserIds, ['u123456789', 'u223456789']);
  assert.equal(buildNoteCreate({ text: 'reply', visibility: 'home', replyId: 'n123456789' }).replyId, 'n123456789');
  assert.deepEqual(buildNoteCreate({ text: '', visibility: 'public', renoteId: 'n123456789' }), {
    text: null, cw: null, visibility: 'public', visibleUserIds: [], localOnly: false, renoteId: 'n123456789',
  });
  const quote = buildNoteCreate({ text: 'quote', visibility: 'home', renoteId: 'n123456789' });
  assert.equal(quote.text, 'quote');
  assert.equal(buildNoteCreate({ text: 'channel', visibility: 'public', channelId: 'ch123456789' }).channelId, 'ch123456789');
});

test('rejects empty, too long, invalid visibility and identifiers', () => {
  for (const data of [
    { text: ' \n ', visibility: 'public' },
    { text: 'x'.repeat(5001), visibility: 'public' },
    { text: 'x', visibility: 'world' },
    { text: 'x', visibility: 'specified', visibleUserIds: '' },
    { text: 'x', visibility: 'specified', visibleUserIds: '../bad' },
    { text: 'x', visibility: 'public', channelId: '../bad' },
  ]) assert.throws(() => buildNoteCreate(data), { name: 'Error' });
});
