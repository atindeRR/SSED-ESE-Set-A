FROM node:22-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
ENV NODE_ENV=production
COPY --chown=node:node src/ ./src/
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
