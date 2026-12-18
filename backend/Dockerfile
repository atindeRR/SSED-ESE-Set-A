# Backend: small production image for the Node.js/Express API
FROM node:22-alpine

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app

# Install only production dependencies first so this layer is cached
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force

COPY --chown=node:node src ./src

# Run as the unprivileged "node" user that ships with the image
USER node
EXPOSE 3000

# DATABASE_URL is supplied at runtime through environment variables
# (Kubernetes ConfigMap + Secret, or docker-compose .env)
HEALTHCHECK --interval=30s --timeout=3s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/health || exit 1

CMD ["node", "src/server.js"]
