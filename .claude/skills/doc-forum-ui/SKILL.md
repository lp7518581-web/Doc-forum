---
name: doc-forum-ui
description: Dùng cho MỌI thay đổi giao diện của Doc Forum (client React + Tailwind v4 + shadcn/ui + Motion trong client/src) — thêm màn hình, component, form, trạng thái, chỉnh màu/chữ/khoảng cách, sửa UX, review UI. Nạp ngữ cảnh sản phẩm + hệ thiết kế "bìa băng cát-xét" của dự án rồi chuyển sang skill impeccable để thực hiện. Không dùng cho thay đổi chỉ ở backend (server/).
---

# Doc Forum UI

Doc Forum là diễn đàn để **người bệnh và người nhà ở Việt Nam kể trải nghiệm khám với một bác sĩ cụ thể** (tên bác sĩ, bệnh viện, tỉnh/thành, chuyên khoa, số sao). Giao diện theo thế giới **bìa băng cát-xét (j-card) kẻ tay**: giấy inlay kẻ dòng, mực bi xanh, sọc nhãn đỏ, gáy băng dọc, danh sách đánh số kiểu tracklist.

Người dùng đã thử một bản teal hiện đại có gradient rồi **chọn quay lại thế giới bìa băng**, dựng trên Tailwind v4 + shadcn/ui (Radix) + Motion. Đừng đề xuất đổi thế giới trừ khi người dùng hỏi.

Skill này là lớp quy ước của dự án đặt trên skill **impeccable**. Nó không thay impeccable; nó bảo đảm impeccable làm việc với đúng ngữ cảnh và không phá hệ thống đã có.

## Quy trình

1. **Nạp ngữ cảnh, theo thứ tự:**
   - `PRODUCT.md` (gốc repo): người dùng, mục đích, nguyên tắc, những số liệu KHÔNG được bịa.
   - `DESIGN.md` + `.impeccable/design.json`: token, typography, component, luật của thế giới j-card.
   - `.impeccable/surfaces/client-src-app-jsx.md` (bảng tin, chi tiết, hồ sơ…) và `.impeccable/surfaces/client-src-pages-landing-index-jsx.md` (landing `/`): hợp đồng hướng thiết kế.
2. **Gọi skill `impeccable`** với lệnh phù hợp (`polish`, `harden`, `clarify`, `adapt`, `audit`, `critique`, hoặc mô tả tính năng mới). Đây là phần mở rộng trong một thế giới đã thiết lập: **kế thừa thế giới**, không chạy lại vòng chọn hướng, không đổi DESIGN.md trừ khi người dùng duyệt một thay đổi hệ thống.
3. **Viết code theo các quy ước dưới đây.**
4. **Kiểm tra:** `cd client && npx eslint src && npx vite build`, rồi chụp màn hình bằng `scripts/capture-ui.mjs` (desktop 1440 + mobile 390, dữ liệu mẫu tổng hợp, không đụng DB). Chạy `impeccable detect --json client/src/pages client/src/components`. Tối đa hai vòng chụp–sửa.

## Quy ước bắt buộc

### Token & font (client/src/styles/globals.css, Tailwind v4 `@theme`)
- Màu chỉ qua token, không viết hex mới trong component:
  - `ink` #1e3a8a mực bi: tiêu đề, nhãn, viền, nút đặc, sao, điểm, ô thang điểm. `ink-deep`, `ink-pressed` cho hover/nhấn.
  - `ink-faded` #4a64a6: chữ phụ màu xanh (đạt AA). `ink-wash`: nền hover, mục đã chọn, avatar, skeleton.
  - `mark` #d32f2f đỏ nhãn băng: CHỈ cho ba sọc thương hiệu, gạch chân tab đang chọn, "đã thích", chưa đọc, xoá, vòng focus. Điểm số và sao luôn là mực xanh.
  - `paper` (nền giấy), `panel` (dải lọc), `rule` / `rule-strong` (đường kẻ), `body` (chữ thân), `muted` (chữ phụ), `pencil` (tắt).
