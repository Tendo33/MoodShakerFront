FROM node:22-alpine AS builder
WORKDIR /app
RUN apk add --no-cache libc6-compat && corepack enable && corepack prepare pnpm@10.9.0 --activate

COPY package.json pnpm-lock.yaml ./
RUN --mount=type=cache,id=pnpm-moodshaker,target=/pnpm/store \
    pnpm install --frozen-lockfile --store-dir=/pnpm/store

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1 NODE_ENV=production
# The build never touches the database; pages that read it are rendered per request.
RUN --mount=type=cache,id=next-moodshaker,target=/app/.next/cache \
    pnpm build && node scripts/bundle-startup.mjs

FROM node:22-alpine AS runner
WORKDIR /app
RUN apk add --no-cache libc6-compat

ENV NODE_ENV=production \
    NEXT_TELEMETRY_DISABLED=1 \
    PORT=3000 \
    HOSTNAME="0.0.0.0"

COPY --from=builder --chown=node:node /app/public ./public
COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
# Migrations and seed run at start-up (see docker-entrypoint.sh).
COPY --from=builder --chown=node:node /app/drizzle ./drizzle
COPY --from=builder --chown=node:node /app/dist-scripts ./dist-scripts
COPY --from=builder --chown=node:node /app/scripts/docker-entrypoint.sh ./scripts/docker-entrypoint.sh
RUN chmod +x ./scripts/docker-entrypoint.sh \
    && mkdir -p ./.next/cache \
    && chown -R node:node ./.next/cache

USER node
EXPOSE 3000

# /api/health, not /: it returns 503 while the database is unreachable, so a
# container that lost its database stops taking traffic. The timeout must stay
# above the endpoint's own 12s check; retries and start-period absorb a
# serverless database waking up.
HEALTHCHECK --interval=30s --timeout=15s --start-period=40s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://127.0.0.1:3000/api/health || exit 1

CMD ["./scripts/docker-entrypoint.sh"]
