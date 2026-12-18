# ---- Backend image: small, production-only dependencies, non-root ----
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# Copy only the dependency files first so this layer is cached
# until package.json / package-lock.json change.
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Then copy the source code
COPY src ./src

# Run as the built-in unprivileged "node" user, not root
USER node

EXPOSE 3000
# DATABASE_URL and PORT come from environment variables (ConfigMap + Secret in Kubernetes)
CMD ["node", "src/server.js"]
