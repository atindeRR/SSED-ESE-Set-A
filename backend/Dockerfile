# Q1 Part A - optimized backend image
FROM node:22-alpine

WORKDIR /app

# Dependencies first so this layer caches between builds
COPY package.json ./
RUN npm install --omit=dev

COPY src ./src

# Documents the port; publishing is done by the Service
EXPOSE 3000

# Run as the unprivileged user shipped with the base image
USER node

CMD ["node", "src/server.js"]
