FROM node:20.18.0-alpine

WORKDIR /app

COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force

COPY src ./src

RUN addgroup -S appgroup && adduser -S appuser -G appgroup \
  && chown -R appuser:appgroup /app

USER appuser
ENV NODE_ENV=production
EXPOSE 3000

CMD ["node", "src/server.js"]
