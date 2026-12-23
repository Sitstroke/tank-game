FROM node:24-bookworm-slim AS build
WORKDIR /srv/game
COPY package*.json ./
RUN npm ci --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org/ --replace-registry-host=always
COPY . .
RUN npm run build

FROM node:24-bookworm-slim
WORKDIR /srv/game
ENV NODE_ENV=production PORT=3001
COPY package*.json ./
RUN npm ci --omit=dev --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org/ --replace-registry-host=always && npm cache clean --force
COPY --from=build /srv/game/dist ./dist
COPY --from=build /srv/game/dist-server ./dist-server
EXPOSE 3001
USER node
CMD ["node","dist-server/server.js"]
