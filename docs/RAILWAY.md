# Triển khai Doc Forum lên Railway

Railway chạy container liên tục (không phải function như Vercel), nên dùng được cả hai phần của dự án: Socket.IO, đồng bộ kho tri thức định kỳ, tự tạo tài khoản bác sĩ đều chạy như trên máy.

```
Trình duyệt ──https──► web     (client: nginx phục vụ React đã build)      doc-forum-web.up.railway.app
           └─https/wss──► server (Express + Socket.IO + RAG, Node 22)    doc-forum-server.up.railway.app
                               ├─► MongoDB Atlas
                               └─► Firebase (đăng nhập), Gemini (AI)
Ảnh: trình duyệt tải thẳng lên Cloudinary
```

Hai service lấy từ cùng một repo GitHub, mỗi service một thư mục (`server/`, `client/`), build bằng Dockerfile có sẵn. HTTPS do Railway lo.

## 1. Chuẩn bị

- Đẩy code lên GitHub (repo private). `server/.env` và `serviceAccount.json` đã nằm trong `.gitignore`: **không** commit hai file này.
- Tài khoản Railway gói Hobby trở lên (gói dùng thử có giới hạn mạng ra ngoài). Hai service nhỏ thường nằm trong phần sử dụng đi kèm gói; xem mục Usage sau vài ngày chạy.
- Có sẵn: chuỗi kết nối Atlas, `GEMINI_API_KEY`, email quản trị viên.

## 2. Service `server`

1. Railway → **New Project** → **Deploy from GitHub repo** → chọn repo. Đổi tên service thành `server`.
2. **Settings**:
   - Source → **Root Directory**: `/server`
   - **Config-as-code file path**: `/server/railway.json` (Railway không tự tìm theo Root Directory). File này đặt: build bằng Dockerfile, health check `/v1/status`, 1 bản chạy, tự khởi động lại khi lỗi, chỉ deploy lại khi thư mục `server/` đổi.
   - Region: chọn gần Việt Nam nhất mà gói cho phép (Southeast Asia / Singapore).
   - Nếu có tuỳ chọn **Serverless / App Sleeping**: để **tắt**. Server ngủ thì tin nhắn realtime ngắt và kho tri thức không tự đồng bộ.
3. **Variables** → Raw Editor, dán các biến từ `server/.env` (xem `server/.env.example`), **bỏ** `APP_HOST`, `APP_PORT` (Dockerfile đặt sẵn, cổng do Railway cấp qua `PORT`). Thêm:

   | Biến | Giá trị |
   |---|---|
   | `NODE_ENV` | `production` |
   | `TRUST_PROXY` | `1` (một lớp proxy của Railway, để giới hạn đăng nhập bác sĩ và trợ lý tính theo IP từng người) |
   | `FIREBASE_SERVICE_ACCOUNT` | Nội dung file key Firebase Admin, mã hoá base64 (cách lấy bên dưới) |
   | `CLIENT_ORIGINS` | Địa chỉ của service `web`, điền sau ở bước 3.4 |

   Lấy base64 của key mà không in ra màn hình (PowerShell, trong thư mục `doc_forum`):

   ```powershell
   [Convert]::ToBase64String([IO.File]::ReadAllBytes("server\src\config\serviceAccount.json")) | Set-Clipboard
   ```

   rồi dán vào ô giá trị. Dán nguyên nội dung JSON cũng được; base64 tránh lỗi xuống dòng trong `private_key`.
4. **Settings → Networking → Generate Domain**. Mở `https://<domain-server>/v1/status`: thấy JSON là server đã chạy.

## 3. Service `web`

1. Trong cùng project: **New** → **GitHub Repo** → cùng repo. Đổi tên thành `web`.
2. Settings: Root Directory `/client`, Config-as-code file path `/client/railway.json`.
3. Variables: `VITE_SERVER_URL` = `https://<domain-server>` (không có `/` ở cuối). Biến này được đóng vào lúc **build**: đổi xong phải deploy lại `web`.
4. Networking → Generate Domain. Quay lại service `server`, đặt `CLIENT_ORIGINS=https://<domain-web>` (nhiều địa chỉ thì cách nhau bằng dấu phẩy). Server tự deploy lại.

