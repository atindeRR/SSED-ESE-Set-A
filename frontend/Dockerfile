# Q1 Part A - multi-stage build: compile with Node, serve with Nginx
FROM node:22-alpine AS build

WORKDIR /app
COPY package.json ./
RUN npm install
COPY . .
# Empty API base => the app calls /api/... on its own origin, which Nginx proxies
ENV VITE_API_URL=""
RUN npm run build

# ---------- runtime ----------
FROM nginx:1.27-alpine

COPY --from=build /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
