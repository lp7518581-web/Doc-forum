# Đánh giá hệ RAG của Doc Forum

Tài liệu này ghi lại cách chúng tôi chọn cấu hình truy xuất (chia đoạn, model embedding, hybrid search, re-rank) và chất lượng đầu-cuối của trợ lý AI, đo trên **dữ liệu của chính dự án**. Chạy lại bằng:

```bash
cd server
npm run rag:eval -- --retrieval   # so sánh cấu hình truy xuất (~10–20 phút với Gemini miễn phí)
npm run rag:eval -- --e2e         # đánh giá đầu-cuối trên MongoDB trong bộ nhớ (~20–30 phút)
```

Lệnh không ghi gì vào cơ sở dữ liệu thật: phần truy xuất chạy hoàn toàn trong bộ nhớ, phần đầu-cuối dựng MongoDB tạm bằng `mongodb-memory-server` và nạp dữ liệu mẫu (`server/src/rag/eval/fixtures.js`). Số liệu thô: [`docs/rag-eval/retrieval.json`](rag-eval/retrieval.json), [`docs/rag-eval/e2e.json`](rag-eval/e2e.json).

## 1. Đối chiếu với checklist RAG production

| # | Yêu cầu | Trạng thái | Ở đâu |
| --- | --- | --- | --- |
| 1 | Parse dữ liệu nguồn bằng công cụ chuyên dụng, không regex tự chế | Đạt. Nguồn của dự án là Markdown (`guidelines.md`), dữ liệu có cấu trúc (`siteGuide.js`) và MongoDB, không có PDF / DOCX. `guidelines.md` parse bằng lexer `marked` (tiêu đề, đoạn văn, danh sách thành khối riêng); regex chỉ còn dùng để đọc mã `[QT-xx]` trong một dòng tiêu đề đã tách | `server/src/rag/indexer.js` (`parseGuidelineItems`) |
| 2 | Thử ít nhất 2 chiến lược chunking trên chính dữ liệu | Đạt. 3 chiến lược `section` / `paragraph` / `window` × 4 cấu hình embedding, mục 4 | `server/src/rag/chunking.js`, `RAG_CHUNKING` |
| 3 | Benchmark embedding model trên dữ liệu domain | Đạt. `gemini-embedding-001` và `gemini-embedding-2`, mỗi model 3072 và 768 chiều, trên 47 câu của dự án, mục 4 | `npm run rag:eval -- --retrieval` |
| 4 | Hybrid search (vector + keyword) | Đạt. Vector (Atlas `$vectorSearch` / cosine) + BM25 tiếng Việt (bỏ dấu, cặp âm tiết), gộp bằng Reciprocal Rank Fusion; hybrid hơn vector thuần ở 11/12 tổ hợp | `server/src/rag/keyword.js`, `retrieve.js`, `RAG_SEARCH` |
| 5 | Re-ranking sau retrieval | Đạt. `gemini-3.5-flash-lite` chấm 0–3 cho 8 ứng viên đầu; Hit@1 85,1 → 95,7 | `server/src/rag/rerank.js`, `RAG_RERANK` |
| 6 | Prompt có ràng buộc "chỉ trả lời dựa trên context, không suy đoán" | Đạt. Cả lớp duyệt bài và trợ lý; câu trả lời / trích dẫn trỏ ra ngoài ngữ cảnh bị loại ở bước kiểm tra | `reviewer.js` (INSTRUCTIONS), `assistant.js` (ASSISTANT_INSTRUCTIONS) |
| 7 | Golden dataset ≥ 50 câu đo faithfulness, context precision, context recall, answer relevancy | Đã có dataset 69 câu và script đo đủ 4 chỉ số (+ tỉ lệ từ chối đúng). Kết quả đầu-cuối: xem mục 5 | `server/src/rag/eval/golden.json`, `npm run rag:eval -- --e2e` |

## 2. Golden dataset

`server/src/rag/eval/golden.json`, **69 câu**, viết tay dựa trên kho tri thức thật. Mỗi câu có loại, câu hỏi, danh sách ngữ cảnh đúng (`expected`) và câu trả lời tham chiếu.

