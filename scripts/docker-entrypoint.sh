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
HOSTNAME=0.0.0.0 exec node ./server.js
