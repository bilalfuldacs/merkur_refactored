# Build merkur_beta (manual steps)

Copy one command at a time. Do these in order.

The built JS is **not** in the project root. After the frontend build it is:

- `public/index.html`
- `public/assets/index-….js`

Copy **only** `release/merkur_beta` to the server. Do not copy the whole `merkur_refactored` project.

---

## 1. Open Terminal

## 2. Make Node available

```bash
export PATH="/tmp/merkur-tools/node-v24.11.1-darwin-arm64/bin:/usr/local/bin:/opt/homebrew/bin:$PATH"
```

If that Node folder is gone, install Node 20+ from https://nodejs.org , open a **new** Terminal, then continue.

## 3. Check Node works

```bash
node -v
```

You should see a version number. If it says `command not found`, stop and install Node.

## 4. Go to the frontend folder

```bash
cd /Applications/XAMPP/xamppfiles/htdocs/merkur_refactored/frontend
```

## 5. Install frontend packages (only if `node_modules` is missing)

```bash
ls node_modules
```

If that folder is missing:

```bash
npm ci
```

## 6. Delete the old built JS/CSS

```bash
rm -rf ../public/assets
```

## 7. Delete Vite’s local “hot” file if it exists

```bash
rm -f ../public/hot
```

## 8. Build the frontend

```bash
npm run build
```

Wait until it finishes. You should see something like `✓ built in ...`.

## 9. Check the new JS filename

```bash
grep -oE '/merkur_beta/assets/index-[^"]+\.js' ../public/index.html
```

Write that name down. After you copy to prod, the live site must load **this** file, not an old `index-….js`.

The file itself is `public/assets/index-….js`.

## 10. Go to the project root

```bash
cd /Applications/XAMPP/xamppfiles/htdocs/merkur_refactored
```

## 11. Save the existing release `.env` so it is not overwritten

```bash
cp release/merkur_beta/.env /tmp/merkur_beta_env_backup
```

If that file does not exist yet, skip this step.

## 12. Copy the project into `release/merkur_beta`

This copies Laravel, `vendor`, and the new `public/` files. It does **not** copy `frontend`, `.git`, or `.env`.

```bash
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
  ./ release/merkur_beta/
```

## 13. Create storage folders

```bash
mkdir -p \
  release/merkur_beta/storage/app/private \
  release/merkur_beta/storage/app/public \
  release/merkur_beta/storage/framework/cache/data \
  release/merkur_beta/storage/framework/sessions \
  release/merkur_beta/storage/framework/views \
  release/merkur_beta/storage/logs \
  release/merkur_beta/bootstrap/cache
```

## 14. Add the database marker

```bash
touch release/merkur_beta/storage/app/db-imported
```

## 15. Put the production entry files into the package

```bash
cp deploy/index.php release/merkur_beta/index.php
cp deploy/.htaccess release/merkur_beta/.htaccess
```

## 16. Put the saved `.env` back

```bash
cp /tmp/merkur_beta_env_backup release/merkur_beta/.env
```

Skip this if you skipped step 11.

## 17. Remove files that must not go to prod

```bash
rm -f release/merkur_beta/public/merkur-check.php
rm -f release/merkur_beta/public/hot
rm -f release/merkur_beta/public/install.php
```

## 18. Copy the SQL upgrade file next to the package

```bash
cp database/sql/refactored_prod_alter.sql release/refactored_prod_alter.sql
```

Import this SQL on prod **only if you have not imported it yet**. Do not import a full database dump over prod.

## 19. Make the zip

```bash
rm -f release/merkur_beta.zip
cd release
zip -r merkur_beta.zip merkur_beta -x "*.DS_Store"
cd ..
```

Wait until the zip finishes.

## 20. Confirm the package has the new JS

```bash
grep -oE '/merkur_beta/assets/index-[^"]+\.js' release/merkur_beta/public/index.html
```

That name must match step 9.

You now have:

- folder: `release/merkur_beta`
- zip: `release/merkur_beta.zip`
- SQL: `release/refactored_prod_alter.sql`

---

## 21. Copy onto the server

Copy **only** `release/merkur_beta` to `/srv/www/htdocs/webserver/merkur_beta`.

Do **not** copy:

- the whole `merkur_refactored` project
- `merkurflow`
- `merkurflow-assets`
- `merkurflow-data`
- `frameworks`

If production already has a filled `.env`, **do not overwrite that file**. Copy the live `.env` back from backup if you replaced the folder.

Do not wipe production `storage/` if Field Trial files or uploads already exist there. Copy `storage/app` from the backup if needed.

If this is the first time and `.env` still says `CHANGE_ME`, fill `DB_USERNAME` and `DB_PASSWORD` only. Leave `APP_KEY` as it is.

## 22. Check the live site

Hard-refresh the browser (or open a private window).

The page must load the same `index-….js` name from step 9 / step 20.

Then try login.

---

## One-command alternative

If you do not want to run the steps above by hand:

```bash
bash /Applications/XAMPP/xamppfiles/htdocs/merkur_refactored/deploy/build-release.sh
```

Then still do step 21 and step 22 to put the package on the server.
