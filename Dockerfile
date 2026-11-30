# ---- build the React client ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci
COPY client client
RUN npm run build -w client

# ---- runtime: API + static client ----
FROM node:22-alpine
ENV NODE_ENV=production PORT=4000 DB_PATH=data/torah-time.db
WORKDIR /app
COPY package.json package-lock.json ./
COPY client/package.json client/
COPY server/package.json server/
RUN npm ci --omit=dev -w server && npm cache clean --force
COPY server server
COPY --from=build /app/client/dist client/dist
RUN mkdir -p server/data && chown node:node server/data
EXPOSE 4000
VOLUME ["/app/server/data"]
USER node
CMD ["node", "--disable-warning=ExperimentalWarning", "server/src/index.js"]