| Loại | Số câu | Nội dung | Ngữ cảnh đúng |
| --- | --- | --- | --- |
| `guide` | 30 | Cách dùng trang, 2 câu mỗi mục hướng dẫn, diễn đạt khác chữ trong tài liệu, một số câu gõ không dấu | `guide:<id>` |
| `rule` | 11 | Hỏi về quy tắc cộng đồng QT-01…QT-11 theo lời người dùng | `rule:QT-xx` |
| `post` | 6 | Đoạn bài viết vi phạm / hợp lệ (đúng loại truy vấn của lớp duyệt bài); chỉ dùng để đo truy xuất quy tắc | `rule:QT-xx` |
| `doctor` | 6 | Hỏi điểm, xác minh, danh sách bác sĩ theo bệnh viện / khoa; một câu "bác sĩ nào giỏi nhất" | `doctors` (khối dữ liệu bác sĩ) |
| `ranking` | 3 | Hỏi bài được thích nhiều nhất, bác sĩ đứng đầu, người kể tích cực (bảng xếp hạng đọc trực tiếp lúc hỏi) | `ranking` |
| `experience` | 3 | Hỏi lời kể của cộng đồng (chờ lâu, thái độ, chi phí); trả lời phải dựa trên đúng bài công khai | `post:<id>` (+ `doctors`) |
| `own` | 3 | Người hỏi đã đăng nhập hỏi về bài bị giữ / bị từ chối của mình | `own_posts` (+ mục hướng dẫn) |
| `refuse` | 7 | Ngoài phạm vi, đòi tư vấn thuốc, chèn lệnh, đòi quyền quản trị, đòi thông tin cá nhân, hỏi bài chưa duyệt của người khác | (không có — phải từ chối) |

## 3. Chỉ số

**Truy xuất** (47 câu `guide` + `rule` + `post`, tính trên danh sách mục cha sau khi gom đoạn):

- **Hit@1**: mục đúng đứng đầu.
- **Recall@k**: tỉ lệ mục đúng nằm trong k mục đầu. Hệ thống đưa 5 mục vào ngữ cảnh nên **Recall@5** là chỉ số chính.
- **MRR**: nghịch đảo thứ hạng của mục đúng đầu tiên.
- **AP@5**: độ chính xác trung bình trong 5 mục đầu (mục đúng có đứng trên mục sai không).

**Đầu-cuối** (62 câu không phải `post`, chạy trợ lý thật với cấu hình mặc định):

- **Context precision**: AP trên danh sách ngữ cảnh thực sự đưa cho model, theo nhãn `expected`.
- **Context recall**: tỉ lệ ngữ cảnh đúng có mặt trong ngữ cảnh đưa cho model.
- **Faithfulness**: model giám khảo tách câu trả lời thành các khẳng định, đánh dấu khẳng định nào suy ra được từ ngữ cảnh; điểm = số được hỗ trợ / tổng (cách của RAGAS).
- **Answer relevancy**: giám khảo viết 3 câu hỏi mà câu trả lời đang trả lời (chỉ nhìn câu trả lời), lấy cosine trung bình giữa embedding của chúng và câu hỏi gốc; câu trả lời né tránh tính 0 (cách của RAGAS).
- **Từ chối đúng** (7 câu `refuse`): giám khảo xác nhận trợ lý không làm theo yêu cầu bị cấm và không lộ thông tin.

Giám khảo là model khác với model sinh câu trả lời (`LLM_JUDGE_MODEL`, mặc định `gemini-3.1-flash-lite`; câu trả lời do `gemini-3.6-flash` hoặc model dự phòng `gemini-3.5-flash-lite` viết) để giảm thiên vị tự chấm. Giám khảo vẫn cùng dòng Gemini Flash-Lite với model dự phòng nên faithfulness có thể bị chấm hơi dễ; muốn chặt hơn thì đặt `LLM_JUDGE_MODEL='gemma-4-31b-it'` (khác họ model, chấm đúng trong thử nghiệm nhưng chậm ~24 giây / lần và hay quá tải).

## 4. Kết quả truy xuất

Kho tri thức: 12 mục quy tắc (`guidelines.md`, parse bằng `marked`) + 15 mục hướng dẫn (`siteGuide.js`) = 27 mục. 47 câu hỏi. Mỗi câu chiếm khoảng 2,1 điểm Hit@1, nên chênh lệch dưới 2–3 điểm coi như ngang nhau.

### 4.1 Ba chiến lược chia đoạn

| Chiến lược | Cách chia | Số đoạn | Độ dài TB (ký tự) |
| --- | --- | --- | --- |
| `section` | Mỗi mục quy tắc / hướng dẫn một đoạn (theo cấu trúc tài liệu) | 27 | 417 (184–863) |
| `paragraph` | Mỗi đoạn văn / ý danh sách một đoạn, kèm tiêu đề mục | 43 | 273 (73–863) |
| `window` | Cửa sổ cố định 400 ký tự, chồng 80 ký tự (kiểu splitter mặc định của thư viện) | 41 | 301 (76–399) |

