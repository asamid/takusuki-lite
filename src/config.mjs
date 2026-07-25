import crypto from 'node:crypto';
import net from 'node:net';

const VERSION = '2026.7.1';

const int = (name, fallback, min, max) => {
  const value = Number.parseInt(process.env[name] ?? '', 10);
  return Number.isFinite(value) ? Math.min(max, Math.max(min, value)) : fallback;
};

const bool = (name, fallback = false) => {
  const value = process.env[name]?.trim().toLowerCase();
  if (value == null || value === '') return fallback;
  if (['1', 'true', 'yes', 'on'].includes(value)) return true;
  if (['0', 'false', 'no', 'off'].includes(value)) return false;
  throw new Error(`${name} must be true or false`);
};

const origin = (name, fallback) => {
  const url = new URL(process.env[name] ?? fallback);
  if (url.protocol !== 'https:' && !(name === 'PUBLIC_BASE_URL' && url.protocol === 'http:')) throw new Error(`${name} must use HTTPS`);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error(`${name} must be an origin without credentials, path, query, or fragment`);
  if (name === 'MISSKEY_ORIGIN' && net.isIP(url.hostname) && (url.hostname === '127.0.0.1' || url.hostname === '::1' || /^(10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[01])\.)/.test(url.hostname))) {
    throw new Error(`${name} must not target a private or link-local address`);
  }
  return url.origin;
};

const secret = (name) => {
  const value = process.env[name]?.trim();
  if (value && !['CHANGE_ME', 'replace-with-at-least-32-random-bytes'].includes(value) && value.length >= 32) return value;
  if (process.env.NODE_ENV === 'test') return `test-only-${name.toLowerCase()}-secret-32-bytes`;
  console.warn(`${name} is unset or a placeholder; using an ephemeral secret. Set a random 32+ character value before production use.`);
  return crypto.randomBytes(48).toString('base64url');
};

const misskeyOrigin = origin('MISSKEY_ORIGIN', 'https://misskey.example.com');
const misskeyHost = new URL(misskeyOrigin).hostname;
const configuredMediaHosts = (process.env.MEDIA_HOSTS ?? '')
  .split(',')
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);
const mediaHosts = Object.freeze([...new Set([misskeyHost, `.${misskeyHost}`, ...configuredMediaHosts])]);
for (const host of mediaHosts) {
  const candidate = host.startsWith('.') ? host.slice(1) : host;
  if (!candidate || net.isIP(candidate) || !/^[a-z0-9.-]+$/i.test(candidate)) throw new Error('MEDIA_HOSTS contains an invalid hostname');
}
const cookieName = process.env.COOKIE_NAME?.trim() || 'takusuki-lite';
if (!/^[!#$%&'*+\-.^_`|~0-9A-Za-z]+$/.test(cookieName)) throw new Error('COOKIE_NAME contains invalid characters');
const cookieDomain = process.env.COOKIE_DOMAIN?.trim().toLowerCase() || '';
if (cookieDomain && !/^\.?[a-z0-9.-]+$/i.test(cookieDomain)) throw new Error('COOKIE_DOMAIN is invalid');
const host = process.env.HOST?.trim() || '0.0.0.0';
if (host !== 'localhost' && net.isIP(host) === 0 && !/^[a-z0-9.-]+$/i.test(host)) throw new Error('HOST is invalid');

export const config = Object.freeze({
  version: VERSION,
  port: int('PORT', 3000, 1, 65535),
  host,
  appName: process.env.APP_NAME ?? 'Takusuki Lite',
  publicBaseUrl: origin('PUBLIC_BASE_URL', 'http://localhost:3000'),
  misskeyOrigin,
  misskeyHost,
  mediaHosts,
  sessionSecret: secret('SESSION_SECRET'),
  cookieSecret: secret('COOKIE_SECRET'),
  csrfSecret: secret('CSRF_SECRET'),
  cookieName,
  cookieDomain,
  secureCookies: bool('COOKIE_SECURE', (process.env.PUBLIC_BASE_URL ?? '').startsWith('https://')),
  trustProxy: bool('TRUST_PROXY', false),
  logLevel: ['debug', 'info', 'warn', 'error'].includes(process.env.LOG_LEVEL) ? process.env.LOG_LEVEL : 'info',
  userAgent: process.env.USER_AGENT?.trim() || `TakusukiLite/${VERSION}`,
  cacheSeconds: int('PUBLIC_CACHE_SECONDS', 20, 0, 300),
  requestTimeoutMs: int('REQUEST_TIMEOUT', 15_000, 1000, 60_000),
  maxApiBytes: int('MAX_API_BYTES', 2_097_152, 65_536, 5_242_880),
  defaultPageSize: int('DEFAULT_PAGE_SIZE', 15, 5, 30),
  sessionTtlSeconds: int('SESSION_TTL_SECONDS', 86_400, 300, 604_800),
});

export function mediaHostAllowed(hostname) {
  const normalized = String(hostname).toLowerCase();
  return config.mediaHosts.some((allowed) => allowed.startsWith('.')
    ? normalized === allowed.slice(1) || normalized.endsWith(allowed)
    : normalized === allowed);
}
