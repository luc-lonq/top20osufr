FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

# Owned by the user that runs the app, whatever the checkout's permissions.
COPY --from=build --chown=node:node /app/package*.json ./
COPY --from=build --chown=node:node /app/node_modules ./node_modules
COPY --from=build --chown=node:node /app/dist ./dist
# Where the snapshot of the frozen data is written (a volume in prod).
RUN mkdir snapshots && chown node:node snapshots

USER node
EXPOSE 3000
CMD ["node", "dist/main"]
