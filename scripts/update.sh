#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v docker >/dev/null || { echo "ERROR: Docker is required" >&2; exit 2; }
if [[ -f .env ]]; then
  set -a
  # shellcheck disable=SC1091
  source .env
  set +a
fi
./scripts/backup.sh
previous="$(docker image inspect --format '{{.Id}}' "takusuki-lite:${IMAGE_TAG:-2026.7.0}" 2>/dev/null || true)"
printf '%s\n' "$previous" > backups/previous-image-id
docker compose build --pull
docker compose up -d
./scripts/healthcheck.sh
echo "Update completed"
