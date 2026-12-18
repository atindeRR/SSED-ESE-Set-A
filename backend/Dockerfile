
FROM node:20-alpine
WORKDIR /app
COPY package*.json ./
RUN npm ci --omit=dev
COPY src ./src
ENV NODE_ENV=production
RUN addgroup -S app && adduser -S app -G app
USER app
EXPOSE 3000
CMD ["npm","start"]
