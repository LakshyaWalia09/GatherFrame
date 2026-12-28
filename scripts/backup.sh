#!/usr/bin/env bash
set -euo pipefail

DB_NAME="${MONGO_DB:-gatherframe_app}"
CONTAINER="${MONGO_CONTAINER:-gatherframe-mongo-1}"
OUT_DIR="${BACKUP_DIR:-./backups}"
STAMP="$(date -u +%Y%m%d-%H%M%SZ)"
OUT_FILE="${OUT_DIR}/gatherframe-${STAMP}.archive.gz"

mkdir -p "$OUT_DIR"
echo "Backing up MongoDB database '${DB_NAME}' from '${CONTAINER}' -> ${OUT_FILE}"
docker exec "$CONTAINER" mongodump --db="$DB_NAME" --archive --gzip > "$OUT_FILE"
echo "Done: $(du -h "$OUT_FILE" | cut -f1)"
echo "IMPORTANT: Store your DATA_ENCRYPTION_KEY separately and securely. Encrypted photos cannot be restored without it."
