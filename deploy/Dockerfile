FROM node:24-alpine AS builder
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM node:24-alpine
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=4173
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server ./server
COPY --from=builder /app/database/kaos-atlas.sqlite ./database/kaos-atlas.sqlite
COPY --from=builder /app/package.json ./package.json
EXPOSE 4173
CMD ["node", "server/kaos-server.mjs"]
