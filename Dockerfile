# 🐼 PandaForge bridge — Playwright image (Chromium + deps baked in), launch mode by default.
#   docker build -t pandaforge . && docker run -p 8787:8787 -e PANDAFORGE_TOKEN=change-me pandaforge
FROM mcr.microsoft.com/playwright:v1.64.0-noble

ENV PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright \
    NODE_ENV=production \
    PANDAFORGE_MODE=launch \
    PANDAFORGE_HOST=0.0.0.0 \
    PANDAFORGE_HEADLESS=true \
    PANDAFORGE_RECORD_DIR=/data/recordings \
    PANDAFORGE_XVFB=0

RUN apt-get update && apt-get install -y --no-install-recommends ffmpeg xvfb tini && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY packages/core/package.json packages/core/
COPY bridge/package.json bridge/
COPY extension/package.json extension/
COPY dashboard/package.json dashboard/
RUN npm ci -w @pandaforge/core -w bridge -w extension --include-workspace-root --include=dev

COPY packages packages
COPY bridge bridge
COPY extension extension
RUN npm run build -w @pandaforge/core && npm run build -w extension && cd bridge && node build.mjs

COPY docker/entrypoint.sh /usr/local/bin/pandaforge-entrypoint
RUN chmod +x /usr/local/bin/pandaforge-entrypoint && mkdir -p /data/recordings && chown -R pwuser:pwuser /data /app
USER pwuser
# listens on $PANDAFORGE_PORT, else the platform's $PORT (Render: 10000), else 8787.
# Mount a volume at /data if you want recordings to persist (docker-compose does).
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s CMD node -e "fetch('http://127.0.0.1:'+(process.env.PANDAFORGE_PORT||process.env.PORT||8787)+'/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
ENTRYPOINT ["/usr/bin/tini", "--", "pandaforge-entrypoint"]
CMD ["node", "bridge/dist/server.js"]
