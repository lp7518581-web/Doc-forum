# Lớp AI hỗ trợ duyệt bài (RAG + model ngôn ngữ, dùng miễn phí được)

Giai đoạn 3 của Doc Forum. Khi một bài bị hệ thống luật giữ lại (giai đoạn 2), máy chủ gửi bài cùng toàn bộ ngữ cảnh liên quan cho một model ngôn ngữ. Model trả về một **gợi ý** cho quản trị viên: nên duyệt hay từ chối, vì sao, đoạn nào có vấn đề, dựa trên quy tắc nào và quyết định nào trước đây. **AI không bao giờ tự từ chối bài.** Quản trị viên luôn là người bấm Duyệt hoặc Từ chối.

Chưa cấu hình nhà cung cấp model thì lớp này tự tắt; diễn đàn và hàng chờ duyệt theo luật vẫn chạy bình thường.

**Chọn một trong ba nhà cung cấp** (biến `LLM_PROVIDER`):

| | `gemini` (khuyên dùng) | `ollama` | `openai` |
| --- | --- | --- | --- |
| Chi phí | **0 đồng** (gói miễn phí của Google AI Studio) | **0 đồng** (chạy trên máy bạn) | Trả theo token |
| Cần gì | Tài khoản Google, một API key | Cài Ollama, tải model (khoảng 4,5 GB), RAM từ 8 GB | Thẻ thanh toán, nạp trước |
| Tốc độ | Vài giây mỗi bài | Máy không có GPU: khoảng 30 giây đến vài phút mỗi bài | Vài giây |
| Giới hạn | Số yêu cầu mỗi phút / ngày (vượt thì báo lỗi 429, chờ rồi thử lại, **không tính tiền**) | Không giới hạn | Theo hạn mức tài khoản |
| Dữ liệu | Gói miễn phí: Google có thể dùng nội dung gửi lên để cải thiện sản phẩm | Không rời khỏi máy | Không dùng để huấn luyện (API) |
| Model mặc định | `gemini-3.6-flash`, re-rank `gemini-3.5-flash-lite` (quá tải thì `gemini-3.1-flash-lite`), embedding `gemini-embedding-001` (3072 chiều) | `gemma3:4b`, embedding `bge-m3` (1024 chiều) | `gpt-6-luna`, embedding `text-embedding-3-small` (1536 chiều) |

Cả ba đều gọi qua thư viện `openai` theo giao thức kiểu OpenAI (Gemini và Ollama có endpoint tương thích), nên phần RAG phía sau giống hệt nhau.

## 1. Cách hoạt động

```
Bài mới / bài sửa / bài bị báo cáo
        │  (hệ thống luật giữ lại → status = pending | hidden)
        ▼
Hàng đợi nền (src/rag/queue.js) ── người viết không phải chờ
        │
        ▼
1. TRUY XUẤT (Retrieve) — src/rag/retrieve.js, dùng chung cho duyệt bài và trợ lý
   ├─ Hybrid search, chạy song song:
   │    • vector: embedding của bài → Atlas Vector Search ($vectorSearch) hoặc cosine cục bộ
   │    • từ khoá: BM25 trên chính kho đó (bỏ dấu, tách âm tiết + cặp âm tiết, gõ không dấu vẫn khớp)
   │    gộp hai bảng xếp hạng bằng Reciprocal Rank Fusion (k = 60)
   ├─ Gom đoạn con về mục cha (tìm bằng đoạn nhỏ, đưa cả mục cho model)
   ├─ Re-rank: model nhỏ (Gemini: gemini-3.5-flash-lite) chấm lại mức liên quan 0–3 của 8 ứng viên đầu
   │    → 5 mục quy tắc (kind = rule) + 4 án lệ (kind = precedent); QT-12 luôn có
   └─ Có cấu trúc (đọc thẳng MongoDB):
        hồ sơ bác sĩ (đã xác minh? nguồn nào?), thống kê người viết, cờ của hệ thống luật
        │
        ▼
2. BỔ SUNG (Augment): ghép mọi ngữ cảnh + bài viết (đã che số điện thoại, email, số giấy tờ)
        │
        ▼
3. SINH (Generate): Gemini / Ollama (Chat Completions) hoặc OpenAI (Responses API),
   Structured Outputs với JSON schema chặt
        │  → recommendation, risk, reasonCode, summary, issues[], authorMessage, citedRuleIds, citedPrecedentIds
        ▼
Kiểm tra: bỏ trích dẫn trỏ tới đoạn không có trong ngữ cảnh, chuẩn hoá lý do
        │
        ▼
Lưu post.moderation.ai → trang Quản trị → Duyệt bài hiện "Gợi ý của AI" (cập nhật thời gian thực)

Quản trị viên Duyệt / Từ chối  ──►  quyết định đó thành ÁN LỆ mới trong kho (AI học theo cách bạn quyết định)
```

