FROM node:26.15.1-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json* ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:26.15.1-alpine AS production
WORKDIR /app
# Patch base-image OS packages: CVE-2026-124747 (HIGH) in busybox/ssl_client
# 1.38.0-r9, fixed upstream in busybox 1.38.0-r12+ (Alpine 3.25 main).
RUN apk upgrade --no-cache
COPY package.json package-lock.json* ./
RUN npm ci --omit=dev \
    && npm cache clean --force \
    && rm -rf /usr/local/lib/node_modules/npm /usr/local/bin/npm /usr/local/bin/npx
COPY --from=builder /app/dist ./dist

EXPOSE 8080
USER node
CMD ["node", "dist/index.js"]
