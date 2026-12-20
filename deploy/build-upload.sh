#!/bin/bash
# Builds the folder that can be copied to the server as merkur_beta.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DEST="/Applications/XAMPP/xamppfiles/htdocs/merkur_beta"
DUMP_BIN="/Applications/XAMPP/xamppfiles/bin/mysqldump"
PHP_BIN="/opt/homebrew/bin/php"
TOKEN="$("$PHP_BIN" -r 'echo bin2hex(random_bytes(16));')"
APP_KEY="$("$PHP_BIN" -r '
$env = file("'"$ROOT"'/.env", FILE_IGNORE_NEW_LINES);
foreach ($env as $line) {
    if (str_starts_with(trim($line), "APP_KEY=")) {
        echo substr(trim($line), 8);
        exit;
    }
}
fwrite(STDERR, "APP_KEY missing\n");
exit(1);
')"

cd "$ROOT/frontend"
rm -rf "$ROOT/public/assets"
npm run build

rm -rf "$DEST"
mkdir -p "$DEST"

rsync -a \
  --exclude '.git/' \
  --exclude 'node_modules/' \
  --exclude 'frontend/' \
  --exclude 'tests/' \
  --exclude 'deploy/' \
  --exclude '.env' \
  --exclude '.env.example' \
  --exclude 'public/merkur-check.php' \
  --exclude 'storage/logs/*.log' \
  --exclude 'storage/framework/cache/data/*' \
  --exclude 'storage/framework/sessions/*' \
  --exclude 'storage/framework/views/*' \
  --exclude 'storage/pail/' \
  --exclude '.phpunit.cache/' \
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

cp "$ROOT/deploy/index.php" "$DEST/index.php"
cp "$ROOT/deploy/.htaccess" "$DEST/.htaccess"
cp "$ROOT/deploy/install.php" "$DEST/public/install.php"
rm -f "$DEST/public/merkur-check.php" "$DEST/public/hot"

"$DUMP_BIN" \
  -h127.0.0.1 -P3306 -uroot \
  --single-transaction \
  --skip-lock-tables \
  --no-tablespaces \
  --default-character-set=utf8mb4 \
  --triggers \
  --hex-blob \
  --net-buffer-length=16384 \
  merkur_laravel > "$DEST/database/merkur_beta.sql"

"$PHP_BIN" -r '
$path = $argv[1];
$key = $argv[2];
$token = $argv[3];
$env = <<<ENV
APP_NAME=MERKURflow
APP_ENV=production
APP_KEY={$key}
APP_DEBUG=false
APP_URL=https://merkurflow.merkur-gaming.com/merkur_beta

APP_LOCALE=en
APP_FALLBACK_LOCALE=en
APP_FAKER_LOCALE=en_US

APP_MAINTENANCE_DRIVER=file

BCRYPT_ROUNDS=12

LOG_CHANNEL=stack
LOG_STACK=single
LOG_DEPRECATIONS_CHANNEL=null
LOG_LEVEL=error

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=merkur_beta
DB_USERNAME=root
DB_PASSWORD=

SESSION_DRIVER=file
SESSION_LIFETIME=120
SESSION_ENCRYPT=false
SESSION_PATH=/merkur_beta
SESSION_DOMAIN=null
SESSION_SECURE_COOKIE=true
SESSION_HTTP_ONLY=true
SESSION_SAME_SITE=lax

SANCTUM_TOKEN_EXPIRATION=480
MERKUR_CHECK_KEY=

BROADCAST_CONNECTION=log
FILESYSTEM_DISK=local
QUEUE_CONNECTION=sync

MERKUR_ASSETS_PATH=/srv/www/htdocs/webserver/merkurflow-assets
SCOUT_REMIND_TOKEN=
MARS_API_TOKEN=

CACHE_STORE=file

MAIL_MAILER=sendmail
MAIL_FROM_ADDRESS=noreply@merkur-gaming.com
MAIL_FROM_NAME="\${APP_NAME}"

INSTALL_TOKEN={$token}
ENV;
file_put_contents($path, $env . "\n");
' "$DEST/.env" "$APP_KEY" "$TOKEN"

chmod -R a+rwX "$DEST/storage" "$DEST/bootstrap/cache"
printf '%s\n' "$TOKEN" > "$ROOT/deploy/install-token.txt"
echo "READY $DEST"
echo "Install token saved in deploy/install-token.txt"
