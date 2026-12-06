#!/bin/bash
# the load tests' own database, so the dev one is never touched. data.sql is already a full year (2,537 students,
# 20.7 enrolments each), so the backend fills it on its first start; see docs/performance.md
# the name is fixed on purpose: this script can only ever create or drop studymatch_load_demo
# ./load-db.sh          creates it if it isn't there and starts the backend on it
# ./load-db.sh --reset  drops it first, so the run starts from data.sql again
set -e
DB=studymatch_load_demo
cd "$(dirname "$0")/../backend"
docker compose up -d db
until docker compose exec -T db pg_isready -U studymatch >/dev/null; do sleep 1; done
if [ "$1" = "--reset" ]; then
  docker compose exec -T db dropdb -U studymatch --if-exists "$DB"
fi
if ! docker compose exec -T db psql -U studymatch -d postgres -tAc "select 1 from pg_database where datname = '$DB'" | grep -q 1; then
  docker compose exec -T db createdb -U studymatch "$DB"
fi
echo "starting the backend on $DB (Ctrl+C to stop)"
DB_NAME="$DB" ./mvnw -q spring-boot:run
