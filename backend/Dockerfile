
# Use lightweight Node.js image
FROM node:20-alpine

# Set working directory
WORKDIR /app

# Install dependencies first for better layer caching
COPY package*.json ./

RUN npm ci --omit=dev

# Copy backend source code
COPY src ./src

# Configure production environment
ENV NODE_ENV=production
ENV PORT=3000

# Run as non-root user
USER node

# Backend port
EXPOSE 3000

# Start backend
CMD ["npm", "start"]
