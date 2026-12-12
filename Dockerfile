FROM node:22-alpine AS web
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci --no-audit
COPY frontend/ ./
# Dirección pública: se usa en canonical, hreflang y sitemap
ARG URL_PUBLICA=https://terraneacasarural.puma-code.com
ENV URL_PUBLICA=$URL_PUBLICA
RUN npm run build

FROM node:22-alpine
WORKDIR /app/backend
ENV NODE_ENV=production DATA_DIR=/datos
COPY backend/package*.json ./
RUN npm ci --omit=dev --no-audit
COPY backend/src ./src
COPY --from=web /app/frontend/dist /app/frontend/dist
VOLUME /datos
EXPOSE 3000
CMD ["node", "src/index.js"]
