FROM node:20-alpine

WORKDIR /app

# Install production dependencies first to leverage Docker layer caching
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

# Copy application source
COPY src ./src

# Run as non-root user for better container security
RUN chown -R node:node /app
USER node

ENV NODE_ENV=production
ENV PORT=3000

EXPOSE 3000

CMD ["node", "src/server.js"]
