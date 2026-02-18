FROM docker.io/node:22-alpine AS client-cms-build
RUN apk add just
RUN npm install -g corepack && \
    corepack enable
WORKDIR /app
ARG VITE_APP_BASE_URL
ENV VITE_APP_BASE_URL=$VITE_APP_BASE_URL
COPY . .
RUN pnpm install
RUN pnpm run build --outDir /app/dist

FROM docker.io/caddy:2-alpine
COPY Caddyfile /etc/caddy/Caddyfile
COPY --from=client-cms-build /app/dist /srv
EXPOSE 3000
ENTRYPOINT ["caddy", "run", "--config", "/etc/caddy/Caddyfile", "--adapter", "caddyfile"]