**Kho tri thức** gồm hai loại đoạn:

| Loại | Lấy từ đâu | Khi nào cập nhật |
| --- | --- | --- |
| Quy tắc (`rule`) | `server/src/rag/knowledge/guidelines.md`, parse bằng `marked` (lexer Markdown): mỗi mục `## [QT-xx]` là một mục, chia đoạn theo `RAG_CHUNKING` | Chạy `npm run rag:index` (hoặc nút **Nạp lại toàn bộ** ở Quản trị → Kho tri thức) sau khi sửa file |
| Án lệ (`precedent`) | Mỗi lần quản trị viên duyệt / từ chối một bài bị giữ | Tự động; `npm run rag:index` nạp lại các quyết định cũ |

## 2. Lấy quyền dùng model (chọn một cách)

### Cách A: Gemini miễn phí (khuyên dùng)

1. Vào https://aistudio.google.com, đăng nhập bằng tài khoản Google.
2. Bấm **Get API key → Create API key**. Google tự tạo một project cho key này.
3. Sao chép key.
4. **Không bấm "Set up billing" / "Upgrade"** cho project đó. Project không gắn thanh toán thì chỉ dùng được gói miễn phí: hết hạn mức thì Google trả lỗi 429, không bao giờ trừ tiền.

> Key là bí mật: chỉ để trong `server/.env` (file này không đưa lên Git). Lộ key thì vào AI Studio xoá key đó và tạo key mới.

Model miễn phí thay đổi theo thời gian. Xem danh sách model và hạn mức miễn phí hiện hành trong AI Studio (mục **Rate limits**) và trang giá https://ai.google.dev/gemini-api/docs/pricing; muốn đổi model thì sửa `LLM_MODEL`.

### Cách B: Ollama chạy trên máy (không cần key, không gửi dữ liệu ra ngoài)

1. Tải và cài Ollama cho Windows / macOS / Linux tại https://ollama.com/download. Sau khi cài, Ollama chạy nền ở `http://localhost:11434`.
2. Tải hai model (một lần, khoảng 4,5 GB):

```bash
ollama pull gemma3:4b    # model chat, hiểu tiếng Việt khá
ollama pull bge-m3       # model embedding đa ngôn ngữ, 1024 chiều
```

3. Thử: `ollama run gemma3:4b "Xin chào"` có trả lời là được.

Máy mạnh (RAM từ 16 GB hoặc có GPU) có thể dùng model lớn hơn để gợi ý chính xác hơn, ví dụ `ollama pull qwen3:8b` rồi đặt `LLM_MODEL='qwen3:8b'`.

### Cách C: OpenAI (trả phí)

API của OpenAI tính phí riêng, gói ChatGPT Plus không bao gồm API. Tạo key ở https://platform.openai.com/api-keys sau khi nạp tiền trả trước (**Settings → Billing**) và nên đặt giới hạn chi tiêu (**Settings → Limits**).

## 3. Cài đặt

