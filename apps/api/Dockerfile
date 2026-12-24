FROM node:26-bookworm-slim AS base
RUN apt-get update \
  && apt-get install -y --no-install-recommends openssl \
  && rm -rf /var/lib/apt/lists/*

FROM base AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY scripts/dev-env.mjs scripts/
COPY packages packages
COPY apps/api apps/api
COPY apps/web/package.json apps/web/
RUN npm ci \
  && npm run build -w @poke-life/contracts -w @poke-life/domain -w @poke-life/api \
  && rm .env

FROM base
LABEL org.opencontainers.image.source=https://github.com/KaneNguyen03/poke-life
ENV NODE_ENV=production
COPY --from=build --chown=node:node /app /app
USER node
WORKDIR /app/apps/api
EXPOSE 3000
CMD ["node", "dist/main.js"]
