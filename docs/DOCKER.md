# Chạy Doc Forum bằng Docker

Một lệnh dựng cả dự án trên bất kỳ máy nào có Docker: giao diện, API, tin nhắn realtime và trợ lý AI.

```
Trình duyệt ──► http://<máy>:8080
                 │
                 ▼
        ┌──────────────── web (nginx) ────────────────┐
        │ /            → giao diện React đã build     │
        │ /v1/…        → chuyển sang server:8017      │
        │ /socket.io/… → chuyển sang server (WebSocket)│
        └─────────────────────┬───────────────────────┘
                              ▼
        server (Node 22, Express + Socket.IO + RAG) ──► MongoDB Atlas (hoặc mongo trong Docker)
                                                    ──► Gemini API, Firebase
```

Chỉ cổng 8080 mở ra ngoài. Server không lộ cổng, chỉ nhận yêu cầu qua nginx.

## 1. Chuẩn bị trên máy mới

1. Cài [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows / macOS) hoặc Docker Engine + Compose plugin (Linux).
2. Lấy mã nguồn: `git clone` repo, hoặc chép thư mục `doc_forum` sang (bỏ `node_modules`, `build`, `dist`).
3. Đặt hai file bí mật vào đúng chỗ. Hai file này không có trong git và không bao giờ được đóng vào image:

| File | Lấy ở đâu |
|---|---|
| `server/.env` | Chép từ `server/.env.example` rồi điền: `MONGODB_URI`, `DATABASE_NAME`, `ADMIN_EMAILS`, `GEMINI_API_KEY`… Chép nguyên file `.env` đang dùng cũng được: `APP_HOST`, `APP_PORT` được Docker tự ghi đè |
| `server/src/config/serviceAccount.json` | Firebase Console → Project settings → Service accounts → Generate new private key. Thiếu file này thì `docker compose` báo lỗi và không chạy |

Gửi hai file này qua kênh riêng (USB, trình quản lý mật khẩu), không gửi qua git hay chat nhóm.

4. Cho máy mới truy cập được các dịch vụ ngoài:
   - **MongoDB Atlas** → Network Access → Add IP Address: thêm IP public của máy mới (hoặc `0.0.0.0/0` khi demo). Thiếu bước này thì server báo `MongoServerSelectionError` và tự khởi động lại liên tục.
   - **Firebase** → Authentication → Settings → Authorized domains: thêm tên miền / IP mà người dùng gõ trên trình duyệt (ví dụ `192.168.1.20`, `docforum.example.com`). `localhost` đã có sẵn. Thiếu bước này thì đăng nhập Google báo `auth/unauthorized-domain`.

## 2. Chạy

```bash
cd doc_forum
docker compose up -d --build      # lần đầu mất vài phút để build
```

Mở http://localhost:8080 (máy khác trong mạng LAN: `http://<IP-máy-chạy>:8080`).

Muốn dùng cổng khác: tạo file `doc_forum/.env` với dòng `WEB_PORT=80`, hoặc chạy `WEB_PORT=80 docker compose up -d`.

## 3. Lệnh thường dùng

| Việc | Lệnh |
|---|---|
| Xem log server | `docker compose logs -f server` |
| Trạng thái | `docker compose ps` (server có `healthy` là API đã sẵn sàng) |
| Dừng | `docker compose down` |
| Cập nhật code mới | `git pull` rồi `docker compose up -d --build` |
| Sửa `server/.env` | `docker compose up -d` (tự tạo lại container server) |
| Nạp lại kho tri thức RAG | `docker compose exec server node build/src/scripts/ragIndex.js` |
| Tạo Atlas Vector Search index | `docker compose exec server node build/src/scripts/ragSetup.js` |
| Đồng bộ danh bạ bác sĩ | `docker compose exec server node build/src/scripts/syncDirectory.js` |

Trong Docker không có `npm run rag:index`… (không cài công cụ dev). Các script ở trên là bản đã build của đúng những lệnh đó.

