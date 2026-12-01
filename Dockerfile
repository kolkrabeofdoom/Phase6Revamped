# syntax=docker/dockerfile:1
# Phase Six: NEXUS – Labyrinth (Revamped)
# Stufe 1 baut das Spiel, Stufe 2 liefert nur die fertigen Dateien aus (kein Node im Endbild).

# Der Build läuft immer nativ auf der Architektur des Build-Rechners. Das Ergebnis sind statische
# Dateien und für jede Zielarchitektur gleich – so muss für arm64 kein Node im Emulator laufen.
FROM --platform=$BUILDPLATFORM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
RUN npm run build

FROM nginxinc/nginx-unprivileged:1.29-alpine
LABEL org.opencontainers.image.title="Phase Six: NEXUS – Labyrinth" \
      org.opencontainers.image.description="Rundenbasiertes Sci-Fi-Horror-Labyrinth mit taktischem Würfelkampf – offline spielbar, ohne externe Server." \
      org.opencontainers.image.source="https://github.com/kolkrabeofdoom/Phase6Revamped" \
      org.opencontainers.image.licenses="UNLICENSED"

# Standard-Konfiguration ersetzen
COPY docker/nginx.conf /etc/nginx/conf.d/default.conf
COPY docker/security-headers.inc /etc/nginx/conf.d/security-headers.inc
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1
