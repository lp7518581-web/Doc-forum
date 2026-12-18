# Doc Forum

Doc Forum là diễn đàn để người bệnh và người nhà **ở Hà Nội** kể lại từng lần đi khám với **một bác sĩ cụ thể**: khám ở bệnh viện nào, chuyên khoa gì, bác sĩ tư vấn ra sao và chấm mấy sao. Người đi khám sau có thể đọc trước những trải nghiệm đó để chọn bác sĩ, chọn nơi khám.

Ai cũng đọc được bài viết, tìm bác sĩ theo chuyên khoa và xem bảng xếp hạng mà không cần tài khoản. Muốn kể trải nghiệm, bình luận, thích bài, kết bạn và nhắn tin thì đăng nhập bằng Google. Quản trị viên có khu quản lý riêng để gỡ bài vi phạm, khoá tài khoản và trả lời yêu cầu liên hệ.

Điểm của bác sĩ được tính từ các bài chia sẻ. Nội dung trên diễn đàn là trải nghiệm cá nhân, không thay thế tư vấn y khoa.

![Trang chủ Doc Forum](docs/screenshots/landing.jpg)

## Tính năng chính

**Người đọc (không cần đăng nhập)**
- Tìm bác sĩ, bệnh viện hoặc nội dung bài viết; lọc theo chuyên khoa, nơi khám và sắp xếp. Phạm vi hiện tại chỉ gồm bác sĩ và bệnh viện ở Hà Nội.
- Đọc chi tiết từng trải nghiệm: bác sĩ, nơi khám, chuyên khoa, điểm đánh giá, ảnh minh hoạ và bình luận.
- Bảng xếp hạng bài được thích nhiều, bác sĩ điểm cao, người kể tích cực. Bấm vào bác sĩ để xem hồ sơ và mọi bài viết về bác sĩ đó.

