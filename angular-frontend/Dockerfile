# Stage 1: Build Angular app
FROM node:22-alpine AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npx ng build --configuration=production

# Stage 2: Serve with nginx
FROM nginx:alpine

# envsubst is needed for the nginx templates.
RUN apk add --no-cache gettext

# Build arg selects backend target:
#   - docker-compose.yml (Linux prod): backend (host-gateway)
#   - docker-compose.local.yml (Windows dev): backend (Docker DNS)
ARG BACKEND_HOST=host.docker.internal
ENV BACKEND_HOST=${BACKEND_HOST}

# The entrypoint picks HTTP or HTTPS automatically at container start,
# depending on whether /etc/nginx/ssl/cert.pem and key.pem exist.
COPY nginx.conf.template /etc/nginx/wol-templates/http.conf.template
COPY nginx.https.conf.template /etc/nginx/wol-templates/https.conf.template
COPY docker-entrypoint.sh /docker-entrypoint.d/40-wol-config.sh
RUN chmod +x /docker-entrypoint.d/40-wol-config.sh

COPY --from=build /app/dist/angular-frontend/browser /usr/share/nginx/html
EXPOSE 80 443
CMD ["nginx", "-g", "daemon off;"]

