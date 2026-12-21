# syntax=docker/dockerfile:1.7
# Build from the repository root:
#   docker build -f apps/api/Dockerfile -t landsadda-api .

FROM node:22-alpine AS base
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

# ---------- Build stage: install, generate Prisma client, compile TypeScript ----------
FROM base AS build
WORKDIR /app

# Copy the whole workspace so the root postinstall can build packages/*.
COPY . .

RUN pnpm install --frozen-lockfile \
  && pnpm build:packages \
  && pnpm --filter @landsadda/api prisma:generate \
  && pnpm --filter @landsadda/api build

# ---------- Runtime stage ----------
FROM node:22-alpine AS runtime

# Prisma's query and migration engines need OpenSSL on Alpine.
RUN apk add --no-cache openssl

ENV NODE_ENV=production
WORKDIR /app

# Keep the workspace layout so pnpm symlinks in node_modules stay valid.
COPY --from=build /app/package.json ./package.json
COPY --from=build /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=build /app/node_modules ./node_modules

COPY --from=build /app/packages/shared-types/package.json ./packages/shared-types/package.json
COPY --from=build /app/packages/shared-types/dist ./packages/shared-types/dist
COPY --from=build /app/packages/validation/package.json ./packages/validation/package.json
COPY --from=build /app/packages/validation/dist ./packages/validation/dist

COPY --from=build /app/apps/api/package.json ./apps/api/package.json
COPY --from=build /app/apps/api/node_modules ./apps/api/node_modules
COPY --from=build /app/apps/api/dist ./apps/api/dist
COPY --from=build /app/apps/api/prisma ./apps/api/prisma

COPY apps/api/docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
RUN chmod +x /usr/local/bin/docker-entrypoint.sh

USER node
EXPOSE 4000

ENTRYPOINT ["/usr/local/bin/docker-entrypoint.sh"]