- **Hai họ chữ, phân vai cứng:**
  - Utility `hand` (Patrick Hand, chữ hoa, giãn 0.04em) cho tiêu đề, nhãn trường, tab, nút, số thứ tự.
  - Be Vietnam Pro (mặc định của body) cho lời kể, bình luận, dữ liệu, ô nhập, chú thích. Thân chữ ≥ 16px, chú thích ≥ 14px.
- `main.jsx` phải import `@fontsource/patrick-hand/400.css` (đủ subset). Chỉ import subset `vietnamese` sẽ làm **mất dấu chồng ở chữ hoa** (SĨ → SI, MẤY → MÂY). Sau khi đổi font luôn kiểm tra bằng mắt chuỗi "BÁC SĨ NÀO, Ở ĐÂU, MẤY SAO? RẤT KỸ".
- Utility khác: `jcard` (viền đôi), `hatch` (nét tô bút bi trên nút đặc), `tabular`. Animation: `anim-tape` (tapeIn), `anim-flip` (flipIn), `anim-pop`, `anim-menu`, `anim-overlay`.

### Component dùng lại
**Khối dựng của thế giới — `client/src/components/doc.jsx`:**
| Component | Dùng khi |
|---|---|
| `JCard` | Mọi khung nội dung: viền mực 2px + viền trong 1px lùi 6px. `interactive` cho thẻ bấm được, `double={false}` bỏ viền trong. Không dùng thẻ bo tròn đổ bóng. |
| `BrandStripe` | Ba sọc đỏ: dọc ở góc nhãn thẻ, ngang ở gáy / dưới header mobile. |
| `RatingMark` | Điểm: ô số viết tay + 5 sao mực. Điểm 0/rỗng → "Chưa chấm" (không bao giờ hiện sao giả). |
| `ScaleCells`, `Magnitude` | Thang 0–5 năm ô cho bác sĩ; dấu vuông 4 bậc cho bài / người kể. |
| `TrackHead`, `TrackRow`, `trackNo` | Danh sách kiểu tracklist: 01, 02…, nội dung, giá trị căn phải `tabular`. Dùng cho xếp hạng, bình luận, thông báo, bạn bè. |
| `SpecialtyTag` | Nhãn "KHOA …". |
| `EmptyState` | Trống / lỗi: tiêu đề viết tay + một câu hướng dẫn + một hành động. |
| `ConfirmDialog` | Thao tác không hoàn tác (xoá bài, huỷ kết bạn). |

**Primitive shadcn/ui — `client/src/components/ui/`:** `Button` (default = nút đặc mực có hatch, `outline`, `ghost`, `destructive`, `outline-mark`, `link`; size `sm`/`lg`/`icon`), `Input`/`Textarea`/`Label`/`FieldHint`, `Select`/`SelectItem`/`SelectGroup` (nhãn nổi trên viền, `floating={false}` khi đã có `Label` riêng; giá trị rỗng dùng hằng `ALL`), `Dialog`/`DialogContent` (`size`, `sheetOnMobile`, `hideClose`), `Tabs`, `Popover`, `DropdownMenu`, `Avatar` (vuông), `Skeleton`. Sửa giao diện chung ở đây, không chép class vào từng chỗ.

**Nghiệp vụ:** `PostBox` (một bài = một bìa băng), `PostList`, `PostDetail` (hộp chi tiết, tab Trải nghiệm / Bình luận), `PostFormDialog` (đăng + sửa, xem trước bằng `PostBox`), `FilterBar`, `Ranking` (`RankingPanel`, `TopDoctorsStrip`, `TopDoctorsList`, `useRanking`), `DoctorDialog`, `LoginDialog`, `AppShell` (`Spine` + `SiteHeader` + `SiteFooter` + `PostDetail`), `AdSlot`.

