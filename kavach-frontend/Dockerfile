# ─────────────────────────────────────────────────────────────────────────────
# KavachAI Frontend — Nginx SPA Production Dockerfile
# Base Image: nginx:alpine
# Target: GCP Cloud Run / Firebase / Nginx Container
# ─────────────────────────────────────────────────────────────────────────────

FROM nginx:alpine AS runner

# Copy built dist static assets to nginx html root
COPY dist /usr/share/nginx/html

# Copy custom SPA Nginx routing configuration
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
