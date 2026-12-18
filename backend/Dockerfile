# syntax=docker/dockerfile:1
# Online Bookstore API — small production image.
# Dependencies are pure JavaScript, so they are installed once on the build machine's
# platform and copied into the target image (fast multi-arch builds, no QEMU npm install).
FROM --platform=$BUILDPLATFORM node:20-alpine AS deps
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

FROM node:20-alpine
ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node package.json ./
COPY --chown=node:node src ./src
# Run as the unprivileged "node" user, never root
USER node
EXPOSE 3000
# DATABASE_URL is NOT baked in: it is injected at runtime (Kubernetes ConfigMap + Secret)
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s \
  CMD wget -qO- http://127.0.0.1:${PORT}/health || exit 1
CMD ["node", "src/server.js"]
