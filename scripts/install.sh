#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v docker >/dev/null || { echo "ERROR: Docker is required" >&2; exit 2; }
docker compose version >/dev/null || { echo "ERROR: Docker Compose v2 is required" >&2; exit 2; }
if [[ ! -f .env ]]; then
  cp .env.example .env
  chmod 600 .env
  echo "Created .env from .env.example"
fi
node scripts/configure-production.mjs
docker compose config --quiet
docker compose build --pull
docker compose up -d
./scripts/healthcheck.sh
