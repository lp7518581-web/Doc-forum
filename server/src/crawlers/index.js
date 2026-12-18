// Các nguồn công khai dùng để đồng bộ danh bạ bác sĩ Hà Nội. Thêm nguồn mới: viết một adapter
// cùng dạng (key, label, homepage, description, async *crawl) rồi khai báo ở đây.
// Danh bạ chỉ lấy từ Hello Bacsi: hồ sơ ở đó đủ ảnh, chuyên khoa và nơi làm việc.
// Bác sĩ do nguồn đã gỡ (Tâm Anh, Vinmec) tạo ra không hiện trong ô chọn nữa; dọn bằng npm run prune:sources.
import hellobacsi from './sources/hellobacsi'

export const SOURCES = [hellobacsi]
export const ACTIVE_SOURCE_KEYS = SOURCES.map((s) => s.key)
export const sourceByKey = (key) => SOURCES.find((s) => s.key === key) || null