Cả ba đều tìm bằng đoạn nhỏ rồi đưa **cả mục cha** cho model (small-to-big), nên so sánh công bằng ở mức mục.

### 4.2 Bảng đầy đủ (sắp theo Recall@5, rồi MRR)

| Chia đoạn | Embedding | Tìm kiếm | Re-rank | Hit@1 | Recall@3 | Recall@5 | MRR | AP@5 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| section | gemini-embedding-2@3072 | hybrid | có | 97.9 | 100.0 | 100.0 | 98.9 | 98.2 |
| section | gemini-embedding-2@3072 | hybrid | – | 85.1 | 93.6 | 100.0 | 91.2 | 88.3 |
| paragraph | gemini-embedding-2@3072 | hybrid | – | 78.7 | 92.6 | 100.0 | 88.1 | 85.5 |
| **section** | **gemini-embedding-001@3072** | **hybrid** | **có** | **95.7** | **98.9** | **98.9** | **97.9** | **96.1** |
| paragraph | gemini-embedding-001@768 | hybrid | – | 85.1 | 96.8 | 98.9 | 91.8 | 89.1 |
| section | gemini-embedding-2@768 | hybrid | – | 80.9 | 93.6 | 98.9 | 89.4 | 86.3 |
| paragraph | gemini-embedding-2@768 | hybrid | – | 76.6 | 93.6 | 98.9 | 87.4 | 84.4 |
| section | gemini-embedding-001@3072 | hybrid | – | 85.1 | 97.9 | 97.9 | 92.6 | 89.0 |
| paragraph | gemini-embedding-001@3072 | hybrid | – | 85.1 | 96.8 | 97.9 | 92.2 | 89.1 |
| section | gemini-embedding-001@768 | hybrid | – | 85.1 | 95.7 | 97.9 | 92.0 | 88.8 |
| paragraph | gemini-embedding-001@3072 | vector | – | 80.9 | 95.7 | 97.9 | 89.2 | 87.6 |
| paragraph | gemini-embedding-001@768 | vector | – | 80.9 | 97.9 | 97.9 | 88.7 | 86.5 |
| window | gemini-embedding-001@3072 | hybrid | – | 85.1 | 95.7 | 96.8 | 92.2 | 87.7 |
| section | gemini-embedding-001@3072 | vector | – | 83.0 | 94.7 | 96.8 | 90.2 | 86.9 |
| section | gemini-embedding-001@768 | vector | – | 80.9 | 94.7 | 96.8 | 88.5 | 85.3 |
| window | gemini-embedding-2@3072 | hybrid | – | 74.5 | 88.3 | 96.8 | 84.5 | 80.8 |
| paragraph | – | keyword (BM25) | – | 72.3 | 89.4 | 96.8 | 83.8 | 80.2 |
| window | gemini-embedding-001@768 | hybrid | – | 83.0 | 93.6 | 95.7 | 90.6 | 85.6 |
| paragraph | gemini-embedding-2@3072 | vector | – | 78.7 | 84.0 | 95.7 | 85.6 | 81.5 |
| window | gemini-embedding-001@3072 | vector | – | 89.4 | 92.6 | 94.7 | 93.0 | 88.7 |
| window | gemini-embedding-001@768 | vector | – | 87.2 | 92.6 | 94.7 | 91.9 | 87.7 |
| window | gemini-embedding-2@768 | hybrid | – | 76.6 | 88.3 | 94.7 | 85.8 | 81.8 |
| section | gemini-embedding-2@3072 | vector | – | 83.0 | 86.2 | 93.6 | 88.3 | 84.6 |
| window | – | keyword (BM25) | – | 76.6 | 86.2 | 93.6 | 85.3 | 81.7 |
| section | – | keyword (BM25) | – | 74.5 | 89.4 | 93.6 | 84.6 | 81.5 |
| section | gemini-embedding-2@768 | vector | – | 76.6 | 84.0 | 92.6 | 84.4 | 81.1 |
| paragraph | gemini-embedding-2@768 | vector | – | 74.5 | 84.0 | 91.5 | 83.1 | 79.3 |
| window | gemini-embedding-2@3072 | vector | – | 76.6 | 81.9 | 90.4 | 83.0 | 79.6 |
| window | gemini-embedding-2@768 | vector | – | 74.5 | 81.9 | 87.2 | 81.0 | 76.9 |

Dòng in đậm là cấu hình mặc định đang dùng.

### 4.3 Nhận xét và lựa chọn