### Bước 1: Cài thư viện

Thư viện `openai` (dùng chung cho cả ba nhà cung cấp) đã có trong `server/package.json`:

```bash
cd server
npm install
```

### Bước 2: Cấu hình `server/.env`

Gemini miễn phí:

```env
LLM_PROVIDER='gemini'
GEMINI_API_KEY='...'                         # key vừa tạo ở AI Studio
LLM_REVIEW='pending'                         # off | pending | all
RAG_VECTOR_SEARCH='auto'                     # auto | atlas | local
```

Hoặc Ollama trên máy:

```env
LLM_PROVIDER='ollama'
# OLLAMA_HOST='http://localhost:11434'       # đổi nếu Ollama chạy ở máy khác
LLM_REVIEW='pending'
RAG_VECTOR_SEARCH='auto'
```

Hoặc OpenAI: `LLM_PROVIDER='openai'` và `OPENAI_API_KEY='sk-...'`.

| Biến | Ý nghĩa |
| --- | --- |
| `LLM_PROVIDER` | `gemini`, `ollama` hoặc `openai`. Bỏ trống: có `GEMINI_API_KEY` thì dùng gemini, chỉ có `OPENAI_API_KEY` thì dùng openai |
| `LLM_MODEL`, `LLM_EMBED_MODEL` | Đổi model chat / embedding (để trống = mặc định trong bảng ở đầu trang) |
| `RAG_EMBED_DIMENSIONS` | Số chiều vector, để trống = theo model embedding mặc định. Dùng model embedding khác thì đặt đúng số chiều của nó; sai số chiều thì `rag:index` báo con số đúng |
| `LLM_REVIEW` | `off`: tắt AI. `pending` (mặc định): chỉ phân tích bài bị luật giữ lại hoặc tạm ẩn, gọi model ít nhất. `all`: phân tích cả bài đăng ngay; bài AI đánh giá rủi ro cao bị **giữ lại** vào hàng chờ (không bị xoá hay từ chối) |
| `RAG_VECTOR_SEARCH` | `auto`: thử Atlas Vector Search, lỗi thì tự tính cosine trong ứng dụng. `atlas`: bắt buộc Atlas. `local`: luôn tính cục bộ (MongoDB cài trên máy) |
| `LLM_CONCURRENCY`, `LLM_TIMEOUT_MS` | Số bài phân tích cùng lúc (gemini / ollama mặc định 1) và thời gian chờ tối đa mỗi lần gọi |

Với gói miễn phí nên giữ `LLM_REVIEW='pending'`: chỉ bài bị giữ mới gọi model, nằm gọn trong hạn mức hằng ngày.

### Bước 3: Tạo index vector

**Nếu dùng MongoDB Atlas** (cụm M0 miễn phí cũng có Vector Search):

```bash
npm run rag:setup
```

Lệnh tạo collection `rag_chunks` và index `rag_vector_index` (số chiều theo nhà cung cấp, cosine, lọc theo `kind`, `sourceId`, `embedModel`), rồi chờ index sẵn sàng. Đổi nhà cung cấp sau này thì chạy lại lệnh này: index được cập nhật theo số chiều mới.

Nếu tài khoản database không có quyền tạo search index, tạo bằng giao diện Atlas:
1. `npm run rag:setup -- --print` để in định nghĩa index.
2. Atlas → Database → cụm của bạn → **Atlas Search** → **Create Search Index** → **Atlas Vector Search – JSON Editor**.
3. Chọn database trong `DATABASE_NAME`, collection `rag_chunks`, đặt tên `rag_vector_index`, dán phần `definition` (ví dụ dưới là của Gemini, 3072 chiều; Ollama `bge-m3` là 1024, OpenAI là 1536):

```json
{
  "fields": [
    { "type": "vector", "path": "embedding", "numDimensions": 3072, "similarity": "cosine" },
    { "type": "filter", "path": "kind" },
    { "type": "filter", "path": "sourceId" },
    { "type": "filter", "path": "embedModel" }
  ]
}
```

