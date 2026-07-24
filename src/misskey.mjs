import { config, mediaHostAllowed } from './config.mjs';

export class MisskeyError extends Error {
  constructor(message, status = 502, code = 'UPSTREAM_ERROR', retryAfter = null) {
    super(message);
    this.status = status;
    this.code = code;
    this.retryAfter = retryAfter;
  }
}

const publicCache = new Map();
const inFlight = new Map();

const allowedEndpoints = new Set([
  'meta', 'emojis', 'notes/local-timeline', 'notes/global-timeline',
  'notes/hybrid-timeline', 'notes/timeline', 'notes/mentions', 'notes/show',
  'notes/children', 'notes/search', 'users/show', 'users/notes', 'users/search',
  'i', 'i/favorites', 'i/notifications', 'notes/create', 'notes/delete',
  'notes/reactions/create', 'notes/reactions/delete', 'notes/favorites/create',
  'notes/favorites/delete', 'channels/followed', 'channels/show',
  'channels/timeline', 'miauth/gen-token',
]);

const privateEndpoints = new Set([
  'notes/hybrid-timeline', 'notes/timeline', 'notes/mentions', 'i',
  'i/favorites', 'i/notifications', 'notes/create', 'notes/delete',
  'notes/reactions/create', 'notes/reactions/delete', 'notes/favorites/create',
  'notes/favorites/delete', 'channels/followed', 'miauth/gen-token',
]);

function stable(value) {
  if (!value || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return `[${value.map(stable).join(',')}]`;
  return `{${Object.keys(value).sort().map((k) => `${JSON.stringify(k)}:${stable(value[k])}`).join(',')}}`;
}

async function readLimited(response) {
  const declared = Number(response.headers.get('content-length') ?? 0);
  if (declared > config.maxApiBytes) throw new MisskeyError('API response is too large', 502, 'RESPONSE_TOO_LARGE');
  const reader = response.body?.getReader();
  if (!reader) return null;
  const chunks = [];
  let size = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > config.maxApiBytes) {
      await reader.cancel();
      throw new MisskeyError('API response is too large', 502, 'RESPONSE_TOO_LARGE');
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  const text = new TextDecoder().decode(bytes);
  try { return text ? JSON.parse(text) : null; } catch { throw new MisskeyError('Invalid API response', 502, 'INVALID_RESPONSE'); }
}

export async function api(endpoint, params = {}, token = null, options = {}) {
  if (!allowedEndpoints.has(endpoint)) throw new MisskeyError('Endpoint is not allowed', 400, 'ENDPOINT_DENIED');
  const authenticated = Boolean(token) || privateEndpoints.has(endpoint);
  const body = { ...params };
  if (token) body.i = token;
  const cacheable = !authenticated && options.cache !== false && config.cacheSeconds > 0;
  const key = `${endpoint}:${stable(body)}`;
  const cached = publicCache.get(key);
  if (cacheable && cached?.expires > Date.now()) return cached.value;
  if (cacheable && inFlight.has(key)) return inFlight.get(key);

  const request = (async () => {
    let response;
    try {
      response = await fetch(`${config.misskeyOrigin}/api/${endpoint}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json', 'user-agent': config.userAgent },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(config.requestTimeoutMs),
      });
    } catch (error) {
      throw new MisskeyError(error?.name === 'TimeoutError' ? 'API timed out' : 'API unavailable', 503, 'UPSTREAM_UNAVAILABLE');
    }
    const data = await readLimited(response);
    if (!response.ok) {
      const upstreamCode = data?.error?.code ?? `HTTP_${response.status}`;
      const status = response.status === 429 ? 429 : response.status === 401 || response.status === 403 ? response.status : response.status === 404 ? 404 : 502;
      throw new MisskeyError(data?.error?.message ?? 'Misskey API error', status, upstreamCode, response.headers.get('retry-after'));
    }
    if (cacheable) publicCache.set(key, { value: data, expires: Date.now() + config.cacheSeconds * 1000 });
    return data;
  })();
  if (cacheable) inFlight.set(key, request);
  try { return await request; } finally { inFlight.delete(key); }
}

export const clearPublicCache = () => publicCache.clear();

let emojiCatalog = { value: new Map(), expires: 0 };
let emojiRequest = null;

export async function getEmojiCatalog() {
  if (emojiCatalog.expires > Date.now()) return emojiCatalog.value;
  if (emojiRequest) return emojiRequest;
  emojiRequest = (async () => {
    try {
      const result = await api('emojis', {}, null, { cache: true });
      const entries = Array.isArray(result?.emojis) ? result.emojis.slice(0, 5000) : [];
      const value = new Map(entries
        .filter((item) => typeof item?.name === 'string' && safeMediaUrl(item.url))
        .map((item) => [item.name, safeMediaUrl(item.url)]));
      emojiCatalog = { value, expires: Date.now() + 60 * 60 * 1000 };
      return value;
    } catch {
      return emojiCatalog.value;
    } finally {
      emojiRequest = null;
    }
  })();
  return emojiRequest;
}

export async function miauthCheck(sessionId) {
  if (!/^[0-9a-f-]{36}$/.test(sessionId)) throw new MisskeyError('Invalid MiAuth session', 400, 'INVALID_SESSION');
  let response;
  try {
    response = await fetch(`${config.misskeyOrigin}/api/miauth/${sessionId}/check`, {
      method: 'POST',
      headers: { accept: 'application/json', 'user-agent': config.userAgent },
      signal: AbortSignal.timeout(config.requestTimeoutMs),
    });
  } catch { throw new MisskeyError('MiAuth check failed', 503, 'UPSTREAM_UNAVAILABLE'); }
  const data = await readLimited(response);
  if (!response.ok || !data?.ok || typeof data.token !== 'string') throw new MisskeyError('MiAuth was not approved or was already used', 401, 'MIAUTH_NOT_APPROVED');
  return data;
}

export function validateId(value) {
  return typeof value === 'string' && /^[0-9a-zA-Z]{8,64}$/.test(value);
}

export function validateUsername(value) {
  return typeof value === 'string' && /^[a-zA-Z0-9_]{1,32}$/.test(value);
}

export function safeMediaUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && mediaHostAllowed(url.hostname) ? url.href : null;
  } catch { return null; }
}
