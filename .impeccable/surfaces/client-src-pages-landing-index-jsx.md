---
version: 1
slug: "client-src-pages-landing-index-jsx"
primary_target: "client/src/pages/Landing/index.jsx"
related_targets: ["client/src/components"]
---

# Surface: Landing Doc Forum (route /)

Mode: Persuade. Khách (người bệnh, người nhà, cả người lớn tuổi) lần đầu tới: hiểu đây là gì, tin được không, rồi tìm bác sĩ (hành động chính) hoặc kể trải nghiệm. Forum chuyển sang /forum.

Ràng buộc: Tailwind + shadcn/ui (Radix) + Motion thay MUI; tiếng Việt có dấu; chữ thân ≥16px, AA; không bịa số liệu, lời chứng thực, đối tác; dữ liệu thật lấy từ API (bài, xếp hạng); khi DB trống, hộp minh hoạ phải ghi "Ví dụ". Người dùng yêu cầu: đơn giản, vừa vừa, không nhiều thứ, hiện đại, có chuyển động.

## Direction contract

THESIS: Trang đầu là mặt trước một kệ băng cát-xét ghi tay: câu hỏi "Bác sĩ nào, ở đâu, mấy sao?" viết tay, ô tìm bác sĩ, và những bìa băng thật mới lên kệ. Người dùng đã thử teal hiện đại có gradient rồi chọn quay lại thế giới bìa băng (bản MUI) nhưng giữ thư viện mới. Từ chối trang y tế trắng–xanh ngọc và thẻ pastel mạng xã hội.

OWN-WORLD: Giấy inlay trắng ngà #fcfbf7 kẻ dòng 28px, mực bi xanh #1e3a8a cho tiêu đề, nhãn, viền và nút đặc (có nét tô hatch); xanh phai #4a64a6 cho chữ phụ; đỏ nhãn băng #d32f2f chỉ cho ba sọc thương hiệu, gạch chân tab, "đã thích", chưa đọc, xoá và vòng focus. Patrick Hand viết hoa (đủ subset) cho tiêu đề và nhãn; Be Vietnam Pro cho nội dung. Viền mực 2px, góc 2px, viền đôi lùi 6px ở j-card và hộp thoại, số tabular căn phải. Dựng bằng Tailwind v4 + shadcn/ui (Radix) + Motion.

STORY: Khách hiểu ngay đây là nơi người bệnh kể về từng bác sĩ cụ thể; tìm theo khoa/tỉnh trong một bước; tin vì điểm luôn kèm số lượt đánh giá và dòng miễn trừ y khoa; biết đọc tự do, còn kể/bình luận cần Google và tên hiện công khai.

FIRST VIEWPORT: Desktop: gáy băng cố định 76px bên trái (logo đỏ, ba sọc, DOC-FORUM viết dọc, ô "Người bệnh kể"), thanh trên giấy 72px vạch dưới 2px mực (wordmark viết tay, link Bảng tin, nút đặc Đăng nhập). Trái 7/12: tiêu đề viết tay 72px hai dòng + vạch mực 4px, một câu phụ, ô tìm viền mực 56px + nút đặc hatch "Tìm bác sĩ", dòng "Đọc tự do" + link "Kể trải nghiệm của bạn". Phải 5/12: tracklist "Mới lên kệ" với ba bìa băng thật xếp lệch 24px, trượt vào lần lượt. Mobile: sọc đỏ ngang dưới thanh trên, kệ cuộn ngang.

FORM: Bìa băng cát-xét ghi tay (thế giới đã chọn ở lượt đầu, người dùng chọn lại sau khi thử teal); lượt bốc lại seed key d53fea68 bị người dùng thay. Signature: kệ băng trượt vào; lật nội dung khi đổi tab Trải nghiệm ↔ Bình luận trong chi tiết bài (flipIn); danh sách sắp lại bằng layout animation; điểm đếm lên bằng lò xo; giảm chuyển động thì đứng yên.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
