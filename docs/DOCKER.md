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
| Nạp lại kho tri thức RAG | Quản trị → **Kho tri thức** → Nạp lại toàn bộ, hoặc `docker compose exec server node build/src/scripts/ragIndex.js` |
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

## 6. Đưa lên môi trường thật (máy chủ có tên miền, HTTPS)

Môi trường thật **bắt buộc HTTPS**: bác sĩ đăng nhập bằng tên đăng nhập + mật khẩu, qua HTTP thì mật khẩu đi trên mạng không mã hoá. Compose có sẵn dịch vụ `caddy` (profile `https`) tự xin và gia hạn chứng chỉ Let's Encrypt.

```
Trình duyệt ──https──► caddy :443 ──► web (nginx) :80 ──► server :8017 ──► Atlas, Gemini, Firebase
```

**Chuẩn bị (một lần)**

1. Một máy chủ Linux (VPS) cài Docker Engine + Compose plugin, tối thiểu 1 vCPU, 1 GB RAM (build image cần thêm RAM; máy 1 GB nên bật swap, hoặc build ở máy khác rồi chuyển image như mục 5).
2. Tên miền: tạo bản ghi **A** trỏ về IP public của máy chủ. Mở tường lửa cổng **80** và **443** (cả UDP 443 nếu muốn HTTP/3). Không cần mở 8080 hay 8017.
3. Chép mã nguồn và hai file bí mật như mục 1. Trên Linux: `chmod 644 server/src/config/serviceAccount.json`.
4. Tạo `doc_forum/.env` (chép từ `.env.example`):

   ```
   DOMAIN=docforum.example.com
   TRUST_PROXY=2
   WEB_PORT=127.0.0.1:8080
   ```

   `TRUST_PROXY=2` vì có hai proxy (Caddy, nginx) trước backend; sai số này thì giới hạn đăng nhập bác sĩ và giới hạn câu hỏi trợ lý tính chung cho mọi người. `WEB_PORT=127.0.0.1:8080` để nginx không lộ ra ngoài, chỉ Caddy vào được.
5. Dịch vụ ngoài:
   - **MongoDB Atlas** → Network Access: thêm IP public của máy chủ (đừng để `0.0.0.0/0` khi chạy thật). Database Access: user riêng cho ứng dụng, quyền `readWrite` trên đúng database.
   - **Firebase** → Authentication → Settings → Authorized domains: thêm `docforum.example.com`.
   - **Gemini**: gói miễn phí có hạn mức theo ngày và Google có thể dùng nội dung gửi lên để cải thiện sản phẩm (xem `docs/RAG.md`). Chạy thật với nhiều người nên dùng key của project đã bật thanh toán, hoặc đặt `ASSISTANT_AI=off` / `LLM_REVIEW=off`.
6. `server/.env`: kiểm tra `ADMIN_EMAILS` đúng email quản trị viên thật, `MODERATION_MODE`, `DATABASE_NAME` (dùng database riêng cho bản thật, không dùng chung với bản đang thử nghiệm).

**Chạy**

```bash
cd doc_forum
docker compose --profile https up -d --build
docker compose logs -f caddy          # đợi dòng "certificate obtained successfully"
```

Mở `https://docforum.example.com`. Lần đầu trên database mới:

```bash
docker compose exec server node build/src/scripts/ragSetup.js        # tạo Atlas Vector Search index (một lần)
docker compose exec server node build/src/scripts/syncDirectory.js   # nạp danh bạ bác sĩ, tự tạo tài khoản bác sĩ
```

Sau đó vào Quản trị → **Kho tri thức** → **Nạp lại toàn bộ**, và Quản trị → Danh bạ → **Tài khoản bác sĩ** để lấy tên đăng nhập + mật khẩu tạm gửi cho bác sĩ.

**Vận hành**

- Cập nhật code: `git pull && docker compose --profile https up -d --build`. Luôn kèm `--profile https`, thiếu thì Caddy không được tạo lại nhưng vẫn chạy bản cũ (không sao); `docker compose down` cũng cần `--profile https` để dừng cả Caddy.
- Chỉ chạy **một** container server: giới hạn đăng nhập, hàng đợi AI, trạng thái cập nhật kho tri thức nằm trong bộ nhớ của tiến trình.
- Sao lưu: dữ liệu nằm trên Atlas (bật Backup của cluster, gói M0 miễn phí không có backup tự động: dùng `mongodump` định kỳ). Ảnh người dùng nằm trên Cloudinary, không nằm trên máy chủ. Chứng chỉ HTTPS nằm trong volume `caddy-data`, đừng xoá bằng `down -v`.
- Log mỗi container giữ tối đa 3 × 10 MB, xem bằng `docker compose logs`.

