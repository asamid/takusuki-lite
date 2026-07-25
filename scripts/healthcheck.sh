#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
port=3000
if [[ -f .env ]]; then
  configured_port="$(sed -n 's/^PORT=//p' .env | tail -n 1 | tr -d '\r')"
  [[ "$configured_port" =~ ^[0-9]{1,5}$ ]] && port="$configured_port"
fi
url="${HEALTHCHECK_URL:-http://127.0.0.1:${port}/healthz}"
command -v curl >/dev/null || { echo "ERROR: curl is required" >&2; exit 2; }
for attempt in {1..15}; do
  if curl --fail --silent --max-time 5 "$url" 2>/dev/null | grep -q '"status":"ok"'; then
    echo "OK: $url"
    exit 0
  fi
  (( attempt < 15 )) && sleep 1
done
echo "ERROR: health check failed after 15 attempts: $url" >&2
exit 1
