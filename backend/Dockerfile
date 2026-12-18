# Backend — Node.js/Express bookstore API
# Optimized image: small Alpine base, production dependencies only, non-root user.

FROM node:20-alpine

WORKDIR /app

ENV NODE_ENV=production

# Install dependencies first so Docker layer caching avoids re-downloading on code changes
COPY package*.json ./
RUN npm ci --omit=dev && npm cache clean --force

# Application source
COPY src ./src

# Run as the non-root "node" user provided by the base image
USER node

EXPOSE 3000

CMD ["node", "src/server.js"]
