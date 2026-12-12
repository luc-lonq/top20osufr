#!/usr/bin/env bash
# Runs on the server, piped over SSH by the deploy job of ci.yml.
# Needs APP_DIR (the server's clone) and SHA (the tested commit).
set -euo pipefail

{
cd "$APP_DIR"
COMPOSE="docker compose -f docker-compose.prod.yml"

echo "== Back up the database"
if [ -n "$($COMPOSE ps -q db)" ]; then
  mkdir -p backups
  $COMPOSE exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' \
    > "backups/$(date +%F-%H%M%S).sql"
  # The 10 latest are enough.
  ls -1t backups/*.sql | tail -n +11 | xargs -r rm --
fi

echo "== Update the code to the tested commit"
git fetch origin main
git merge --ff-only "$SHA"

echo "== Rebuild and restart"
$COMPOSE up -d --build
docker image prune -f

echo "== Check the API answers"
for i in $(seq 30); do
  if $COMPOSE exec -T backend wget -qO- http://localhost:3000/api/votes/status; then
    exit 0
  fi
  sleep 2
done
$COMPOSE logs --tail 50 backend
exit 1
}
