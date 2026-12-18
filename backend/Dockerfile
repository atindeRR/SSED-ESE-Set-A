FROM node:20-alpine

WORKDIR /app

# Install production dependencies deterministically using package-lock.json
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Copy application source
COPY src ./src

ENV NODE_ENV=production
ENV PORT=3000

USER node

EXPOSE 3000

CMD ["node", "src/server.js"]
