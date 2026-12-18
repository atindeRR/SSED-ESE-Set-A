# Backend: small production image (prod dependencies only, non-root user)
FROM node:22-alpine
ENV NODE_ENV=production
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev --no-audit --no-fund && npm cache clean --force
COPY src ./src
USER node
EXPOSE 3000
# DATABASE_URL and PORT are supplied at runtime through environment variables
CMD ["node", "src/server.js"]
