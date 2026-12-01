---
version: 1
slug: "client-src-app-jsx"
primary_target: "client/src/App.jsx"
related_targets: ["client/src/pages","client/src/components"]
---

# Surface: Doc Forum app (bảng tin /forum, chi tiết bài, đăng bài, hồ sơ, xếp hạng, chat, thông báo)

Mode: Operate. Người bệnh/người nhà lọc và đọc trải nghiệm khám về một bác sĩ cụ thể rồi đăng trải nghiệm của mình. Redesign lần hai thay thế thế giới bìa băng cát-xét; chức năng, nội dung, luồng giữ nguyên; bộ lọc chuyển lên URL.

Ràng buộc: Tailwind + shadcn/ui (Radix) + Motion thay MUI; React 19; tiếng Việt có dấu; chữ thân ≥16px, AA, vùng bấm ≥44px; không hiện số liệu không có thật; điểm luôn kèm số lượt đánh giá.

## Direction contract

THESIS: Mỗi trải nghiệm khám là một bìa băng cát-xét (j-card) ghi tay về một bác sĩ: gáy băng là tên bác sĩ; hộp chi tiết có hai tab Trải nghiệm / Bình luận (không gọi là mặt A/B — người dùng đã bỏ cách gọi này). Người dùng chọn lại thế giới này sau khi thử teal; dựng lại trên Tailwind + shadcn/ui + Motion. Từ chối thẻ bo tròn đổ bóng hồng/tím và trang y tế trắng–xanh ngọc.

OWN-WORLD: Giấy inlay trắng ngà #fcfbf7 kẻ dòng 28px, mực bi xanh #1e3a8a cho tiêu đề, nhãn, viền và nút đặc (có nét tô hatch); xanh phai #4a64a6 cho chữ phụ; đỏ nhãn băng #d32f2f chỉ cho ba sọc thương hiệu, gạch chân tab, "đã thích", chưa đọc, xoá và vòng focus. Patrick Hand viết hoa (đủ subset) cho tiêu đề và nhãn; Be Vietnam Pro cho nội dung. Viền mực 2px, góc 2px, viền đôi lùi 6px ở j-card và hộp thoại, số tabular căn phải. Dựng bằng Tailwind v4 + shadcn/ui (Radix) + Motion.

STORY: Quét kệ thấy ngay khoa, bác sĩ, nơi khám, điểm; lọc khoa/tỉnh/bệnh viện thì kệ sắp lại mượt; mở hộp đọc trải nghiệm, sang tab bình luận; muốn kể thì "Kể trải nghiệm", đăng nhập có giải thích trước.

FIRST VIEWPORT: Desktop: gáy băng 76px bên trái; thanh trên giấy 72px (wordmark viết tay, Bảng tin, ô tìm 42px viền mực, chuông, bạn bè, avatar vuông / nút Đăng nhập). Cột chính /forum: "Bảng tin" viết tay + vạch mực + số trải nghiệm, nút đặc "Kể trải nghiệm", dải lọc 4 ô (nhãn nổi trên viền, luôn ghi giá trị) nền ô hành chính, rồi kệ j-card. Cột phải 340px: Bảng xếp hạng ba mặt (bác sĩ: điểm + thang 5 ô + n đánh giá), dòng miễn trừ, quảng cáo tách xuống dưới. Mobile: sọc đỏ ngang, dải "Bác sĩ điểm cao" cuộn ngang trên bảng tin.

FORM: Bìa băng cát-xét mixtape kẻ tay (seed key 9f894723 lượt đầu), người dùng chọn lại. Signature: nội dung lật khi đổi tab Trải nghiệm ↔ Bình luận trong chi tiết bài (flipIn, ?post=<id>&side=B); kệ sắp lại bằng layout animation; điểm đếm lên bằng lò xo; giảm chuyển động thì đổi tức thì.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance
