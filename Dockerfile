# Bases fijadas por digest; para actualizarlas se cambia la etiqueta y el digest.
FROM docker.io/library/node:26.15.1-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS build
RUN npm install -g pnpm@12.15.0
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG VITE_API_BASE_URL=/api/v1
ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
RUN pnpm run build

# nginxinc/nginx-unprivileged dejó de actualizarse; la misma imagen se publica ahora como
# nginx/nginx-unprivileged. apk upgrade aplica las correcciones de Alpine posteriores a la base.
FROM docker.io/nginx/nginx-unprivileged:1.30.9-alpine@sha256:4d4a6da0f8f556d28219a23cf9560936a6c340575989adb5446e56847bf74829
USER root
RUN apk upgrade --no-cache
LABEL org.opencontainers.image.source="https://github.com/emil2245/thesis-front-react"
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 8080
USER 101