**Thành viên (đăng nhập bằng Google)**
- Kể trải nghiệm khám: tên bác sĩ, chuyên khoa, nơi khám, chấm sao, nội dung và ảnh; xem trước trước khi đăng; sửa hoặc xoá bài của mình. Bài có dấu hiệu rủi ro chờ quản trị viên duyệt trước khi hiện (xem [Duyệt bài](#duyệt-bài-theo-rủi-ro)).
- Thích bài, bình luận và trả lời bình luận.
- Kết bạn, nhắn tin 1-1 theo thời gian thực (có gửi ảnh).
- Thông báo tức thì khi có người thích, bình luận, trả lời, gửi lời mời kết bạn hoặc nhắn tin.
- Liên hệ quản trị viên: góp ý, báo cáo bài viết sai hoặc vi phạm, báo lỗi; theo dõi trạng thái và trả lời qua lại.

**Bác sĩ (tài khoản tự tạo cho mỗi bác sĩ trong danh bạ, đăng nhập qua "Bạn là bác sĩ?")**
- Nhận thông báo ngay khi có bài đánh giá mới về mình được đăng.
- Tự cập nhật ảnh hồ sơ; ảnh này hiện trên mọi bài đánh giá về bác sĩ đó.
- Đọc, mở thảo luận, bình luận như thành viên; tên có nhãn "Bác sĩ" (trên bài về chính mình: "Bác sĩ được đánh giá"). Không viết bài đánh giá. Xem [Tài khoản bác sĩ](#tài-khoản-bác-sĩ).

**Quản trị viên**
- Khu quản trị riêng tại `/admin`, chỉ mở cho các email được cấp quyền.
- Duyệt bài: hàng chờ bài có dấu hiệu rủi ro và bài tự tạm ẩn vì bị báo cáo; duyệt, từ chối kèm lý do, duyệt hàng loạt.
- Quản lý bài viết: tìm kiếm, lọc bài bị báo cáo, gỡ bài kèm lý do (người viết được báo).
- Quản lý người dùng: tìm kiếm, khoá / mở khoá tài khoản. Tài khoản bị khoá bị đăng xuất ngay và không dùng được các chức năng cần đăng nhập.
- Quản lý yêu cầu: nhận xử lý, trả lời, đánh dấu đã xong các yêu cầu liên hệ.

## Giao diện

> Ảnh chụp từ ứng dụng đang chạy với **dữ liệu mẫu**. Tên, email và nội dung trong ảnh là giả.

### Bảng tin và bảng xếp hạng

Bảng tin có bộ lọc theo chuyên khoa, nơi khám (bệnh viện ở Hà Nội) và cách sắp xếp. Cột bên phải là bảng xếp hạng bài viết, bác sĩ và người kể.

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

Vào `/admin` (hoặc bấm "Đăng nhập trang quản trị" ở hộp đăng nhập). Khu này có thanh điều hướng riêng: **Duyệt bài**, **Quản lý bài viết**, **Danh bạ bác sĩ**, **Quản lý người dùng** và **Quản lý yêu cầu**.

<p>
  <img src="docs/screenshots/admin-login.jpg" alt="Đăng nhập trang quản trị" width="49%" />
  <img src="docs/screenshots/admin-posts.jpg" alt="Quản lý bài viết" width="49%" />
</p>
<p>
  <img src="docs/screenshots/admin-users.jpg" alt="Quản lý người dùng" width="49%" />
  <img src="docs/screenshots/admin-requests.jpg" alt="Quản lý yêu cầu" width="49%" />
</p>

### Duyệt bài theo rủi ro

Phần lớn bài đăng hiện ngay. Máy chủ chấm mỗi bài khi đăng và khi sửa (`server/src/services/moderationService.js`); bài dính ít nhất một dấu hiệu dưới đây vào **hàng chờ duyệt**:

| Dấu hiệu | Ví dụ |
| --- | --- |
| Bác sĩ chưa xác minh trong danh bạ | Người viết đề xuất bác sĩ mới |
| Bài đầu tiên của người viết | Tài khoản chưa có bài nào được đăng |
| Có số điện thoại, email, dãy 12 số, đường link | "gọi 0912…", "www…" |
| Từ ngữ xúc phạm, cáo buộc nghiêm trọng | "lừa đảo", "phong bì", "tắc trách"… |
| Nội dung quá ngắn, chấm 1–2 sao mà kể quá ngắn | |
| Viết lại về cùng bác sĩ trong 30 ngày, đăng từ 5 bài trong 24 giờ | |

Bài chờ duyệt chỉ người viết và quản trị viên thấy, chưa nhận thích / bình luận và chưa tính vào điểm bác sĩ hay bảng xếp hạng. Luật chỉ giữ bài lại, không tự từ chối: quản trị viên quyết định ở **Quản trị → Duyệt bài** (Duyệt / Từ chối kèm lý do / duyệt hàng loạt). Người viết nhận thông báo kết quả và thấy trạng thái ngay trên bài ở trang cá nhân; bài bị từ chối sửa lại là tự gửi duyệt lại. Bài đã đăng mà sửa thêm dấu hiệu mới (vd. chèn số điện thoại) sẽ quay về hàng chờ.

Bài bị từ `REPORT_HIDE_THRESHOLD` báo cáo đang mở trở lên tự **tạm ẩn** và nằm ở tab Tạm ẩn; quản trị viên hiện lại (đóng báo cáo) hoặc từ chối bài. Đặt `MODERATION_MODE='all'` để mọi bài đánh giá đều chờ duyệt (bài thảo luận vẫn theo luật rủi ro). Bài có từ trước khi có tính năng này coi như đã đăng, không cần migrate.

### AI hỗ trợ duyệt và trợ lý (RAG, miễn phí với Gemini hoặc Ollama)

Bài bị giữ lại được phân tích nền: máy chủ truy xuất các mục quy tắc cộng đồng và các quyết định duyệt trước đây liên quan nhất (hybrid search: embedding + Atlas Vector Search kết hợp BM25 theo từ khoá, rồi re-rank bằng model nhỏ), kèm hồ sơ bác sĩ, thống kê người viết và cờ của hệ thống luật, rồi gửi cho model ngôn ngữ. Kết quả chỉ dùng ở phía máy chủ, trang Duyệt bài không hiển thị gợi ý của AI. Với `LLM_REVIEW=all`, bài đã đăng mà AI đánh giá rủi ro cao được đưa lại vào hàng chờ với nhãn "Nội dung cần xem lại". AI không tự từ chối bài. Số điện thoại, email, số giấy tờ được che trước khi gửi đi.

Trang **Trợ lý** dùng chung lớp này: trả lời cách dùng trang (cả tài khoản bác sĩ), bác sĩ trong danh bạ (điểm, số lượt chấm, đã xác minh chưa, trải nghiệm công khai), các bài đánh giá / thảo luận đã đăng (bài mới nhất, số bài, phản hồi của bác sĩ) và vì sao bài của chính người hỏi chưa hiện; câu cấp cứu / hỏi thuốc vẫn trả lời bằng luật cố định, AI lỗi thì quay về bộ câu hỏi thường gặp. Bài viết tự vào kho tri thức vài giây sau khi đổi; trang **Quản trị → Kho tri thức** cho xem kho và có nút cập nhật ngay.

Chọn nhà cung cấp bằng `LLM_PROVIDER`: `gemini` (key miễn phí ở Google AI Studio, không bật thanh toán thì không mất phí), `ollama` (chạy model trên máy, không cần key, dữ liệu không rời máy) hoặc `openai` (trả phí).

Hướng dẫn cài đặt đầy đủ: [docs/RAG.md](docs/RAG.md). Tóm tắt:

```bash
cd server
# điền GEMINI_API_KEY (miễn phí) hoặc LLM_PROVIDER='ollama' trong .env
npm run rag:setup     # tạo index Atlas Vector Search (MongoDB cục bộ: đặt RAG_VECTOR_SEARCH='local', bỏ qua)
npm run rag:index     # nạp quy tắc + án lệ vào kho tri thức
npm run rag:review -- --title="Khám tim" --content="..." --rating=1   # thử, không ghi DB
npm run rag:eval      # đo chất lượng trên golden dataset 69 câu (không ghi DB)
```

Cấu hình truy xuất được chọn bằng benchmark trên dữ liệu của dự án; kết quả và cách đo ở [docs/RAG_EVAL.md](docs/RAG_EVAL.md).

### Danh bạ bác sĩ Hà Nội

Mỗi bài đánh giá gắn với một bác sĩ trong danh bạ. Danh bạ được **đồng bộ từ danh bạ công khai của Hello Bacsi** (`hellobacsi.com/care/ha-noi/bac-si`), ghi thẳng vào MongoDB.

Mỗi hồ sơ lưu họ tên, học hàm, chuyên khoa, nơi làm việc, đường dẫn về hồ sơ gốc và **đường dẫn ảnh** của bác sĩ. Ảnh vẫn nằm trên máy chủ ảnh của Hello Bacsi, diễn đàn không tải ảnh về. Không lưu tiểu sử, giá khám. Chuyên khoa lưu hai dạng: một trong các khoa của diễn đàn (để lọc bài) và tên khoa đúng như Hello Bacsi ghi (để hiển thị, vd. "Ung thư - Ung bướu"). Đồng bộ lại nhiều lần không tạo bản trùng, không xoá bác sĩ; hồ sơ quản trị viên đã sửa tay không bị ghi đè.

Trước đây danh bạ còn lấy từ trang của Bệnh viện Tâm Anh và Vinmec. `npm run prune:sources` xoá hẳn những bác sĩ đó. Bài đã viết về họ vẫn giữ nguyên tên bác sĩ và nơi khám, chỉ không còn liên kết tới hồ sơ.

Quản trị viên chạy đồng bộ ở **Quản trị → Danh bạ → Nguồn dữ liệu**, hoặc bằng lệnh:

```bash
cd server
npm run sync:directory                    # đồng bộ từ Hello Bacsi (kèm ảnh)
npm run sync:directory -- --dry-run       # chỉ xem sẽ làm gì
npm run prune:sources -- --dry-run        # xem sẽ xoá những bác sĩ nào của nguồn đã gỡ
npm run prune:sources                     # xoá thật
```

Thêm nguồn mới: viết một adapter trong `server/src/crawlers/sources/` (trả về họ tên, học hàm, chuyên khoa, cơ sở, đường dẫn hồ sơ, ảnh) rồi khai báo ở `server/src/crawlers/index.js`.

### Tài khoản bác sĩ

Mỗi bác sĩ đã xác minh trong danh bạ có sẵn một tài khoản riêng, do hệ thống tự tạo. Không cần xin hay duyệt.

- **Khi nào tạo:** lúc máy chủ khởi động, sau mỗi lần đồng bộ danh bạ, và khi quản trị viên thêm, xác minh hoặc gộp bác sĩ. Bác sĩ nào chưa có tài khoản thì được tạo thêm, chạy lại nhiều lần cũng không tạo trùng.
- **Tên đăng nhập:** `bs.` + họ tên bỏ dấu, ví dụ `bs.nguyenvanan`. Trùng tên thì thêm số: `bs.nguyenvanan2`.
- **Mật khẩu tạm:** dạng `xxxx-xxxx-xxxx`. Quản trị viên xem ở **Quản trị → Danh bạ → Tài khoản bác sĩ** để trao cho bác sĩ. Trang này có tìm kiếm, nút chép, tải danh sách CSV và nút **Cấp lại mật khẩu** khi bác sĩ quên.
- **Đăng nhập:** hộp đăng nhập → **Bạn là bác sĩ?** → tên đăng nhập và mật khẩu. Máy chủ kiểm tra mật khẩu (băm scrypt, giới hạn số lần nhập sai) rồi cấp Firebase custom token. Vì vậy quyền, thông báo và socket chạy như tài khoản Google.
- **Đổi mật khẩu:** bác sĩ được nhắc đổi mật khẩu tạm ở `/bac-si`. Đổi xong thì mật khẩu tạm bị xoá và quản trị viên không còn thấy.

Trang `/bac-si` là trang của bác sĩ: đổi ảnh, đổi mật khẩu, xem điểm và các bài đánh giá về mình. Bác sĩ được báo mỗi khi có bài đánh giá mới về mình. Bác sĩ không viết bài đánh giá để tránh xung đột lợi ích; bài sai sự thật thì báo cáo như mọi người.

Ảnh bác sĩ tự tải lên lưu ở `ownPhotoUrl` và hiện thay ảnh Hello Bacsi trên mọi bài đánh giá về họ. Chỉ nhận ảnh trên kho ảnh Cloudinary của diễn đàn. Đồng bộ danh bạ không ghi đè ảnh này. Quản trị viên gỡ được ảnh không phù hợp.

Xoá hồ sơ hoặc gộp vào hồ sơ đã có tài khoản thì tài khoản của hồ sơ đó bị gỡ và không đăng nhập được nữa. Tên trên các bình luận cũ vẫn giữ.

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
│       ├── crawlers/       # Đồng bộ danh bạ bác sĩ từ nguồn công khai (mỗi nguồn một adapter)
│       ├── middlewares/    # Xác thực Firebase, kiểm tra quyền quản trị, khoá tài khoản
│       ├── models/         # Truy vấn MongoDB theo từng collection
│       ├── routes/v1/      # Định tuyến /v1/*
│       ├── scripts/        # Lệnh bảo trì: migrate:directory, sync:directory, prune:outside-hanoi
│       ├── services/       # Thông báo thời gian thực, danh bạ, đồng bộ danh bạ, duyệt bài theo rủi ro
│       ├── rag/            # Lớp AI hỗ trợ duyệt: embedding, kho vector, truy xuất, gọi model (Gemini / Ollama / OpenAI), hàng đợi
│       └── sockets/        # Phòng socket theo người dùng và phòng quản trị
├── docs/screenshots/       # Ảnh dùng trong README
├── DESIGN.md               # Hệ thiết kế giao diện
└── PRODUCT.md              # Mô tả sản phẩm, người dùng, nguyên tắc nội dung
```

## Chạy bằng Docker (máy nào cũng chạy được)

Cần Docker, file `server/.env` và `server/src/config/serviceAccount.json`, rồi:

```bash
docker compose up -d --build   # mở http://localhost:8080
```

Hướng dẫn đầy đủ (Atlas, Firebase, MongoDB chạy trong Docker, chép image sang máy khác): [docs/DOCKER.md](docs/DOCKER.md).

Triển khai thật: lên **Railway** (client + server, HTTPS sẵn) theo [docs/RAILWAY.md](docs/RAILWAY.md), hoặc lên VPS bằng Docker + Caddy theo [docs/DOCKER.md](docs/DOCKER.md) mục 6.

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
| `MODERATION_MODE` | Tuỳ chọn. `risk` (mặc định): chỉ giữ bài có dấu hiệu rủi ro; `all`: mọi bài đánh giá chờ duyệt |
| `REPORT_HIDE_THRESHOLD` | Tuỳ chọn. Số báo cáo đang mở khiến bài tự tạm ẩn, mặc định `3` |
| `LLM_PROVIDER`, `GEMINI_API_KEY`, `OLLAMA_HOST`, `OPENAI_API_KEY`, `LLM_MODEL`, `LLM_REVIEW`, `RAG_*` | Tuỳ chọn. Lớp AI hỗ trợ duyệt, xem [docs/RAG.md](docs/RAG.md). Chưa cấu hình nhà cung cấp thì lớp này tắt |
| `FIREBASE_ADMIN_KEY_PATH` | Tuỳ chọn. Đường dẫn file service account, mặc định `src/config/serviceAccount.json` |
| `TRUST_PROXY` | Tuỳ chọn. Số lớp proxy đứng trước server (Docker đặt sẵn `1`). Để trống khi chạy trực tiếp |
| `FIREBASE_SERVICE_ACCOUNT` | Tuỳ chọn. Key Firebase Admin dạng JSON hoặc base64, thay cho file `serviceAccount.json` (Railway, Render) |
| `PORT` | Tuỳ chọn. Nền tảng cấp cổng (Railway, Render): ưu tiên hơn `APP_PORT` |

> File service account là khoá bí mật: không đưa lên Git.

### 2. Giao diện

```bash
cd client
npm install
cp .env.example .env      # VITE_SERVER_URL=http://localhost:8017
npm run dev               # mở http://localhost:5173
```

Chạy bản production (đã build, nhanh hơn, giống khi triển khai):

```bash
cd server && npm run production    # build rồi chạy, http://localhost:8017
cd client && npm run production    # build rồi mở http://localhost:4173
```

Client không có máy chủ riêng: `npm run production` build ra `client/dist` rồi dùng `vite preview` để phục vụ. Muốn chạy lại bản đã build mà không build lại thì dùng `npm start`. Sửa code thì phải chạy lại `npm run production` mới thấy thay đổi.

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
- Dữ liệu danh bạ lấy từ trang công khai của bệnh viện và Hello Bacsi, chỉ dùng cho đồ án học phần, phi thương mại; bản quyền nội dung gốc thuộc các đơn vị đó.
- Không đăng số điện thoại, số CCCD hay hồ sơ bệnh án lên diễn đàn hoặc trong yêu cầu liên hệ.
