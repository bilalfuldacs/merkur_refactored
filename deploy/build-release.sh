#!/bin/bash
# Build the folder you copy to the server as merkur_beta.
# Usage (from anywhere):
#   bash /Applications/XAMPP/xamppfiles/htdocs/merkur_refactored/deploy/build-release.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="$ROOT/release/merkur_beta"
ZIP="$ROOT/release/merkur_beta.zip"
SQL_SRC="$ROOT/database/sql/refactored_prod_alter.sql"
SQL_DEST="$ROOT/release/refactored_prod_alter.sql"

export PATH="/tmp/merkur-tools/node-v24.11.1-darwin-arm64/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is missing. Install Node 20+ (or use the same Node you used for local frontend work), then run this script again."
  exit 1
fi

if [ ! -d "$ROOT/frontend/node_modules" ]; then
  echo "Installing frontend packages..."
  (cd "$ROOT/frontend" && npm ci)
fi

echo "Building frontend..."
rm -rf "$ROOT/public/assets"
rm -f "$ROOT/public/hot"
(cd "$ROOT/frontend" && npm run build)

mkdir -p "$DEST"
ENV_BACKUP=""
if [ -f "$DEST/.env" ]; then
  ENV_BACKUP="$(mktemp)"
  cp "$DEST/.env" "$ENV_BACKUP"
  echo "Keeping existing release/.env"
fi

echo "Assembling $DEST ..."
rsync -a --delete \
  --exclude '.git/' \
  --exclude '.cursor/' \
  --exclude 'node_modules/' \
  --exclude 'frontend/' \
  --exclude 'tests/' \
  --exclude 'deploy/' \
  --exclude 'release/' \
  --exclude '.env' \
  --exclude '.env.example' \
  --exclude 'public/merkur-check.php' \
  --exclude 'public/hot' \
  --exclude 'storage/logs/*.log' \
  --exclude 'storage/framework/cache/data/' \
  --exclude 'storage/framework/sessions/' \
  --exclude 'storage/framework/views/' \
  --exclude 'storage/pail/' \
  --exclude '.phpunit.cache/' \
  --exclude '.phpunit.result.cache' \
  --exclude '.DS_Store' \
  --exclude 'merkur_laravel' \
  --exclude '.tmp-home/' \
  "$ROOT/" "$DEST/"

mkdir -p \
  "$DEST/storage/app/private" \
  "$DEST/storage/app/public" \
  "$DEST/storage/framework/cache/data" \
  "$DEST/storage/framework/sessions" \
  "$DEST/storage/framework/views" \
  "$DEST/storage/logs" \
  "$DEST/bootstrap/cache"

touch "$DEST/storage/app/db-imported"
cp "$ROOT/deploy/index.php" "$DEST/index.php"
cp "$ROOT/deploy/.htaccess" "$DEST/.htaccess"
rm -f "$DEST/public/merkur-check.php" "$DEST/public/hot" "$DEST/public/install.php"

if [ -n "$ENV_BACKUP" ]; then
  mv "$ENV_BACKUP" "$DEST/.env"
elif [ ! -f "$DEST/.env" ]; then
  echo "No release .env found. Copy one from a previous package or fill DB credentials after copy."
fi

cp "$SQL_SRC" "$SQL_DEST"

echo "Creating zip..."
rm -f "$ZIP"
(
  cd "$ROOT/release"
  zip -r -q merkur_beta.zip merkur_beta -x "*.DS_Store"
)

BUNDLE="$(grep -oE '/merkur_beta/assets/index-[^"]+\.js' "$DEST/public/index.html" | head -1 || true)"
echo "READY $DEST"
echo "ZIP   $ZIP"
echo "SQL   $SQL_DEST"
echo "JS    ${BUNDLE:-unknown}"
echo
echo "Copy only release/merkur_beta onto the server as /srv/www/htdocs/webserver/merkur_beta"
echo "Do not overwrite an already-filled production .env"
