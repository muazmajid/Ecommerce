# syntax=docker/dockerfile:1

# ---- deps: install production dependencies --------------------------------
FROM node:20-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev

# ---- check: syntax-check every source file (used by CI: --target check) ----
FROM node:20-alpine AS check
WORKDIR /app
COPY --from=deps /app/node_modules ./node_modules
COPY . .
RUN find src scripts -name '*.js' -print0 | xargs -0 -n1 node --check \
 && for f in *.js; do node --check "$f"; done

# ---- runtime ---------------------------------------------------------------
FROM node:20-alpine AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=deps --chown=node:node /app/node_modules ./node_modules
COPY --chown=node:node . .
# Uploaded product images live here (mounted as a volume in docker-compose)
RUN mkdir -p public/uploads/products && chown -R node:node public
USER node
EXPOSE 5000
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:5000/api/health || exit 1
CMD ["node", "src/server.js"]
