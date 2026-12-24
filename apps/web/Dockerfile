# syntax=docker/dockerfile:1.7
# Build from the repository root:
#   docker build -f apps/web/Dockerfile -t landsadda-web .

FROM node:22-alpine AS build
ENV PNPM_HOME="/pnpm"
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable
WORKDIR /app

COPY . .

RUN pnpm install --frozen-lockfile \
  && pnpm build:packages \
  && pnpm --filter @landsadda/web build

FROM node:22-alpine AS runtime
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=80
WORKDIR /app/apps/web

# The SSR bundle keeps React and the other web dependencies external, so the
# runtime image includes the installed node_modules and workspace packages.
COPY --from=build /app/node_modules /app/node_modules
COPY --from=build /app/packages /app/packages
COPY --from=build /app/apps/web/node_modules /app/apps/web/node_modules
COPY --from=build /app/apps/web/dist /app/apps/web/dist
COPY --from=build /app/apps/web/scripts /app/apps/web/scripts
COPY --from=build /app/apps/web/package.json /app/apps/web/package.json

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=5 \
  CMD node -e "fetch('http://127.0.0.1:80/robots.txt').then(r => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

USER node

CMD ["node", "scripts/server.mjs"]
