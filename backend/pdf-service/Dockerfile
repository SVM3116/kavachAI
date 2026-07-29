# ─────────────────────────────────────────────────────────────────────────────
# Option B (Recommended): Standalone PDF Microservice Dockerfile
# Base Image: node:20-slim
# Target: GCP Cloud Run (linux/amd64)
# ─────────────────────────────────────────────────────────────────────────────

FROM node:20-slim AS base

WORKDIR /app

# Copy package manifests and install production dependencies
COPY pdf-service/package*.json ./
RUN npm ci --omit=dev 2>/dev/null || npm install --omit=dev

# Copy PDF microservice code and Kannada font assets
COPY pdf-service/ ./pdf-service/
COPY pdf/ ./pdf/
COPY fonts/ ./fonts/

# Set working directory to pdf-service for execution
WORKDIR /app/pdf-service

# Create non-root system user for security compliance
RUN addgroup --system pdfuser && adduser --system --group pdfuser && \
    chown -R pdfuser:pdfuser /app

USER pdfuser

ENV PORT=3001 \
    NODE_ENV=production

EXPOSE 3001

HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 \
    CMD node -e "require('http').get('http://localhost:3001/generate-pdf', (r) => process.exit(r.statusCode === 400 ? 0 : 1))" || exit 1

CMD ["node", "index.js"]
