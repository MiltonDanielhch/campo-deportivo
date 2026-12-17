# ============================================
# Etapa 1: Build de la aplicación React
# ============================================
FROM node:22-alpine AS builder

WORKDIR /app

COPY package.json package-lock.json ./
RUN npm ci

COPY . .

ARG VITE_API_BASE_URL
ARG VITE_SIREB_PANEL_URL
ARG VITE_VERIFICACION_URL
ARG VITE_SHOW_SIMULATE_PAYMENT

ENV VITE_API_BASE_URL=$VITE_API_BASE_URL
ENV VITE_SIREB_PANEL_URL=$VITE_SIREB_PANEL_URL
ENV VITE_VERIFICACION_URL=$VITE_VERIFICACION_URL
ENV VITE_SHOW_SIMULATE_PAYMENT=$VITE_SHOW_SIMULATE_PAYMENT

RUN npx vite build

# ============================================
# Etapa 2: Servir con Nginx
# ============================================
FROM nginx:alpine

# Instalar curl para healthcheck
RUN apk add --no-cache curl

COPY --from=builder /app/dist /usr/share/nginx/html
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost/ || exit 1

CMD ["nginx", "-g", "daemon off;"]