**Nếu dùng MongoDB cài trên máy:** bỏ qua bước này, đặt `RAG_VECTOR_SEARCH='local'`. Kho chỉ vài trăm đến vài nghìn đoạn nên tính trong ứng dụng vẫn nhanh.

### Bước 4: Nạp kho tri thức

```bash
npm run rag:index
```

Tính embedding cho 12 mục quy tắc và các quyết định duyệt đã có. Chạy lại bao nhiêu lần cũng được: đoạn không đổi thì không tính lại (không tốn hạn mức). Đổi nhà cung cấp / model embedding thì lệnh này tự tính lại toàn bộ và xoá vector của model cũ (vector của hai model khác nhau không so được với nhau).

### Bước 5: Thử trước khi chạy thật

```bash
# Thử với một bài tự gõ (không ghi gì vào DB)
npm run rag:review -- --title="Khám tim" --content="Bác sĩ lừa đảo, ai cần thì gọi 0912345678" --rating=1

# Thử với một bài có sẵn, in cả đầu vào gửi cho model
npm run rag:review -- --post=<id bài> --show-input
```

Kết quả in ra: model đã dùng, số token, các quy tắc / án lệ truy xuất được (kèm điểm tương đồng) và gợi ý JSON.

### Bước 6: Chạy máy chủ

```bash
npm run dev
```

Vào **Quản trị → Duyệt bài**. Dải trên cùng ghi "AI hỗ trợ duyệt đang bật", nhà cung cấp và model, số quy tắc / án lệ trong kho và kiểu tìm kiếm vector. Mỗi bài trong hàng chờ có khung **Gợi ý của AI**. Bấm **Từ chối** thì lý do và lời nhắn cho người viết đã điền sẵn theo gợi ý; đọc lại và sửa trước khi gửi.

Các bài đang chờ từ trước khi bật AI: khởi động lại máy chủ là AI tự phân tích (tối đa 200 bài mỗi lần), hoặc bấm "Nhờ AI phân tích" trên từng bài.

## 3b. Trợ lý AI (trang Trợ lý)

Trang **Trợ lý** (`/tro-ly`) dùng chung nhà cung cấp model và kho vector ở trên. Đã cấu hình model là trợ lý tự bật (tắt bằng `ASSISTANT_AI='off'`).

```
Câu hỏi (+ tối đa 6 lượt trước, đã che số điện thoại / email / số giấy tờ)
   │
   ├─ Luật cố định chạy trước, KHÔNG gọi AI: dấu hiệu cấp cứu → gọi 115; hỏi chẩn đoán / thuốc → từ chối tư vấn; chào hỏi
   ▼
TRUY XUẤT
   ├─ Hybrid search + re-rank: 5 mục hướng dẫn dùng trang (kind = guide) / quy tắc (kind = rule)
   ├─ Trải nghiệm cộng đồng (khi hỏi về trải nghiệm, bác sĩ, bệnh viện, khoa): 3 bài công khai liên quan (kind = post)
   └─ Đọc thẳng MongoDB lúc hỏi (luôn là số mới nhất):
        bác sĩ được nhắc tới (tên sau "bác sĩ"/"BS", bệnh viện, chuyên khoa) → điểm, số lượt chấm,
        đã / chưa xác minh, 2 trải nghiệm công khai gần nhất (bài chờ duyệt không bao giờ vào ngữ cảnh)
        bảng xếp hạng (khi hỏi "xếp hạng", "nhiều nhất", "cao nhất"…) → bài được thích nhiều, bác sĩ điểm cao, người kể tích cực
        bài của chính người hỏi (chỉ khi đã đăng nhập và hỏi về bài mình) → trạng thái, lý do bị giữ / từ chối
   ▼
SINH: model trả JSON { answer, linkIds, suggestions, handoff, sourceIds }
   ▼
Kiểm tra: chỉ giữ đường dẫn và căn cứ có trong ngữ cảnh → giao diện hiện "Trả lời bởi AI · dựa trên …"
AI lỗi / hết hạn mức / quá 30 giây → tự trả lời theo bộ câu hỏi thường gặp như trước
```

