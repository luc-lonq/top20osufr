FROM node:24-alpine AS build

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
RUN npm run build && npm prune --omit=dev

FROM node:24-alpine

ENV NODE_ENV=production
WORKDIR /app

COPY --from=build /app/package*.json ./
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
# Where the snapshot of the frozen data is written (a volume in prod).
RUN mkdir snapshots && chown node:node snapshots

USER node
EXPOSE 3000
CMD ["node", "dist/main"]
