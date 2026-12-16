#!/usr/bin/env bash
set -euo pipefail

# Zero-Cost Automated PostgreSQL Backup Script (Retains last 14 days)
BACKUP_DIR="/opt/clms-backups"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
OUT_FILE="${BACKUP_DIR}/clms_pg_${TIMESTAMP}.sql.gz"

mkdir -p "$BACKUP_DIR"

echo "Backing up PostgreSQL from clms-postgres..."
docker exec clms-postgres sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip > "$OUT_FILE"

echo "Pruning backups older than 14 days..."
find "$BACKUP_DIR" -name "clms_pg_*.sql.gz" -type f -mtime +14 -delete

echo "Backup completed: ${OUT_FILE}"