## 4. Tuỳ chọn: MongoDB ngay trong Docker (không cần Atlas)

Dùng khi máy không ra được Atlas hoặc muốn một bản demo độc lập. Dữ liệu sẽ trống: bạn phải tự đăng bài, đồng bộ danh bạ, và nạp lại kho tri thức.

1. Trong `server/.env`: `MONGODB_URI=mongodb://mongo:27017` và `DATABASE_NAME=docforum`
2. `docker compose --profile local-db up -d --build`
3. `docker compose exec server node build/src/scripts/ragIndex.js`

Bản MongoDB thường không có Atlas Vector Search: RAG tự chuyển sang tính cosine trong ứng dụng (`RAG_VECTOR_SEARCH=auto`), kết quả như nhau với lượng dữ liệu của diễn đàn. Dữ liệu nằm trong volume `mongo-data`; `docker compose down -v` sẽ xoá volume này.

## 5. Đưa image sang máy khác mà không build lại

Máy đích không có mạng tốt, hoặc không muốn chép mã nguồn:

```bash
# máy đã build
docker save doc-forum-server doc-forum-web -o doc-forum-images.tar
# máy đích: chép doc-forum-images.tar + docker-compose.yml + server/.env + server/src/config/serviceAccount.json
docker load -i doc-forum-images.tar
docker compose up -d          # không có --build
```

Cũng có thể đẩy lên Docker Hub (`docker tag` + `docker push`) rồi `docker compose pull` ở máy đích. Image không chứa bí mật, nhưng vẫn nên để repo ở chế độ private.

Image build trên máy chip Apple (arm64) không chạy được trên máy x86 và ngược lại. Khi cần, build cho nền tảng đích: `docker buildx build --platform linux/amd64 …`.

## 6. Những gì Docker đã lo sẵn

- **Không lộ bí mật:** `.env` và `serviceAccount.json` bị loại qua `.dockerignore`. Key Firebase được gắn vào lúc chạy dưới dạng Docker secret (`/run/secrets/firebase_admin`).
- **Một địa chỉ duy nhất:** client build với `VITE_SERVER_URL` rỗng nên gọi API và Socket.IO qua chính địa chỉ của trang. Không phải build lại khi đổi IP hay tên miền, cũng không cần sửa `CLIENT_ORIGINS`.
- **Tải lại trang ở mọi đường dẫn:** `/admin/duyet-bai`, `/profile/…` vẫn mở đúng. nginx trả `index.html`, và client build với `base=/`.
- **IP thật của người dùng:** `TRUST_PROXY=1` cho Express đọc IP qua nginx, nên giới hạn 30 câu / 10 phút của trợ lý vẫn tính theo từng người, không gộp chung cả server.
- **Tự phục hồi:** `restart: unless-stopped`; server có health check gọi `/v1/status`. Server chạy bằng user `node`, không phải root.

## 7. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `secret "firebase_admin" … no such file` | Thiếu `server/src/config/serviceAccount.json` (bước 1.3) |
| `env file … server/.env not found` | Chưa tạo `server/.env` |
| Server khởi động lại liên tục, log có `MongoServerSelectionError` | Atlas chưa cho IP máy này (bước 1.4) hoặc `MONGODB_URI` sai |
| Đăng nhập Google báo `auth/unauthorized-domain` | Thêm tên miền / IP vào Firebase Authorized domains (bước 1.4) |
| Linux: log có `Firebase Admin credentials not found`, hoặc lỗi đọc key | Container chạy bằng user `node` (uid 1000) phải đọc được key: `chmod 644 server/src/config/serviceAccount.json` |
| `port is already allocated` | Cổng 8080 đang bận: đặt `WEB_PORT` khác |
| Trợ lý chỉ trả lời theo câu hỏi thường gặp | `GEMINI_API_KEY` trống / sai, hoặc hết hạn mức ngày (xem `docs/RAG.md` mục 6) |
