FROM node:22.23.4-alpine@sha256:fe4f6d74e20370acb04ad889077d14d0f64a9c8ea6a42bc60cddf1e844699914 AS build
WORKDIR /app
COPY package*.json ./
COPY apps/api/package.json apps/api/package.json
COPY apps/web/package.json apps/web/package.json
COPY apps/api/prisma/schema.prisma apps/api/prisma/schema.prisma
RUN npm ci
COPY apps/api apps/api
RUN npx prisma generate --schema apps/api/prisma/schema.prisma \
    && npm run build -w @isms/api \
    && npm ci --omit=dev --workspace @isms/api \
    && mkdir -p apps/api/node_modules \
    && npx prisma generate --schema apps/api/prisma/schema.prisma

FROM node:22.23.4-alpine@sha256:fe4f6d74e20370acb04ad889077d14d0f64a9c8ea6a42bc60cddf1e844699914
ENV NODE_ENV=production
WORKDIR /app
# poppler-utils + tesseract: OCR of scanned PDFs by the worker (French, English).
# Keep the storage identity stable even when APK introduces system accounts.
RUN addgroup -g 101 -S isms && adduser -u 100 -S isms -G isms \
    && apk add --no-cache openssl poppler-utils tesseract-ocr \
        tesseract-ocr-data-fra tesseract-ocr-data-eng \
    && apk upgrade --no-cache
COPY --from=build --chown=isms:isms /app/node_modules ./node_modules
COPY --from=build --chown=isms:isms /app/apps/api/node_modules ./node_modules
COPY --from=build --chown=isms:isms /app/apps/api/dist ./dist
COPY --chown=isms:isms deploy/monitoring ./dist/monitoring
COPY --chown=isms:isms deploy/compose/observability-syslog.yml ./dist/monitoring/observability-syslog.yml
COPY --from=build --chown=isms:isms /app/apps/api/prisma ./prisma
COPY --chown=isms:isms scripts/container-entrypoint.sh /usr/local/bin/isms-entrypoint
RUN rm -rf /usr/local/lib/node_modules/npm /usr/local/lib/node_modules/corepack \
    /usr/local/bin/npm /usr/local/bin/npx /usr/local/bin/corepack \
    /usr/local/bin/yarn /usr/local/bin/yarnpkg /opt/yarn*
USER isms
EXPOSE 3001
ENTRYPOINT ["/usr/local/bin/isms-entrypoint"]
CMD ["node", "dist/main.js"]
