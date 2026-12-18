FROM node:20-alpine AS base
WORKDIR /app

# Install production dependencies only
COPY package*.json ./
RUN npm ci --omit=dev || npm install --omit=dev

# Copy application source
COPY src ./src

# Run as non-root user for security
USER node

EXPOSE 3000
CMD ["node", "src/server.js"]
