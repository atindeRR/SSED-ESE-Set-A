FROM node:20-alpine

ENV NODE_ENV=production \
    PORT=3000
WORKDIR /app
COPY package*.json ./
RUN npm install --omit=dev && npm cache clean --force
COPY --chown=node:node src ./src
EXPOSE 3000
USER node
CMD ["npm", "start"]
