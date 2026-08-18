# syntax=docker/dockerfile:1.7
FROM node:24.6.0-alpine3.22 AS test
WORKDIR /src
COPY package.json ./
COPY src ./src
COPY test ./test
RUN node --test

FROM node:24.6.0-alpine3.22 AS runtime
ENV NODE_ENV=production PORT=8080
WORKDIR /app
COPY --from=test /src/package.json ./package.json
COPY --from=test /src/src ./src
USER 10001:10001
EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=10s --retries=3 CMD ["node", "-e", "fetch('http://127.0.0.1:8080/healthz').then(response => process.exit(response.ok ? 0 : 1)).catch(() => process.exit(1))"]
ENTRYPOINT ["node", "src/server.js"]
