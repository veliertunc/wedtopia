# syntax=docker/dockerfile:1
# Targets: web (Next.js), gateway (TanStack Start API), migrate (schema updates)
FROM node:22.21.0-alpine AS base
ENV PNPM_HOME=/pnpm PATH=/pnpm:$PATH CI=1 COREPACK_ENABLE_DOWNLOAD_PROMPT=0 \
    NEXT_TELEMETRY_DISABLED=1 TURBO_TELEMETRY_DISABLED=1
RUN npm install --global pnpm@10.19.0
WORKDIR /repo

# Installs from the lockfile and manifests only, so source edits reuse this layer.
FROM base AS deps
RUN apk add --no-cache libc6-compat
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml turbo.json ./
COPY apps/nextjs/package.json apps/nextjs/
COPY apps/tanstack-start/package.json apps/tanstack-start/
COPY apps/expo/package.json apps/expo/
COPY packages/api/package.json packages/api/
COPY packages/auth/package.json packages/auth/
COPY packages/db/package.json packages/db/
COPY packages/ui/package.json packages/ui/
COPY packages/validators/package.json packages/validators/
COPY tooling/eslint/package.json tooling/eslint/
COPY tooling/github/package.json tooling/github/
COPY tooling/prettier/package.json tooling/prettier/
COPY tooling/tailwind/package.json tooling/tailwind/
COPY tooling/typescript/package.json tooling/typescript/
# The mobile app is not containerized, so its dependencies are left out.
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --frozen-lockfile --ignore-scripts \
      --filter "@acme/nextjs..." --filter "@acme/tanstack-start..."

FROM deps AS source
COPY . .

FROM source AS build-web
RUN cd apps/nextjs && NEXT_OUTPUT=standalone NODE_ENV=production node_modules/.bin/next build

FROM source AS build-gateway
RUN cd apps/tanstack-start && NODE_ENV=production node_modules/.bin/vite build --config vite.weddings.config.ts

FROM base AS deps-migrate
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/db/package.json packages/db/
COPY tooling/ tooling/
RUN --mount=type=cache,id=pnpm,target=/pnpm/store \
    pnpm install --prod --frozen-lockfile --ignore-scripts --filter @acme/db

FROM node:22.21.0-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
USER node

FROM runtime AS migrate
COPY --from=deps-migrate --chown=node:node /repo/node_modules ./node_modules
COPY --from=deps-migrate --chown=node:node /repo/packages/db/node_modules ./packages/db/node_modules
COPY --chown=node:node packages/db/package.json packages/db/migrate.mjs ./packages/db/
COPY --chown=node:node packages/db/drizzle-weddings ./packages/db/drizzle-weddings
CMD ["node", "packages/db/migrate.mjs"]

FROM runtime AS gateway
ENV PORT=3001 HOST=0.0.0.0
COPY --from=build-gateway --chown=node:node /repo/apps/tanstack-start/.output ./
EXPOSE 3001
CMD ["node", "server/index.mjs"]

FROM runtime AS web
ENV PORT=3000 HOSTNAME=0.0.0.0 NEXT_TELEMETRY_DISABLED=1
COPY --from=build-web --chown=node:node /repo/apps/nextjs/.next/standalone ./
COPY --from=build-web --chown=node:node /repo/apps/nextjs/.next/static ./apps/nextjs/.next/static
COPY --from=build-web --chown=node:node /repo/apps/nextjs/public ./apps/nextjs/public
EXPOSE 3000
CMD ["node", "apps/nextjs/server.js"]
