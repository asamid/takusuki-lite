import test from 'node:test';
import assert from 'node:assert/strict';

let mode = '429';
globalThis.fetch = async () => {
  if (mode === 'throw') throw new TypeError('network unavailable');
  if (mode === 'emoji-error') return Response.json({ error: { code: 'INTERNAL_ERROR', message: 'secret upstream detail' } }, { status: 500 });
  return Response.json({ error: { code: 'RATE_LIMIT_EXCEEDED', message: 'limited' } }, { status: 429, headers: { 'retry-after': '12' } });
};

const { api, getEmojiCatalog } = await import('../src/misskey.mjs');

test('preserves 429 and Retry-After without exposing a whole response', async () => {
  await assert.rejects(api('notes/search', { query: 'x' }, null, { cache: false }), (error) => {
    assert.equal(error.status, 429);
    assert.equal(error.code, 'RATE_LIMIT_EXCEEDED');
    assert.equal(error.retryAfter, '12');
    return true;
  });
});

test('normalizes network failures to a safe service error', async () => {
  mode = 'throw';
  await assert.rejects(api('notes/search', { query: 'y' }, null, { cache: false }), (error) => {
    assert.equal(error.status, 503);
    assert.equal(error.code, 'UPSTREAM_UNAVAILABLE');
    return true;
  });
});

test('emoji API failure returns an empty stale-safe catalog', async () => {
  mode = 'emoji-error';
  const catalog = await getEmojiCatalog();
  assert.equal(catalog instanceof Map, true);
  assert.equal(catalog.size, 0);
});
