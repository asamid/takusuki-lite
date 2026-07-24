import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { consumeSubmission } from '../src/session.mjs';

test('submission IDs are accepted exactly once per session', () => {
  const session = {};
  const id = crypto.randomUUID();
  assert.equal(consumeSubmission(session, id), true);
  assert.equal(consumeSubmission(session, id), false);
  assert.equal(consumeSubmission(session, crypto.randomUUID()), true);
  assert.equal(consumeSubmission(session, '../bad'), false);
});
