# Giao diện Doc Forum: build bằng Vite rồi phục vụ bằng nginx.
# nginx còn chuyển /v1 (API) và /socket.io (tin nhắn) sang backend, nên trình duyệt chỉ cần biết một địa chỉ.

# ---- Tầng build ----
FROM node:22-alpine AS build
WORKDIR /app
COPY package.json package-lock.json .npmrc ./
RUN npm ci --no-audit --no-fund
COPY . .
# Rỗng = gọi backend qua chính địa chỉ của trang (nginx chuyển tiếp). Đặt URL đầy đủ nếu backend ở nơi khác.
ARG VITE_SERVER_URL=""
ENV VITE_SERVER_URL=${VITE_SERVER_URL}
# base=/ (không phải ./) để tải lại trang ở đường dẫn lồng như /admin/duyet-bai, /profile/:id vẫn đúng
RUN npx vite build --base=/

# ---- Tầng chạy ----
FROM nginx:1.27-alpine
# Cổng nghe: 80 khi chạy bằng docker compose; Railway / Render đặt PORT riêng.
# Image nginx thay ${PORT} trong mẫu lúc khởi động; bộ lọc giữ nguyên các biến của nginx ($host, $scheme…)
ENV PORT=80 \
    NGINX_ENVSUBST_FILTER=^PORT$
COPY nginx.conf /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
