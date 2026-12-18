# ---- Build stage: compile the React UI with Vite ----
FROM node:22-alpine AS build
WORKDIR /app

COPY package.json ./
COPY vite.config.js ./
COPY index.html ./
COPY src ./src

RUN npm install
RUN npm run build

# ---- Runtime stage: serve the built UI behind Nginx ----
FROM nginx:1.27-alpine
COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