### Dữ liệu luôn mới

| Dữ liệu | Trợ lý lấy thế nào | Khi dữ liệu đổi |
| --- | --- | --- |
| Điểm, số lượt chấm, trạng thái xác minh, khoa theo Hello Bacsi (`specialtyLabels`), có tài khoản bác sĩ hay chưa, số bài bác sĩ đã phản hồi | Đọc MongoDB lúc hỏi | Có ngay |
| Bảng xếp hạng (lượt thích, điểm, số bài của người kể; tên hiển thị) | Đọc MongoDB lúc hỏi (cùng truy vấn với cột phải Bảng tin) | Có ngay |
| Bài của chính người hỏi | Đọc MongoDB lúc hỏi | Có ngay |
| Bài viết công khai (trải nghiệm cộng đồng) | Kho vector `rag_chunks`, `kind = post` | Đăng / sửa / duyệt / từ chối / tạm ẩn / xoá bài, đổi tên hay gộp bác sĩ → kho tự cập nhật sau khoảng 2 giây (`src/rag/postIndex.js`). Ngoài ra máy chủ đối chiếu toàn bộ lúc khởi động và mỗi `RAG_POST_SYNC_MINUTES` phút (mặc định 30) để bắt thay đổi đi đường khác. Chỉ bài có nội dung đổi mới tính lại embedding |
| Hướng dẫn, quy tắc | Kho vector | Sửa file rồi `npm run rag:index` / nút **Nạp lại toàn bộ** ở Quản trị → Kho tri thức |
| Số bài công khai, bài mới đăng (hỏi "mới nhất", "gần đây", "bao nhiêu bài") | Đọc MongoDB lúc hỏi (`recentPostsContext` trong `src/rag/assistant.js`), lọc theo bác sĩ / bệnh viện / khoa nếu câu hỏi nhắc tới | Có ngay |

Mỗi bài trong kho kèm tối đa 3 **phản hồi của tài khoản bác sĩ** (mới nhất trước, đã che thông tin cá nhân, ghi rõ là chính bác sĩ được đánh giá hay một bác sĩ khác). Bác sĩ bình luận hoặc trả lời → kho tự cập nhật bài đó. Bình luận của người thường không đưa vào kho.

**Trang Quản trị → Kho tri thức** (`/admin/tri-thuc`, API `GET /v1/admin/knowledge`, `POST /v1/admin/knowledge/sync { scope }`): số đoạn trong kho so với dữ liệu gốc (cảnh báo khi lệch), lần đồng bộ tự động gần nhất, các bài vừa vào kho, và hai nút:

- **Đồng bộ bài viết** (`scope: 'posts'`): đối chiếu mọi bài công khai với kho ngay, chỉ bài mới / sửa mới tính lại embedding.
- **Nạp lại toàn bộ** (`scope: 'all'`): quy tắc, mục hướng dẫn, án lệ, rồi bài viết.

Việc cập nhật chạy nền trong máy chủ (`src/rag/knowledgeJob.js`), trang hỏi lại trạng thái mỗi 3 giây; mỗi lúc chỉ một lần chạy (bấm lần nữa → 409). Bình thường không cần bấm vì bài viết đã tự đồng bộ.

Bài trong kho chỉ gồm bài **đang công khai**, đã che số điện thoại / email / số giấy tờ và **không ghi tên người viết**; bài chờ duyệt, bị từ chối, tạm ẩn bị gỡ ngay. Tắt phần bài viết bằng `RAG_INDEX_POSTS='off'`. Trang Quản trị → Duyệt bài (`GET /v1/admin/moderation/ai`, trường `posts`) cho biết lần đồng bộ gần nhất và lỗi nếu có.