Đã có nginx hoặc proxy HTTPS khác trên máy chủ (không dùng Caddy): bỏ `--profile https`, để `WEB_PORT=127.0.0.1:8080`, cho proxy đó chuyển `https://tên-miền` → `http://127.0.0.1:8080` (bật WebSocket cho `/socket.io/`, gửi `X-Forwarded-For` và `X-Forwarded-Proto`), và đặt `TRUST_PROXY=2`.

## 7. Những gì Docker đã lo sẵn

- **Không lộ bí mật:** `.env` và `serviceAccount.json` bị loại qua `.dockerignore`. Key Firebase được gắn vào lúc chạy dưới dạng Docker secret (`/run/secrets/firebase_admin`).
- **Một địa chỉ duy nhất:** client build với `VITE_SERVER_URL` rỗng nên gọi API và Socket.IO qua chính địa chỉ của trang. Không phải build lại khi đổi IP hay tên miền, cũng không cần sửa `CLIENT_ORIGINS`.
- **Tải lại trang ở mọi đường dẫn:** `/admin/duyet-bai`, `/profile/…` vẫn mở đúng. nginx trả `index.html`, và client build với `base=/`.
- **IP thật của người dùng:** `TRUST_PROXY=1` cho Express đọc IP qua nginx, nên giới hạn 30 câu / 10 phút của trợ lý vẫn tính theo từng người, không gộp chung cả server.
- **Tự phục hồi:** `restart: unless-stopped`; server có health check gọi `/v1/status`. Server chạy bằng user `node`, không phải root.
- **Không 502 sau khi tạo lại server:** nginx tra lại địa chỉ container `server` qua DNS của Docker mỗi 10 giây, nên sửa `server/.env` hay cập nhật code rồi `up -d` không cần khởi động lại `web`.
- **Header bảo mật cơ bản** (`nosniff`, chặn nhúng trang vào iframe của site khác, `Referrer-Policy`), ẩn phiên bản nginx; Caddy thêm HSTS.
- **Log có giới hạn:** mỗi container tối đa 3 file × 10 MB.

## 8. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| `secret "firebase_admin" … no such file` | Thiếu `server/src/config/serviceAccount.json` (bước 1.3) |
| `env file … server/.env not found` | Chưa tạo `server/.env` |
| Server khởi động lại liên tục, log có `MongoServerSelectionError` | Atlas chưa cho IP máy này (bước 1.4) hoặc `MONGODB_URI` sai |
| Đăng nhập Google báo `auth/unauthorized-domain` | Thêm tên miền / IP vào Firebase Authorized domains (bước 1.4) |
| Linux: log có `Firebase Admin credentials not found`, hoặc lỗi đọc key | Container chạy bằng user `node` (uid 1000) phải đọc được key: `chmod 644 server/src/config/serviceAccount.json` |
| `port is already allocated` | Cổng 8080 đang bận: đặt `WEB_PORT` khác. Cổng 80 / 443 bận khi bật HTTPS: máy đã có nginx / Apache, tắt đi hoặc dùng cách "proxy HTTPS khác" ở mục 6 |
| Caddy không lấy được chứng chỉ (log có `challenge failed`, `NXDOMAIN`) | Bản ghi A chưa trỏ đúng IP (đợi DNS cập nhật), hoặc cổng 80 bị tường lửa chặn. Kiểm tra `DOMAIN` trong `doc_forum/.env` |
| Mọi người bị báo "thử lại sau" cùng lúc ở đăng nhập bác sĩ / trợ lý | `TRUST_PROXY` sai số proxy: 1 khi chỉ có nginx, 2 khi có Caddy hoặc proxy khác phía trước |
| Trợ lý chỉ trả lời theo câu hỏi thường gặp | `GEMINI_API_KEY` trống / sai, hoặc hết hạn mức ngày (xem `docs/RAG.md` mục 6) |
