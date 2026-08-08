# --- build ---
FROM node:20-alpine AS build
WORKDIR /app
COPY package*.json ./
# node:20-alpine ships npm 10.8.2, which has a known bug (npm/cli#7237): `npm ci` errors
# with EBADPLATFORM on optional platform-specific esbuild binaries (e.g. @esbuild/aix-ppc64)
# instead of skipping them, even though none of it is needed on this platform. Upgrading npm
# first avoids it without touching package.json/package-lock.json.
RUN npm install -g npm@latest && npm ci
COPY . .
RUN npm run build

# --- runtime ---
FROM node:20-alpine AS runtime
WORKDIR /app
ENV NODE_ENV=production
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/.output ./.output
COPY --from=build /app/server ./server
# scripts/ — сид демо-снапшота, запускается разово через `compose run --rm app`.
COPY --from=build /app/scripts ./scripts
COPY --from=build /app/package.json ./package.json
EXPOSE 3000
CMD ["node", ".output/server/index.mjs"]
