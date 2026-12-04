# Stage 1: Build the application
FROM node:22-bookworm-slim AS builder

WORKDIR /app

ARG PNPM_VERSION=10.28.2

RUN npm install --global pnpm@${PNPM_VERSION}

COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1
ENV NTHAWI_NEXT_DIST_DIR=.next
ENV NEXT_PUBLIC_NTHAWI_DATA_MODE=live
ENV NEXT_PUBLIC_NTHAWI_API_BASE_URL=/api/v1

ARG NEXT_PUBLIC_MAP_STYLE_URL
ARG NEXT_PUBLIC_SATELLITE_STYLE_URL
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ARG NEXT_PUBLIC_SUPPORT_PHONE

RUN pnpm build

# Stage 2: Production runtime
FROM node:22-bookworm-slim AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV HOSTNAME=0.0.0.0
ENV PORT=3000

COPY --from=builder --chown=node:node /app/.next/standalone ./
COPY --from=builder --chown=node:node /app/.next/static ./.next/static
COPY --from=builder --chown=node:node /app/public ./public

RUN mkdir -p .next/cache && chown node:node .next/cache

USER node

EXPOSE 3000

CMD ["node", "server.js"]
