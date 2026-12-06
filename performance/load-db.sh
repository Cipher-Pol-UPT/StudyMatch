#!/bin/bash
# a database of its own for the load tests, so the dev one is never touched. data.sql is already a full year
# (2,537 students, 20.7 enrolments each), so the backend fills it on its first start; see docs/performance.md
set -e
DB=${LOAD_DB:-studymatch_load_demo}
cd "$(dirname "$0")/../backend"
docker compose up -d db
until docker compose exec -T db pg_isready -U studymatch >/dev/null; do sleep 1; done
docker compose exec -T db dropdb -U studymatch --if-exists "$DB"
docker compose exec -T db createdb -U studymatch "$DB"
echo "created $DB, starting the backend on it (Ctrl+C to stop)"
DB_NAME="$DB" ./mvnw -q spring-boot:run
