# Doc Forum

Doc Forum là diễn đàn để người bệnh và người nhà kể lại từng lần đi khám với **một bác sĩ cụ thể**: khám ở bệnh viện nào, tỉnh nào, chuyên khoa gì, bác sĩ tư vấn ra sao và chấm mấy sao. Người đi khám sau có thể đọc trước những trải nghiệm đó để chọn bác sĩ, chọn nơi khám.

Ai cũng đọc được bài viết, tìm bác sĩ theo chuyên khoa và xem bảng xếp hạng mà không cần tài khoản. Muốn kể trải nghiệm, bình luận, thích bài, kết bạn và nhắn tin thì đăng nhập bằng Google. Quản trị viên có khu quản lý riêng để gỡ bài vi phạm, khoá tài khoản và trả lời yêu cầu liên hệ.

Điểm của bác sĩ được tính từ các bài chia sẻ. Nội dung trên diễn đàn là trải nghiệm cá nhân, không thay thế tư vấn y khoa.

![Trang chủ Doc Forum](docs/screenshots/landing.jpg)

## Tính năng chính

**Người đọc (không cần đăng nhập)**
- Tìm bác sĩ, bệnh viện hoặc nội dung bài viết; lọc theo chuyên khoa, tỉnh/thành, nơi khám và sắp xếp.
- Đọc chi tiết từng trải nghiệm: bác sĩ, nơi khám, chuyên khoa, điểm đánh giá, ảnh minh hoạ và bình luận.
- Bảng xếp hạng bài được thích nhiều, bác sĩ điểm cao, người kể tích cực. Bấm vào bác sĩ để xem hồ sơ và mọi bài viết về bác sĩ đó.

**Thành viên (đăng nhập bằng Google)**
- Kể trải nghiệm khám: tên bác sĩ, chuyên khoa, nơi khám, chấm sao, nội dung và ảnh; xem trước trước khi đăng; sửa hoặc xoá bài của mình.
- Thích bài, bình luận và trả lời bình luận.
- Kết bạn, nhắn tin 1-1 theo thời gian thực (có gửi ảnh).
- Thông báo tức thì khi có người thích, bình luận, trả lời, gửi lời mời kết bạn hoặc nhắn tin.
- Liên hệ quản trị viên: góp ý, báo cáo bài viết sai hoặc vi phạm, báo lỗi; theo dõi trạng thái và trả lời qua lại.

**Quản trị viên**
- Khu quản trị riêng tại `/admin`, chỉ mở cho các email được cấp quyền.
- Quản lý bài viết: tìm kiếm, lọc bài bị báo cáo, gỡ bài kèm lý do (người viết được báo).
- Quản lý người dùng: tìm kiếm, khoá / mở khoá tài khoản. Tài khoản bị khoá bị đăng xuất ngay và không dùng được các chức năng cần đăng nhập.
- Quản lý yêu cầu: nhận xử lý, trả lời, đánh dấu đã xong các yêu cầu liên hệ.

## Giao diện

> Ảnh chụp từ ứng dụng đang chạy với **dữ liệu mẫu**. Tên, email và nội dung trong ảnh là giả.

### Bảng tin và bảng xếp hạng

Bảng tin có bộ lọc theo chuyên khoa, tỉnh/thành, nơi khám và cách sắp xếp. Cột bên phải là bảng xếp hạng bài viết, bác sĩ và người kể.

![Bảng tin](docs/screenshots/forum.jpg)

### Chi tiết bài viết

Mỗi bài mở trong một hộp riêng, có hai tab: **Trải nghiệm** (thông tin bác sĩ, nơi khám, điểm, lời kể) và **Bình luận** (bình luận, trả lời bình luận).

<p>
  <img src="docs/screenshots/post-detail.jpg" alt="Tab Trải nghiệm của một bài viết" width="49%" />
  <img src="docs/screenshots/post-comments.jpg" alt="Tab Bình luận của một bài viết" width="49%" />
</p>

### Hồ sơ bác sĩ và kể trải nghiệm

Bấm tên bác sĩ để xem điểm trung bình, chuyên khoa và các trải nghiệm đã được kể. Nút **Kể trải nghiệm** mở biểu mẫu đăng bài.

<p>
  <img src="docs/screenshots/doctor.jpg" alt="Hồ sơ bác sĩ" width="49%" />
  <img src="docs/screenshots/new-post.jpg" alt="Biểu mẫu kể trải nghiệm khám" width="49%" />
</p>

### Thông báo và tin nhắn

Chuông thông báo gom lời mời kết bạn và hoạt động mới; nút tin nhắn hiện số tin chưa đọc. Khung chat mở ở góc màn hình và nhận tin theo thời gian thực.

<p>
  <img src="docs/screenshots/notifications.jpg" alt="Bảng thông báo" width="49%" />
  <img src="docs/screenshots/chat.jpg" alt="Khung chat" width="49%" />
</p>

### Trang cá nhân

Trang cá nhân gồm các bài đã viết, danh sách bạn bè và nút kết bạn.

![Trang cá nhân](docs/screenshots/profile.jpg)

### Liên hệ quản trị viên

Người dùng gửi góp ý, báo cáo bài viết hoặc báo lỗi tại `/lien-he`, sau đó theo dõi trạng thái và nhận phản hồi trên cùng trang.

<p>
  <img src="docs/screenshots/contact.jpg" alt="Trang liên hệ quản trị viên" width="49%" />
  <img src="docs/screenshots/contact-thread.jpg" alt="Trao đổi với quản trị viên" width="49%" />
</p>

### Khu quản trị

Vào `/admin` (hoặc bấm "Đăng nhập trang quản trị" ở hộp đăng nhập). Khu này có thanh điều hướng riêng với ba mục: **Quản lý bài viết**, **Quản lý người dùng** và **Quản lý yêu cầu**.

