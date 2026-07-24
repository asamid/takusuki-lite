#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi
url="${HEALTHCHECK_URL:-http://127.0.0.1:${PORT:-3000}/healthz}"
command -v curl >/dev/null || { echo "ERROR: curl is required" >&2; exit 2; }
curl --fail --silent --show-error --max-time 5 "$url" | grep -q '"status":"ok"'
echo "OK: $url"
