# Backend: Node.js / Express API
FROM node:20-alpine

ENV NODE_ENV=production
WORKDIR /app

# Copy package files first so the dependency layer is cached between builds
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src

# Run as the non-root "node" user that ships with the image
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
