ARG NODE_VERSION=24.13.0-slim

# Stage 1: Build

FROM node:${NODE_VERSION} AS builder
WORKDIR /app
COPY package*.json pnpm-lock.yaml* pnpm-workspace.yaml ./
RUN --mount=type=cache,target=/root/.cache/pnpm \
    corepack enable pnpm && pnpm install --frozen-lockfile

# Stage 2: Build the application
FROM node:${NODE_VERSION} AS build
WORKDIR /app
COPY --from=builder /app/node_modules ./node_modules
# Copy source code
COPY . . 
ENV NODE_ENV=production
RUN corepack enable pnpm && pnpm build

# Stage 3: Running the application
FROM node:${NODE_VERSION} AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV PORT=3000
ENV HOSTNAME=0.0.0.0
ENV NEXT_TELEMETRY_DISABLED=1
ENV NEXT_PUBLIC_PERSONAL_INSTANCE=false

COPY --from=build --chown=node:node /app/public ./public
RUN mkdir .next .data
RUN chown node:node .next .data
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=build --chown=node:node /app/.next/standalone ./
COPY --from=build --chown=node:node /app/.next/static ./.next/static

USER node
EXPOSE ${PORT}
CMD ["node", "server.js"]