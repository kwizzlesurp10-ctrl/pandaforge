# Next.js dashboard (standalone). Build context = repo root (npm workspaces lockfile lives there).
#   docker build -f dashboard/Dockerfile -t pandaforge-dashboard .
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY dashboard/package.json dashboard/
COPY packages/core/package.json packages/core/
COPY bridge/package.json bridge/
COPY extension/package.json extension/
RUN PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 npm ci -w dashboard --include-workspace-root
COPY dashboard dashboard
# optional Supabase Auth: public values are inlined into the client bundle at build time
ARG NEXT_PUBLIC_SUPABASE_URL=""
ARG NEXT_PUBLIC_SUPABASE_ANON_KEY=""
ARG NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=""
ENV NEXT_PUBLIC_SUPABASE_URL=$NEXT_PUBLIC_SUPABASE_URL \
    NEXT_PUBLIC_SUPABASE_ANON_KEY=$NEXT_PUBLIC_SUPABASE_ANON_KEY \
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=$NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
ENV NEXT_TELEMETRY_DISABLED=1 NEXT_OUTPUT=standalone
RUN npm run build -w dashboard

FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=build /app/dashboard/.next/standalone ./
COPY --from=build /app/dashboard/.next/static ./dashboard/.next/static
COPY --from=build /app/dashboard/public ./dashboard/public
USER node
EXPOSE 3000
CMD ["node", "dashboard/server.js"]
