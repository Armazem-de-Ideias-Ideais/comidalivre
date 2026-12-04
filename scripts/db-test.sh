#!/usr/bin/env bash
# Runs all migrations and pgTAP tests on a throwaway local PostgreSQL database.
# Needs PostgreSQL 15+ with PostGIS and pgTAP. Usage: PGURL=postgres://postgres:postgres@localhost:5432/postgres scripts/db-test.sh
set -euo pipefail
cd "$(dirname "$0")/.."
PGURL="${PGURL:-postgres://postgres:postgres@localhost:5432/postgres}"
DB="comidalivre_test_$$"
psql "$PGURL" -v ON_ERROR_STOP=1 -q -c "create database $DB"
trap 'psql "$PGURL" -q -c "drop database if exists $DB" >/dev/null' EXIT
TESTURL="${PGURL%/*}/$DB"
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f supabase/local/00_supabase_shim.sql
for f in supabase/migrations/*.sql; do
  echo "migrate: $f"
  psql "$TESTURL" -v ON_ERROR_STOP=1 -q -f "$f"
done
psql "$TESTURL" -v ON_ERROR_STOP=1 -q -c "create extension if not exists pgtap"
status=0
for t in supabase/tests/*.sql; do
  echo "test: $t"
  out=$(psql "$TESTURL" -v ON_ERROR_STOP=1 -X -q -t -A -f "$t" 2>&1) || status=1
  echo "$out" | grep -E "^(not ok|# )" || true
  echo "$out" | grep -cE "^ok" | sed 's/^/  passed: /'
  if echo "$out" | grep -qE "^not ok|ERROR"; then status=1; echo "$out" | grep -E "ERROR" || true; fi
done
exit $status