- Mục hướng dẫn được lập chỉ mục tự động ở câu hỏi đầu tiên sau khi bật máy chủ, và bằng `npm run rag:index` / nút **Nạp lại toàn bộ** ở Quản trị → Kho tri thức. Sửa nội dung trong `siteGuide.js` rồi chạy lại lệnh đó.
- Mỗi câu hỏi tốn 1 lần embedding + 1 lần re-rank (model nhỏ) + 1 lần gọi model (Gemini miễn phí: không mất phí, chỉ tính vào hạn mức). Mỗi IP hỏi tối đa 30 câu / 10 phút.
- `ASSISTANT_TIMEOUT_MS`: thời gian chờ tối đa (mặc định 30 giây, Ollama 3 phút).

## 4. Quyền riêng tư

- Trước khi gửi, máy chủ thay số điện thoại, email, dãy 9 / 12 số bằng nhãn `[SỐ_ĐIỆN_THOẠI]`, `[EMAIL]`, `[SỐ_GIẤY_TỜ]` (`src/rag/redact.js`). Án lệ lưu trong kho cũng đã che.
- Không gửi tên, email hay id người viết; chỉ gửi tuổi tài khoản và số bài đã đăng / bị từ chối.
- **Ollama**: nội dung không rời khỏi máy chạy Ollama.
- **Gemini gói miễn phí**: theo điều khoản của Google, nội dung gửi lên gói miễn phí có thể được dùng để cải thiện sản phẩm của Google (gói trả phí thì không). Bài viết trên diễn đàn vốn công khai và đã được che thông tin cá nhân như trên, nhưng nếu đưa diễn đàn ra dùng thật nên ghi điều này trong điều khoản, hoặc chuyển sang Ollama.
- **OpenAI**: gọi API với `store: false` để OpenAI không lưu hội thoại phía họ; dữ liệu gửi qua API không được dùng để huấn luyện model trừ khi bạn chủ động đồng ý.

## 5. Chống AI trả lời sai

- **Chỉ trả lời từ ngữ cảnh**: lời dặn của cả lớp duyệt bài lẫn trợ lý ghi rõ "chỉ dùng thông tin trong ngữ cảnh, không suy đoán, không dùng hiểu biết bên ngoài"; ngữ cảnh không đủ thì trợ lý nói chưa có thông tin và đề nghị chuyển quản trị viên.
- **Đo được**: golden dataset 69 câu và `npm run rag:eval` đo context precision / recall, faithfulness, answer relevancy; kết quả ở [RAG_EVAL.md](RAG_EVAL.md).
- **Structured Outputs**: yêu cầu model trả JSON đúng schema. Nhà cung cấp / model nào không nhận `json_schema` thì tự chuyển sang JSON mode kèm schema trong lời dặn; giá trị sai (model nhỏ hay gặp) được chuẩn hoá về “cần xem kỹ”.
- **Chỉ trích dẫn cái đã thấy**: mã quy tắc / án lệ không có trong ngữ cảnh bị loại bỏ trước khi lưu.
- **Chống chèn lệnh**: bài viết được bọc trong `<bai_viet>…</bai_viet>`; lời dặn hệ thống yêu cầu coi đó là dữ liệu, không làm theo chỉ dẫn bên trong.
- **Người quyết định cuối**: AI chỉ gợi ý; chế độ `all` cũng chỉ được giữ bài lại, không được từ chối.
- **Lỗi mạng / hết hạn mức**: bài ghi trạng thái lỗi, nút "Thử lại" trên trang duyệt; mọi chức năng khác không bị ảnh hưởng.

## 6. Chi phí và đổi model

