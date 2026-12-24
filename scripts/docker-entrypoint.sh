#!/bin/sh
# Applies migrations (retrying while the database starts), seeds the classics,
# then starts the standalone Next server. Migrations are versioned files in ./drizzle.
set -e

attempt=0
until node ./dist-scripts/migrate.cjs; do
  attempt=$((attempt + 1))
  if [ "$attempt" -ge 30 ]; then
    echo "Database still unreachable after $attempt attempts." >&2
    exit 1
  fi
  echo "Waiting for the database ($attempt/30)..."
  sleep 2
done

node ./dist-scripts/seed.cjs
# Docker sets HOSTNAME to the container ID at runtime; bind 0.0.0.0 explicitly
# so both container port publishing and localhost healthcheck succeed.
# The young heap is kept to 4 MB: Node lets it grow to several times that and then
# hardly gives it back. After a visit to every page that is some 80 MB less.
HOSTNAME=0.0.0.0 exec node --max-semi-space-size=4 ./server.js
