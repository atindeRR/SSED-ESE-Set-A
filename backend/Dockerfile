FROM node:22-alpine

WORKDIR /app

# Copy package configuration
COPY package*.json ./

# Install production dependencies
RUN npm install --omit=dev

# Copy application source code
COPY src ./src

# Run application as non-root user
USER node

# Backend port
EXPOSE 3000

# Start backend server
CMD ["npm", "start"]
