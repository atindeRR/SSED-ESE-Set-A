FROM node:20-alpine

WORKDIR /app

# Install only production dependencies
COPY package.json ./
RUN npm install --omit=dev && npm cache clean --force

# Copy application source
COPY src ./src

ENV NODE_ENV=production
EXPOSE 3000

# Run as non-root user
USER node

CMD ["node", "src/server.js"]