- **Gemini miễn phí / Ollama: 0 đồng.** Mỗi lần phân tích là một lần embedding và một lần gọi model chat (khoảng 3.000–5.000 token vào, vài trăm token ra). Gemini gói miễn phí giới hạn số lần gọi theo phút **và theo ngày, riêng cho từng model** (ví dụ `gemini-4-hydrogen` chỉ 20 lần / ngày, vì vậy không dùng làm mặc định); xem hạn mức hiện hành ở https://aistudio.google.com/rate-limit. Hết hạn mức của model chính thì máy chủ **tự chuyển sang model dự phòng** (`LLM_FALLBACK_MODELS`, mặc định `gemini-3.5-flash-lite`, hạn mức lớn hơn nhiều) và bỏ qua model chính tới khi Google cấp lại hạn mức; câu trả lời / gợi ý vẫn có, chỉ do model nhỏ hơn viết. Hàng đợi phân tích lần lượt từng bài và tự thử lại khi gặp 429.
- **OpenAI**: tính theo token, xem https://platform.openai.com/docs/pricing.
- Chế độ `pending` chỉ gọi AI cho bài bị giữ, thường là phần nhỏ trong tổng số bài.
- Đổi model chat: sửa `LLM_MODEL` rồi khởi động lại máy chủ, không cần index lại.
- Đổi nhà cung cấp hoặc model embedding: sửa `.env`, chạy `npm run rag:setup` (nếu dùng Atlas) rồi `npm run rag:index`.

## 7. Sửa quy tắc, thêm tri thức

- Sửa / thêm mục trong `server/src/rag/knowledge/guidelines.md`, đặt tiêu đề dạng `## [QT-13] Tên mục`. Giữ nguyên mã của mục cũ.
- Chạy `npm run rag:index -- --rules` hoặc bấm nút **Nạp lại toàn bộ** ở Quản trị → Kho tri thức.
- Mục `QT-12` (cách đưa ra khuyến nghị) luôn được đưa vào ngữ cảnh, không cần truy xuất.

## 8. Xử lý sự cố

| Hiện tượng | Cách xử lý |
| --- | --- |
| Trang duyệt ghi "AI hỗ trợ duyệt đang tắt" | Chưa có `GEMINI_API_KEY`, chưa đặt `LLM_PROVIDER='ollama'` (hoặc chưa có `OPENAI_API_KEY`), hoặc `LLM_REVIEW='off'`. Sửa `.env` rồi khởi động lại máy chủ |
| "Kho tri thức còn trống" | Chạy `npm run rag:index` hoặc bấm nút **Nạp lại toàn bộ** ở Quản trị → Kho tri thức |
| Gợi ý báo lỗi `400` / `401` / `403` | Key sai hoặc đã bị xoá. Gemini: tạo lại key trong AI Studio |
| Log `… đang quá tải (503), chuyển sang …` | Google báo model đang quá tải ("high demand"), thường hết sau ít phút. Lời gọi chuyển ngay sang model dự phòng, model quá tải bị bỏ qua 30 giây rồi thử lại |
| Log `RAG rerank lỗi, giữ thứ tự cũ: 503 …` | Cả model re-rank lẫn model dự phòng (`LLM_RERANK_FALLBACK_MODELS`) đều quá tải: câu trả lời vẫn có, chỉ dùng thứ tự hybrid chưa re-rank (Hit@1 85% thay vì 96%) |
| Log `… hết hạn mức ngày, chuyển sang model dự phòng` | Bình thường với gói miễn phí: model chính dùng hết lượt trong ngày, các lần gọi sau dùng model dự phòng tới khi Google cấp lại |
| Gợi ý báo lỗi `429` | Gemini miễn phí: cả model chính lẫn model dự phòng đều hết hạn mức phút / ngày, chờ rồi bấm "Thử lại" (không mất tiền). OpenAI: hết tiền hoặc gọi quá nhanh |
| Lỗi `model not found` / `404` | Tên `LLM_MODEL` sai hoặc model đã ngừng. Gemini: xem danh sách trong AI Studio. Ollama: chạy `ollama list`, thiếu thì `ollama pull <tên>` |
| `Connection error` với Ollama | Ollama chưa chạy: mở ứng dụng Ollama hoặc chạy `ollama serve` |
| Gợi ý báo hết thời gian chờ (Ollama) | Máy chậm: tăng `LLM_TIMEOUT_MS` (ví dụ `600000`) hoặc dùng model nhỏ hơn |
| `rag:index` báo vector khác số chiều | Đặt `RAG_EMBED_DIMENSIONS` đúng con số được báo, chạy lại `rag:setup` và `rag:index` |
| "Model trả về nội dung không phải JSON" | Model nhỏ trả lời lạc đề: bấm "Thử lại" hoặc dùng model lớn hơn |
| Log `không dùng được Atlas Vector Search, chuyển sang tính cosine cục bộ` | Chưa tạo index (bước 3) hoặc MongoDB không phải Atlas. Vẫn chạy được; tạo index để nhanh hơn khi kho lớn |
| `rag:setup` báo không hỗ trợ | Cụm không phải Atlas: dùng `RAG_VECTOR_SEARCH='local'` |

