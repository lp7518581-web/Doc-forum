---
target: landing page (/)
total_score: 26
max_score: 40
na_heuristics: 
p0_count: 0
p1_count: 2
target_identity: "file:K:\\21020771\\ktpm\\doc_forum\\client\\src\\pages\\Boards\\_id.jsx"
target_fingerprint: "sha256:227cf962093923d4fe32dfd2660a776792bebb368625b487dfe18cc73decdbe8"
target_path: "K:\\21020771\\ktpm\\doc_forum\\client\\src\\pages\\Boards\\_id.jsx"
timestamp: 2026-11-30T14-58-48Z
slug: client-src-pages-boards-id-jsx
---
Method: dual-agent (A: design review · B: detector + browser)

# Critique: Doc Forum `/` (trang khách thấy đầu tiên; dự án không có landing riêng)

## Design Health Score
| # | Heuristic | Score | Key Issue |
|---|---|---|---|
| 1 | Visibility of System Status | 3 | Bấm nơi khám lọc ngầm, không có dòng "Đang lọc theo…" |
| 2 | Match System / Real World | 3 | Ẩn dụ băng lọt vào điều hướng ("MẶT A" trên mobile, khối A/B ở gáy) |
| 3 | User Control and Freedom | 3 | Bộ lọc không nằm trên URL, mất khi tải lại/quay lại |
| 4 | Consistency and Standards | 3 | Hai nút đặc cạnh tranh; hai lối đăng nhập khác nhau, /login không ai link |
| 5 | Error Prevention | 2 | Tim/bình luận trông bấm được với khách; ô Bệnh viện 37 mục khi chưa chọn tỉnh; link nơi khám nhỏ trong thẻ bấm được |
| 6 | Recognition Rather Than Recall | 3 | Xếp hạng bác sĩ thiếu số lượt đánh giá |
| 7 | Flexibility and Efficiency | 2 | Không phân trang; thẻ không dẫn tới hồ sơ bác sĩ; xếp hạng nằm cuối trên mobile |
| 8 | Aesthetic and Minimalist Design | 3 | Thương hiệu lặp, sọc đỏ mỗi thẻ, "0 bình luận · 0 thích", banner hồng lạc thế giới |
| 9 | Error Recovery | 3 | Lỗi hiện error.message thô ("Network Error") |
| 10 | Help and Documentation | 1 | Không giải thích cách hoạt động, ý nghĩa điểm, miễn trừ y khoa |
| **Total** | | **26/40** | **Acceptable** |

## Design Specificity Verdict
LLM: thế giới bìa băng nhất quán và gắn với sản phẩm (tiêu đề = cấu trúc bài = bộ lọc; hộp thoại gáy tên bác sĩ + lật A/B). Yếu ở trang trí thừa (thương hiệu lặp, khối A/B giả nút) và banner "WELCOME TO" hồng lạc thế giới.
Detector: CLI 0 lỗi (26 file). Browser: / 1440 = 14, / 390 = 8, /login = 1, /?post=p1 = 16. Thật: skipped-heading (h1→h3 "Bảng tin" từ TrackHead; subtitle2 render h6 ở TopLiked:152), line-length 87–92 ký tự (68ch, PostTape:161, PostDetail:194). False positive: ruled paper + spine inset (DESIGN.md), MUI legend/Tabs internals, carousel hidden slides, feed column overflow.

## What's Working
1. Tiêu đề và bộ lọc khớp cấu trúc sản phẩm; ô lọc luôn ghi trạng thái.
2. Trung thực dữ liệu: "Chưa chấm", thang 0–5 cố định, sao mực xanh.
3. Hộp thoại chi tiết: gáy tên bác sĩ, bảng trường, lời kể 17px, lời trấn an đăng nhập ở mặt B.

## Priority Issues
- [P1] Khách không được biết vì sao cần đăng nhập và đăng nhập công khai gì. Appbar "ĐĂNG NHẬP" mở popup ngay; /login mồ côi; toast tim không có nút. Fix: dòng "Đọc tự do. Đăng nhập Google để thích, bình luận, kể trải nghiệm." dưới hero; mọi lối đăng nhập qua một hộp giải thích (mở được gì + tên Google hiện trên bài); toast có nút Đăng nhập. Command: /impeccable onboard, /impeccable clarify.
- [P1] Thiếu tín hiệu tin cậy: hàng bác sĩ không có số đánh giá (TopLiked:140–166); không có dòng nguồn/miễn trừ y khoa; banner QUẢNG CÁO ngay dưới xếp hạng. Fix: "· n đánh giá", nhãn "ít dữ liệu", dòng chân miễn trừ, bỏ/dời banner. Command: /impeccable clarify.
- [P2] Thứ bậc thẻ: tiêu đề 28px trên dòng bác sĩ 16px, chuyên khoa cuối thẻ. Fix: dòng bác sĩ ~18px đậm, chuyên khoa lên dải nhãn trên, số liệu xuống chân. Command: /impeccable layout.
- [P2] Mobile: xếp hạng sau toàn bộ bảng tin, không phân trang; IconButton ~36px; search 15px (iOS zoom); nút Google gãy dòng ở /login 390. Fix: dải "Bác sĩ điểm cao" trên bảng tin dưới lg; IconButton 44×44; search 16px. Command: /impeccable adapt.
- [P2] Heading + measure: h1→h3, h6 từ subtitle2; dòng 87–92 ký tự. Fix: TrackHead bảng tin h2; component="p" cho subtitle2; maxWidth ~36em/60ch. Command: /impeccable typeset.

## Persona Red Flags
Jordan: khối A/B giả nút; "MẶT A" không tự giải thích; ĐĂNG NHẬP đặc ngang KỂ TRẢI NGHIỆM; link bệnh viện là lọc chứ không mở trang.
Riley: "Network Error" tiếng Anh; lọc mất khi tải lại; "Xoá bộ lọc" xoá cả từ khoá; chữ lỗi xếp hạng màu đỏ (phạm Hai Mực); mặt B mobile cột bình luận ~22 ký tự.
Casey: tim/bình luận ~36px; nút đóng hộp thoại góc trên phải; xếp hạng ở cuối.
Cô Hạnh (người nhà chọn bác sĩ tim mạch): không biết 5.0 là 1 hay 50 người; quảng cáo cạnh xếp hạng; "Tim mạch" cuối thẻ 15px; không biết tên Google sẽ công khai.

## Minor Observations
Thương hiệu lặp trên desktop; "0 BÌNH LUẬN · 0 THÍCH"; tab "Người kể" xếp theo số bài; ảnh carousel ẩn thiếu aria-hidden; /login không nói đăng nhập để làm gì.

## Questions to Consider
- Trang đầu nên dẫn bằng kệ bác sĩ (có số đánh giá) thay vì bảng tin theo thời gian?
- Có nên cho chọn tên hiển thị / viết tắt trước khi mời kể trải nghiệm?
- Quảng cáo có chỗ đứng trên trang mà giá trị là xếp hạng không trả tiền?
