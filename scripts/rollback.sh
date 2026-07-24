#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v docker >/dev/null || { echo "ERROR: Docker is required" >&2; exit 2; }
[[ -s backups/previous-image-id ]] || { echo "ERROR: no previous image record" >&2; exit 3; }
image_id="$(<backups/previous-image-id)"
[[ "$image_id" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "ERROR: invalid image ID" >&2; exit 3; }
docker image tag "$image_id" "takusuki-lite:${IMAGE_TAG:-latest}"
docker compose up -d --force-recreate
./scripts/healthcheck.sh
echo "Rollback completed"
