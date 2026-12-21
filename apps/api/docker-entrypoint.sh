#!/bin/sh
set -eu

echo "[entrypoint] Applying database migrations..."
./apps/api/node_modules/.bin/prisma migrate deploy --schema apps/api/prisma/schema.prisma

echo "[entrypoint] Starting LANDSADDA API..."
exec node apps/api/dist/server.js
