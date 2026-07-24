import crypto from 'node:crypto';
import { config } from './config.mjs';

const sessions = new Map();
const key = crypto.createHash('sha256').update(`${config.sessionSecret}\0${config.cookieSecret}`).digest();

function seal(id) {
  return `${id}.${crypto.createHmac('sha256', key).update(id).digest('base64url')}`;
}

function unseal(value) {
  const [id, signature] = String(value ?? '').split('.');
  if (!id || !signature) return null;
  const expected = crypto.createHmac('sha256', key).update(id).digest();
  const actual = Buffer.from(signature, 'base64url');
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected) ? id : null;
}

function parseCookies(header = '') {
  return Object.fromEntries(header.split(';').map((v) => v.trim().split('=').map(decodeURIComponent)).filter((v) => v.length === 2));
}

export function getSession(request) {
  const id = unseal(parseCookies(request.headers.cookie)[config.cookieName]);
  const session = id ? sessions.get(id) : null;
  if (!session || session.expires < Date.now()) {
    if (id) sessions.delete(id);
    return null;
  }
  return session;
}

export function createSession(response, values = {}) {
  const id = crypto.randomUUID();
  const csrfSeed = crypto.randomBytes(32);
  const csrf = crypto.createHmac('sha256', config.csrfSecret).update(csrfSeed).digest('base64url');
  const session = { id, csrf, expires: Date.now() + config.sessionTtlSeconds * 1000, ...values };
  sessions.set(id, session);
  response.setHeader('set-cookie', `${config.cookieName}=${encodeURIComponent(seal(id))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${config.sessionTtlSeconds}${config.cookieDomain ? `; Domain=${config.cookieDomain}` : ''}${config.secureCookies ? '; Secure' : ''}`);
  return session;
}

export function destroySession(request, response) {
  const id = unseal(parseCookies(request.headers.cookie)[config.cookieName]);
  if (id) sessions.delete(id);
  response.setHeader('set-cookie', `${config.cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${config.cookieDomain ? `; Domain=${config.cookieDomain}` : ''}${config.secureCookies ? '; Secure' : ''}`);
}

export function checkCsrf(session, value) {
  if (!session || typeof value !== 'string') return false;
  const expected = Buffer.from(session.csrf);
  const actual = Buffer.from(value);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

export function consumeSubmission(session, value) {
  if (!session || typeof value !== 'string' || !/^[0-9a-f-]{36}$/.test(value)) return false;
  session.submissions ??= new Map();
  const now = Date.now();
  for (const [id, time] of session.submissions) if (now - time > 10 * 60 * 1000) session.submissions.delete(id);
  if (session.submissions.has(value)) return false;
  session.submissions.set(value, now);
  if (session.submissions.size > 100) session.submissions.delete(session.submissions.keys().next().value);
  return true;
}

export function pruneSessions() {
  const now = Date.now();
  for (const [id, session] of sessions) if (session.expires < now) sessions.delete(id);
}
