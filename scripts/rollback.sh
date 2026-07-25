#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v docker >/dev/null || { echo "ERROR: Docker is required" >&2; exit 2; }
[[ -s backups/previous-image-id ]] || { echo "ERROR: no previous image record" >&2; exit 3; }
image_id="$(<backups/previous-image-id)"
[[ "$image_id" =~ ^sha256:[0-9a-f]{64}$ ]] || { echo "ERROR: invalid image ID" >&2; exit 3; }
rollback_tag="$(docker compose config --images | head -n 1)"
[[ "$rollback_tag" =~ ^[a-zA-Z0-9._/-]+:[a-zA-Z0-9._-]+$ ]] || { echo "ERROR: invalid Compose image tag" >&2; exit 3; }
docker image tag "$image_id" "$rollback_tag"
docker compose up -d --force-recreate --no-build
./scripts/healthcheck.sh
echo "Rollback completed"
