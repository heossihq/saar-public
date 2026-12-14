# Saar MCP server over stdio, built from this folder's source.
#
#   docker build -t saar-mcp .
#   docker run -i --rm saar-mcp
#
# The image holds the MCP server only. The proprietary saar_native binary and
# saar CLI are not in it, so saar_version and saar_license_status answer (the
# latter reports no valid licence) and the two file tools return an error that
# names the missing saar_native. To compress files, mount a directory holding
# saar_native and point SAAR_NATIVE_BINARY at it.
FROM node:26.13-alpine AS build
WORKDIR /app
COPY package.json tsconfig.json ./
COPY src ./src
RUN npm install --no-audit --no-fund && npm run build

FROM node:26.13-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json README.md LICENSE NOTICE ./
RUN npm install --omit=dev --no-audit --no-fund
COPY --from=build /app/dist ./dist
USER node
ENTRYPOINT ["node", "dist/index.js"]