<p>
  <img src="docs/screenshots/admin-login.jpg" alt="Đăng nhập trang quản trị" width="49%" />
  <img src="docs/screenshots/admin-posts.jpg" alt="Quản lý bài viết" width="49%" />
</p>
<p>
  <img src="docs/screenshots/admin-users.jpg" alt="Quản lý người dùng" width="49%" />
  <img src="docs/screenshots/admin-requests.jpg" alt="Quản lý yêu cầu" width="49%" />
</p>

### Trên điện thoại

Giao diện tự co giãn cho màn hình nhỏ: bộ lọc xếp hai cột, bảng xếp hạng bác sĩ vuốt ngang, chi tiết bài chiếm toàn màn hình.

<p>
  <img src="docs/screenshots/mobile-forum.jpg" alt="Bảng tin trên điện thoại" width="260" />
  <img src="docs/screenshots/mobile-post.jpg" alt="Chi tiết bài viết trên điện thoại" width="260" />
</p>

## Công nghệ

| Phần | Công nghệ |
| --- | --- |
| Giao diện | React 19, Vite 7, React Router, Tailwind CSS v4, Radix UI (kiểu shadcn/ui), Motion, Sonner, Lucide |
| Máy chủ | Node.js, Express, Socket.IO |
| Cơ sở dữ liệu | MongoDB (driver chính thức) |
| Đăng nhập | Firebase Authentication (Google), Firebase Admin để xác thực token ở máy chủ |
| Ảnh | Cloudinary (tải ảnh trực tiếp từ trình duyệt) |

## Cấu trúc thư mục

```
doc_forum/
├── client/                 # Ứng dụng React (Vite)
│   └── src/
│       ├── api/            # Gọi REST API (axios, tự gắn Firebase ID token)
│       ├── components/     # Thành phần giao diện, components/ui là các khối cơ bản
│       ├── context/        # AuthContext (đăng nhập), InboxContext (socket, thông báo, tin nhắn)
│       ├── pages/          # Landing, Forum, Profile, Contact, Login, admin/*
│       └── utils/          # Hằng số, định dạng ngày giờ, tải ảnh
├── server/                 # API Express + Socket.IO
│   └── src/
│       ├── config/         # Biến môi trường, CORS, Firebase Admin, MongoDB
│       ├── controllers/    # Xử lý bài viết, bạn bè, thông báo…
│       ├── middlewares/    # Xác thực Firebase, kiểm tra quyền quản trị, khoá tài khoản
│       ├── models/         # Truy vấn MongoDB theo từng collection
│       ├── routes/v1/      # Định tuyến /v1/*
│       ├── services/       # Gửi thông báo thời gian thực
│       └── sockets/        # Phòng socket theo người dùng và phòng quản trị
├── docs/screenshots/       # Ảnh dùng trong README
├── DESIGN.md               # Hệ thiết kế giao diện
└── PRODUCT.md              # Mô tả sản phẩm, người dùng, nguyên tắc nội dung
```

## Chạy ở máy cá nhân

### Cần chuẩn bị

- Node.js 20 trở lên.
- Một cơ sở dữ liệu MongoDB (MongoDB Atlas hoặc cài trên máy).
- Một dự án Firebase đã bật đăng nhập bằng Google, kèm file service account của Firebase Admin.

### 1. Máy chủ

```bash
cd server
npm install
cp .env.example .env      # rồi điền các giá trị bên dưới
npm run dev               # chạy ở http://localhost:8017
```

Các biến trong `server/.env`:

| Biến | Ý nghĩa |
| --- | --- |
| `MONGODB_URI` | Chuỗi kết nối MongoDB |
| `DATABASE_NAME` | Tên cơ sở dữ liệu |
| `APP_HOST`, `APP_PORT` | Địa chỉ máy chủ, mặc định `localhost:8017` |
| `CLIENT_ORIGINS` | Các origin của client được gọi API, ngăn cách bằng dấu phẩy. Khi chạy dev, mọi cổng `localhost` đều được chấp nhận |
| `ADMIN_EMAILS` | Email Google của quản trị viên, ngăn cách bằng dấu phẩy |
| `FIREBASE_ADMIN_KEY_PATH` | Tuỳ chọn. Đường dẫn file service account, mặc định `src/config/serviceAccount.json` |

> File service account là khoá bí mật: không đưa lên Git.

### 2. Giao diện

```bash
cd client
npm install
cp .env.example .env      # VITE_SERVER_URL=http://localhost:8017
npm run dev               # mở http://localhost:5173
```

Cấu hình Firebase phía trình duyệt nằm trong `client/src/firebase.js`. Thông tin Cloudinary để tải ảnh nằm trong `client/src/utils/uploadImage.js`.

### 3. Lệnh kiểm tra

```bash
cd client && npm run lint && npm run build
cd server && npm run lint
```

## Quyền quản trị

Không có trang đăng ký quản trị viên. Quyền quản trị được cấp bằng cách thêm email Google vào `ADMIN_EMAILS` trong `server/.env`:

```env
ADMIN_EMAILS='quantri1@gmail.com,quantri2@gmail.com'
```

Khởi động lại máy chủ, rồi đăng nhập bằng email đó tại `/admin`. Các API quản trị (`/v1/admin/*` và danh sách yêu cầu liên hệ) đều kiểm tra quyền ở máy chủ, không chỉ ẩn trên giao diện. Không khoá được tài khoản quản trị viên.

## Lưu ý

- Nội dung trên Doc Forum là trải nghiệm cá nhân của người bệnh, không phải lời khuyên y khoa.
- Không đăng số điện thoại, số CCCD hay hồ sơ bệnh án lên diễn đàn hoặc trong yêu cầu liên hệ.
