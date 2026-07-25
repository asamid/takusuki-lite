#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
dotenv_value() {
  local value
  value="$(sed -n "s/^${1}=//p" .env | tail -n 1 | tr -d '\r')"
  value="${value#\"}"
  value="${value%\"}"
  printf '%s' "$value"
}
[[ -f .env ]] || { echo "ERROR: .env is required" >&2; exit 2; }
public_base_url="$(dotenv_value PUBLIC_BASE_URL)"
misskey_origin="$(dotenv_value MISSKEY_ORIGIN)"
user_agent="$(dotenv_value USER_AGENT)"
for cmd in docker curl getent df free; do command -v "$cmd" >/dev/null || { echo "ERROR: $cmd is required" >&2; exit 2; }; done
echo "== Docker / Compose =="
docker version --format 'Docker {{.Server.Version}}'
docker compose version
docker compose ps
echo "== Health / DNS / HTTPS =="
./scripts/healthcheck.sh || true
public_host="$(node -e "console.log(new URL(process.argv[1]).hostname)" "$public_base_url")"
getent ahosts "$public_host" | head -n 3 || true
curl -fsSI --max-time 10 "${public_base_url}/" | head -n 12 || true
echo "== Misskey API =="
curl -fsS --max-time 10 -H 'Content-Type: application/json' -H "User-Agent: ${user_agent:-TakusukiLite/2026.7.2}" -d '{}' "${misskey_origin}/api/meta" | head -c 160
echo
node -e "
const url = new URL(process.argv[1]);
url.protocol = 'wss:';
url.pathname = '/streaming';
const socket = new WebSocket(url);
const timer = setTimeout(() => {
  console.error('ERROR: WebSocket timeout');
  process.exit(2);
}, 5000);
socket.addEventListener('open', () => {
  clearTimeout(timer);
  console.log('OK: WebSocket streaming');
  socket.close();
});
socket.addEventListener('error', () => {
  clearTimeout(timer);
  console.error('ERROR: WebSocket connection failed');
  process.exit(1);
});
" "$misskey_origin"
echo "== Resources =="
df -h .
free -h
command -v uptime >/dev/null && uptime
echo "== Relevant logs (secrets are not requested) =="
docker compose logs --since=30m --no-color 2>&1 | grep -Ei '429|401|403|5[0-9]{2}|CSP|error|failed' | tail -n 100 || true