## 4. Dịch vụ bên ngoài

- **Firebase** → Authentication → Settings → Authorized domains: thêm `<domain-web>` (và tên miền riêng nếu có). Thiếu thì đăng nhập Google báo `auth/unauthorized-domain`.
- **MongoDB Atlas** → Network Access: Railway không có IP ra cố định ở gói thường, nên phải cho `0.0.0.0/0`. Bù lại: Database Access tạo user riêng cho ứng dụng, mật khẩu dài ngẫu nhiên, quyền `readWrite` chỉ trên database của Doc Forum. Dùng database riêng cho bản thật.
- **Gemini**: gói miễn phí có hạn mức theo ngày và nội dung gửi lên có thể được Google dùng để cải thiện sản phẩm (xem `docs/RAG.md`). Chạy thật nên dùng key của project đã bật thanh toán, hoặc đặt `ASSISTANT_AI=off`, `LLM_REVIEW=off`.

## 5. Lần đầu trên database mới

Chạy từ máy của bạn (trong `server/`, file `.env` trỏ tới đúng database thật):

```bash
npm run rag:setup          # tạo Atlas Vector Search index (một lần)
npm run sync:directory     # nạp danh bạ bác sĩ từ Hello Bacsi
```

Rồi trên trang web: Quản trị → **Kho tri thức** → Nạp lại toàn bộ. Tài khoản bác sĩ được tạo tự động (lúc server khởi động và sau mỗi lần đồng bộ danh bạ): vào Quản trị → Danh bạ → **Tài khoản bác sĩ** để lấy tên đăng nhập và mật khẩu tạm gửi cho bác sĩ.

## 6. Tên miền riêng (tuỳ chọn)

Settings → Networking → **Custom Domain** ở từng service, thêm bản ghi CNAME theo hướng dẫn của Railway (ví dụ `docforum.vn` cho `web`, `api.docforum.vn` cho `server`). Sau đó cập nhật cả ba chỗ:

1. `CLIENT_ORIGINS` của `server` → `https://docforum.vn`
2. `VITE_SERVER_URL` của `web` → `https://api.docforum.vn`, rồi deploy lại `web`
3. Firebase Authorized domains → `docforum.vn`

## 7. Vận hành

- **Cập nhật code:** push lên nhánh đã kết nối, Railway tự build và deploy service có thư mục bị đổi.
- **Chỉ 1 bản `server`:** giới hạn đăng nhập, hàng đợi AI, trạng thái cập nhật kho tri thức nằm trong bộ nhớ của tiến trình. Đừng tăng replicas.
- **Log:** tab Deployments → View logs của từng service.
- **Sao lưu:** dữ liệu nằm trên Atlas (gói M0 miễn phí không có backup tự động: chạy `mongodump` định kỳ); ảnh nằm trên Cloudinary.

## 8. Sự cố thường gặp

| Hiện tượng | Cách xử lý |
|---|---|
| Trang web gọi `localhost:8017`, không tải được bài | `web` build khi chưa có `VITE_SERVER_URL`: đặt biến rồi deploy lại `web` |
| Trình duyệt báo lỗi CORS, chat không kết nối | `CLIENT_ORIGINS` của `server` chưa có đúng địa chỉ `web` (có `https://`, không có `/` cuối) |
| Server deploy xong nhưng health check thất bại, log có `MongoServerSelectionError` | Atlas Network Access chưa cho phép, hoặc `MONGODB_URI` sai |
| Log có `Firebase Admin credentials not found` hoặc `FIREBASE_SERVICE_ACCOUNT không phải JSON hợp lệ` | Dán lại `FIREBASE_SERVICE_ACCOUNT` (base64 của cả file) |
| Đăng nhập Google báo `auth/unauthorized-domain` | Thêm domain của `web` vào Firebase Authorized domains |
| Railway build bằng Railpack thay vì Dockerfile | Kiểm tra Config-as-code file path là `/server/railway.json` hoặc `/client/railway.json` |
| Mọi người cùng bị báo "thử lại sau" ở đăng nhập bác sĩ | `TRUST_PROXY` phải là `1` |