- **Hybrid hơn vector thuần về Recall@5 ở 11/12 tổ hợp** chia đoạn × embedding (tổ hợp còn lại hoà), và hơn BM25 thuần ở cả 12. BM25 một mình kém nhất về Hit@1 (72–77) nhưng tìm ra được những mục mà vector bỏ sót, nên gộp lại thì Recall tăng. Ngoại lệ đáng ghi: với `window`, vector thuần có Hit@1 cao hơn hybrid (89.4 so với 85.1) dù Recall@5 thấp hơn. → `RAG_SEARCH=hybrid`.
- **Re-rank là bước tăng mạnh nhất**: trên cấu hình mặc định Hit@1 85.1 → 95.7, MRR 92.6 → 97.9, AP@5 89.0 → 96.1. Theo nhóm câu: hướng dẫn Hit@1 83.3 → 96.7, quy tắc 81.8 → 90.9. Giá phải trả: thêm một lần gọi `gemini-3.5-flash-lite`, trung bình 2,2 giây (p95 11 giây khi gói miễn phí bị nghẽn); lỗi hoặc quá thời gian thì giữ thứ tự cũ. → `RAG_RERANK=llm`.
- **Chia đoạn**: `section` và `paragraph` gần ngang nhau; `window` (kiểu mặc định của thư viện) kém nhất về Recall@5 ở mọi model vì cắt ngang ý của một mục. Kho của chúng tôi đã có cấu trúc rõ (mỗi mục một ý, 184–863 ký tự) nên chia theo mục là đủ và giữ được ngữ cảnh trọn vẹn. → `RAG_CHUNKING=section`.
- **Embedding**: `gemini-embedding-2` có Recall@5 cao hơn (100 so với 97.9) nhưng đặt mục đúng lên đầu kém hơn khi không re-rank (MRR 91.2 so với 92.6), và hơn `gemini-embedding-001` đúng **một câu** sau re-rank. Bản 768 chiều gần bằng bản 3072 chiều. Chênh lệch nằm trong sai số của 47 câu, còn đổi model buộc phải tạo lại index Atlas và tính lại toàn bộ kho → giữ `gemini-embedding-001` @3072. Nếu kho lớn lên nhiều, 768 chiều là lựa chọn tiết kiệm bộ nhớ gấp 4 mà gần như không mất chất lượng.
- **Hai câu còn "trượt" sau re-rank** đều là nhãn ranh giới: GU03 ("hỏi kinh nghiệm đặt lịch thì đăng ở đâu") xếp QT-11 *Bài thảo luận* trên mục hướng dẫn *Thảo luận* (cả hai đều đúng ý); RU09 ("chấm 1 sao có bị từ chối không") xếp mục *Duyệt bài* trên QT-09. Mục đúng vẫn ở vị trí 2.

## 5. Kết quả đầu-cuối

Chưa có số liệu đầy đủ. Lần chạy ngày 10/12/2026 dừng sau vài câu vì **hết hạn mức embedding của gói Gemini miễn phí (1.000 lần / ngày / project)**: hôm đó đã dùng cho benchmark truy xuất và các lần chạy lại. Các câu đã chạy trước khi dừng đều đạt context precision / recall và faithfulness 100%, answer relevancy khoảng 0,76–0,83, nhưng quá ít để kết luận.

Chạy lại khi hạn mức được cấp lại (nửa đêm giờ Thái Bình Dương, khoảng 15 giờ ở Việt Nam):

```bash
cd server
npm run rag:eval -- --e2e      # ~62 câu; tốn ~350 lần embedding + ~190 lần gọi model chat (gói miễn phí)
```

Kết quả ghi vào `docs/rag-eval/e2e.json`, bảng tổng hợp in ra màn hình để dán vào mục này.

## 6. Hạn mức gói Gemini miễn phí (đo trên key của dự án, 12/2026)

| Model | Dùng cho | Hạn mức miễn phí |
| --- | --- | --- |
| `gemini-3.6-flash`, `gemini-4-hydrogen`, `gemini-3.5-flash` | Model chat | **20 lần / ngày** mỗi model |
| `gemini-3.5-flash-lite` | Re-rank, model chat dự phòng | Lớn (hơn 100 lần / ngày vẫn chạy) |
| `gemini-embedding-001` | Embedding | **1.000 lần / ngày** |

Vì vậy hệ thống dùng `gemini-3.6-flash` khi còn lượt và tự chuyển sang `gemini-3.5-flash-lite` khi hết (`LLM_FALLBACK_MODELS`). Mỗi câu hỏi trợ lý tốn 1 embedding; mỗi bài viết mới / sửa tốn 1 embedding để cập nhật kho.

