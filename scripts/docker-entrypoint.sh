#!/bin/sh
# Applies migrations (retrying while the database starts), seeds the classics,
# then starts Next. Migrations are versioned files in ./drizzle — never a schema push.
# Calls local node_modules binaries directly so container startup never touches the network.
set -e

attempt=0
until ./node_modules/.bin/tsx scripts/migrate.ts; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    echo "Database still unreachable after $attempt attempts." >&2
    exit 1
  fi
  echo "Waiting for the database ($attempt/30)..."
  sleep 2
done

./node_modules/.bin/tsx scripts/seed.ts
exec ./node_modules/.bin/next start
