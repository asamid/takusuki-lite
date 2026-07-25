#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v docker >/dev/null || { echo "ERROR: Docker is required" >&2; exit 2; }
./scripts/backup.sh
container_id="$(docker compose ps -q web)"
previous=""
if [[ -n "$container_id" ]]; then
  previous="$(docker inspect --format '{{.Image}}' "$container_id" 2>/dev/null || true)"
fi
[[ "$previous" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "ERROR: could not resolve the running image" >&2; exit 3; }
printf '%s\n' "$previous" > backups/previous-image-id
docker compose build --pull
docker compose up -d
./scripts/healthcheck.sh
echo "Update completed"
