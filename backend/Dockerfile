# Small official Node image
FROM node:20-alpine
WORKDIR /app
ENV NODE_ENV=production
# Copy package.json first so the dependency layer is cached
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY src ./src
# Run as the non-root "node" user that the image already has
USER node
EXPOSE 3000
# DATABASE_URL and PORT come from environment variables at runtime
CMD ["node", "src/server.js"]
