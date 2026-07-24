#!/usr/bin/env bash
set -Eeuo pipefail
cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.."
command -v tar >/dev/null || { echo "ERROR: tar is required" >&2; exit 2; }
stamp="$(date -u +%Y%m%dT%H%M%SZ)"
destination="${BACKUP_DIR:-./backups}/$stamp"
mkdir -p -- "$destination"
tar --exclude='.git' --exclude='node_modules' --exclude='dist' --exclude='backups' --exclude='.env' -czf "$destination/source.tar.gz" .
[[ -f .env ]] && { umask 077; cp .env "$destination/env.secret"; }
sha256sum "$destination"/* > "$destination/SHA256SUMS"
echo "Backup created: $destination"
