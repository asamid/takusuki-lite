import { randomBytes } from 'node:crypto';
import { copyFile, chmod, readFile, writeFile } from 'node:fs/promises';

const path = '.env';
const backup = `.env.backup-${new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, 'Z')}`;
const text = await readFile(path, 'utf8');
await copyFile(path, backup);
await chmod(backup, 0o600);

const secretKeys = new Set(['SESSION_SECRET', 'COOKIE_SECRET', 'CSRF_SECRET']);
const lines = text.split(/\r?\n/);
const seen = new Set();
for (let index = 0; index < lines.length; index += 1) {
  const match = lines[index].match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/);
  if (!match) continue;
  const [, key, value] = match;
  seen.add(key);
  if (secretKeys.has(key) && (value.length < 32 || value === 'CHANGE_ME' || value.startsWith('replace-') || value.startsWith('development-'))) {
    lines[index] = `${key}=${randomBytes(48).toString('base64url')}`;
  }
}
for (const key of secretKeys) if (!seen.has(key)) lines.push(`${key}=${randomBytes(48).toString('base64url')}`);
if (!seen.has('USER_AGENT')) lines.push('USER_AGENT=TakusukiLite/2026.7.0');
if (!seen.has('COOKIE_NAME')) lines.push('COOKIE_NAME=takusuki-lite');
if (!seen.has('COOKIE_SECURE')) lines.push(`COOKIE_SECURE=${text.includes('PUBLIC_BASE_URL=https://') ? 'true' : 'false'}`);
if (!seen.has('REQUEST_TIMEOUT')) lines.push('REQUEST_TIMEOUT=15000');
await writeFile(path, `${lines.filter((line, index) => line || index < lines.length - 1).join('\n')}\n`, { mode: 0o600 });
await chmod(path, 0o600);
console.info(`Environment secrets configured. Backup: ${backup}. Secret values were not printed.`);
