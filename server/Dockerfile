# Backend Doc Forum (Express + Socket.IO + lớp RAG)
# Bí mật KHÔNG nằm trong image: biến môi trường lấy từ server/.env, key Firebase Admin gắn vào lúc chạy (xem docker-compose.yml)

# ---- Tầng build: dịch src/ bằng Babel ra build/src ----
FROM node:22-alpine AS build
WORKDIR /app
# mongodb-memory-server (chỉ dùng cho kiểm thử) không tải mongod khi cài
ENV MONGOMS_DISABLE_POSTINSTALL=1
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY .babelrc ./
COPY src ./src
# --copy-files: mang theo file không phải JS (kho tri thức guidelines.md, golden.json…)
RUN npx babel ./src -d ./build/src --copy-files

# ---- Tầng chạy: chỉ thư viện production + code đã dịch ----
FROM node:22-alpine
WORKDIR /app
ENV NODE_ENV=production \
    APP_HOST=0.0.0.0 \
    APP_PORT=8017
COPY package.json package-lock.json ./
RUN npm ci --omit=dev --no-audit --no-fund && npm cache clean --force
COPY --from=build /app/build ./build
USER node
EXPOSE 8017
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+(process.env.PORT||process.env.APP_PORT||8017)+'/v1/status').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "build/src/server.js"]
