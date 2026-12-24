#!/bin/sh
# build.sh <dest>: copy the working tree and build it
set -e
ROOT=$(cd "$(dirname "$0")/.." && pwd)
mkdir -p "$1"
rsync -a --delete --exclude .git --exclude .claude --exclude bench --exclude node_modules --exclude .next --exclude '.env*' --exclude eval-output --exclude test-results "$ROOT/" "$1/"
cd "$1" && env -u DATABASE_URL pnpm install --frozen-lockfile --offline >/dev/null 2>&1
NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production env -u DATABASE_URL pnpm build 
cp -R public .next/standalone/ && cp -R .next/static .next/standalone/.next/
