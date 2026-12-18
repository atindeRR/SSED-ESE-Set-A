# Bookstore frontend: multi-stage build
# Stage 1 builds the React/Vite app with Node; stage 2 serves only the static
# files with nginx, so the final image carries no Node.js or node_modules.
FROM node:22-alpine AS build
WORKDIR /app
# Empty = same-origin /api calls, proxied by nginx to the backend Service
ARG VITE_API_URL=""
ENV VITE_API_URL=$VITE_API_URL
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY index.html vite.config.js ./
COPY src ./src
RUN npm run build

FROM nginx:1.27-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
