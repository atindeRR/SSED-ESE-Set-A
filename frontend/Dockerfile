# Frontend — React + Vite, multi-stage build
# Stage 1 builds the static bundle; stage 2 serves it with nginx (which also
# proxies /api and /metrics to the backend service, see nginx.conf).

# ---- Stage 1: build the Vite bundle ---------------------------------------
FROM node:20-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

# Empty string => the app calls the API with relative URLs (served through
# nginx's /api proxy). See main.jsx: VITE_API_URL ?? fallback.
ENV VITE_API_URL=""

RUN npm run build

# ---- Stage 2: nginx runtime -----------------------------------------------
FROM nginx:1.27-alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
