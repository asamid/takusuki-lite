# syntax=docker/dockerfile:1.7
FROM node:25-alpine AS build
WORKDIR /app
COPY package.json ./
COPY src ./src
COPY public ./public
COPY scripts/build.mjs ./scripts/build.mjs
RUN node scripts/build.mjs

FROM node:25-alpine AS runtime
ARG VERSION=2026.7.2
LABEL org.opencontainers.image.title="Takusuki Lite" \
      org.opencontainers.image.version="${VERSION}" \
      org.opencontainers.image.source="https://github.com/asamid/takusuki-lite" \
      org.opencontainers.image.licenses="MIT"
ENV NODE_ENV=production PORT=3000 HOST=0.0.0.0
WORKDIR /app
RUN addgroup -S app \
    && adduser -S -G app -u 10001 app \
    && rm -rf /usr/local/lib/node_modules/npm \
    && rm -f /usr/local/bin/npm /usr/local/bin/npx
COPY --from=build --chown=app:app /app/dist/ ./
USER 10001
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+(process.env.PORT||3000)+'/healthz').then(r=>{if(!r.ok)process.exit(1)}).catch(()=>process.exit(1))"]
CMD ["node","src/server.mjs"]
