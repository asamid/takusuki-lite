#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi
for cmd in docker curl getent df free; do command -v "$cmd" >/dev/null || { echo "ERROR: $cmd is required" >&2; exit 2; }; done
echo "== Docker / Compose =="
docker version --format 'Docker {{.Server.Version}}'
docker compose version
docker compose ps
echo "== Health / DNS / HTTPS =="
./scripts/healthcheck.sh || true
public_host="$(node -e "console.log(new URL(process.env.PUBLIC_BASE_URL).hostname)")"
getent ahosts "$public_host" | head -n 3 || true
curl -fsSI --max-time 10 "${PUBLIC_BASE_URL}/" | head -n 12 || true
echo "== Misskey API =="
curl -fsS --max-time 10 -H 'Content-Type: application/json' -H "User-Agent: ${USER_AGENT:-TakusukiLite/2026.7.0}" -d '{}' "${MISSKEY_ORIGIN}/api/meta" | head -c 160
echo
curl -fsSI --max-time 10 "${MISSKEY_ORIGIN}/streaming" | head -n 5 || true
echo "== Resources =="
df -h .
free -h
command -v uptime >/dev/null && uptime
echo "== Relevant logs (secrets are not requested) =="
docker compose logs --since=30m --no-color 2>&1 | grep -Ei '429|401|403|5[0-9]{2}|CSP|error|failed' | tail -n 100 || true