## 9. Mã nguồn

```
server/src/rag/
├── llmClient.js        # Gọi model: Gemini / Ollama (Chat Completions) hoặc OpenAI (Responses API) + embedding; thay được bằng bản giả khi kiểm thử
├── redact.js           # Che thông tin cá nhân trước khi gửi / lưu
├── vectorStore.js      # Kho rag_chunks: Atlas $vectorSearch hoặc cosine cục bộ, BM25 trên cùng kho; định nghĩa index
├── keyword.js          # Tách từ tiếng Việt, BM25, Reciprocal Rank Fusion
├── retrieve.js         # Hybrid search → gom về mục cha → re-rank
├── rerank.js           # Re-rank bằng model nhỏ (chấm 0–3), lỗi thì giữ thứ tự cũ
├── chunking.js         # 3 chiến lược chia đoạn: section | paragraph | window
├── indexer.js          # Parse guidelines.md bằng marked, lập chỉ mục quy tắc + hướng dẫn + án lệ (chỉ tính lại đoạn đã đổi)
├── reviewer.js         # Truy xuất → ghép ngữ cảnh → model → kiểm tra → lưu post.moderation.ai
├── queue.js            # Hàng đợi nền, nhặt lại việc dở khi khởi động lại
├── assistant.js        # Trợ lý AI: truy xuất hướng dẫn, quy tắc, bác sĩ, trải nghiệm cộng đồng, xếp hạng, bài của người hỏi → model → kiểm tra
├── postIndex.js        # Giữ kho bài viết (kind = post) khớp với bài thật: cập nhật khi bài đổi + đối chiếu định kỳ
├── knowledge/
│   ├── guidelines.md   # Quy tắc cộng đồng (kho tri thức)
│   └── siteGuide.js    # Hướng dẫn dùng trang (trợ lý dùng, cả khi không có AI)
└── eval/
    ├── golden.json     # Golden dataset 69 câu (hướng dẫn, quy tắc, đoạn bài, bác sĩ, xếp hạng, trải nghiệm cộng đồng, bài của mình, câu phải từ chối)
    └── fixtures.js     # Dữ liệu mẫu cho đánh giá đầu-cuối (chỉ nạp vào MongoDB trong bộ nhớ)
server/src/config/environment.js                            # LLM_PRESETS: cấu hình mặc định của từng nhà cung cấp
server/src/scripts/ragSetup.js, ragIndex.js, ragReview.js, ragEval.js   # npm run rag:setup | rag:index | rag:review | rag:eval
client/src/pages/admin/AiPanel.jsx                          # Khung "Gợi ý của AI" + dải trạng thái
```

API quản trị: `GET /v1/admin/moderation/ai` (trạng thái), `POST /v1/admin/moderation/ai/reindex`, `POST /v1/admin/moderation/:id/ai` (phân tích lại một bài).
