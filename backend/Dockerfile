FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production
# Dependencies first, so this layer is cached until package.json changes
COPY package.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY src ./src
# Run as the unprivileged "node" user, not root
USER node
EXPOSE 3000
# DATABASE_URL and PORT come from environment variables (ConfigMap + Secret in Kubernetes)
CMD ["node", "src/server.js"]