### Ngữ pháp thị giác
- Góc vuông (radius 2px, đã đặt trong `@theme`). Không gradient, không glass, không viền trái màu dày, không bóng đổ cứng `4px 4px 0`.
- Bóng chỉ mềm, có offset, tông ink-deep: hover thẻ (`--shadow-lift`), popover (`--shadow-pop`), dialog (`--shadow-dialog`).
- **Không dùng nhãn "Mặt A / Mặt B"** (người dùng đã bỏ ngày 2026-12-01): tab ghi thẳng nội dung — "Trải nghiệm" / "Bình luận (n)", "Bài viết (n)" / "Bạn bè". Không có ô chữ A/B ở gáy băng. `?side=B` trên URL chỉ là tham số nội bộ mở tab bình luận.
- Icon: `lucide-react`, nét mảnh. Không dùng emoji làm icon.
- Chuyển động bằng **Motion** (`motion/react`) cho kệ trượt vào, sắp lại danh sách (`layout`, `AnimatePresence`), đếm điểm (`CountUp`); bằng CSS cho `tapeIn`/`flipIn`. 150–600ms, ease-out. `MotionConfig reducedMotion="user"` đã bọc app; nội dung luôn nhìn thấy được từ đầu (không bắt đầu từ opacity 0).

### Dữ liệu & trạng thái
- Gọi API qua `client/src/api/index.js` (`postApi`, `friendApi`, …). Không `fetch('http://localhost:8017…')` trực tiếp; địa chỉ server lấy từ `VITE_SERVER_URL` trong `client/src/config.js`. Token Firebase được interceptor tự gắn và tự làm mới.
- Lỗi: hiển thị `error.message` (interceptor đã chuẩn hoá) bằng `toast` của **sonner**. Không `alert()`.
- Đồng bộ bài viết giữa các màn bằng `utils/postEvents.js`: `emitPostChange(post)` khi like/bình luận/sửa, `emitPostsChanged()` khi tạo/xoá.
- Điều hướng bằng URL: `?post=<id>&side=B` mở chi tiết bài ở mọi trang; trên `/forum` các bộ lọc `specialty`, `city`, `workplace`, `sort`, `q` đều nằm trên URL.
- Mọi danh sách có đủ: loading (Skeleton), lỗi + "Thử lại", trống có hướng dẫn, và dữ liệu thật.
- Khách được đọc mọi thứ; thao tác (thích, bình luận, đăng, kết bạn, nhắn tin) gọi `askLogin('lý do')` từ `useAuth()` để mở hộp giải thích (đăng nhập mở được gì, tên Google hiện công khai) trước khi mở Google.
- Điểm bác sĩ luôn kèm "n đánh giá"; dưới 3 lượt ghi "ít dữ liệu". Giữ dòng miễn trừ "trải nghiệm cá nhân, không thay lời khuyên y khoa" ở xếp hạng và chi tiết bài.

### Nội dung
- Toàn bộ chữ hiển thị bằng tiếng Việt, xưng "bạn", nút ghi rõ hành động ("Đăng bài", "Xoá bài", "Gửi bình luận").
- Không hiển thị số liệu không có thật: lượt xem, người theo dõi, trạng thái online, địa chỉ, ngày sinh. Bìa minh hoạ khi chưa có dữ liệu phải ghi "Ví dụ minh hoạ".
- Hằng số danh mục (chuyên khoa, tỉnh/thành, bệnh viện, kiểu sắp xếp) chỉ ở `client/src/utils/constants.js`.

## Khi nào phải hỏi người dùng
- Muốn đổi bảng màu, font, hay bỏ một yếu tố của thế giới j-card → đó là thay đổi hệ thống: hỏi trước, nếu được duyệt thì cập nhật DESIGN.md.
- Muốn thêm dữ liệu/trường mới cần backend (vd. ảnh đại diện tuỳ chỉnh, lượt xem thật) → xác nhận phạm vi, sửa cả `server/`.
