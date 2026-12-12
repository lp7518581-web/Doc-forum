// Các nguồn công khai dùng để đồng bộ danh bạ bác sĩ Hà Nội. Thêm nguồn mới: viết một adapter
// cùng dạng (key, label, homepage, description, async *crawl) rồi khai báo ở đây.
import hellobacsi from './sources/hellobacsi'
import tamanh from './sources/tamanh'
import vinmec from './sources/vinmec'

export const SOURCES = [hellobacsi, tamanh, vinmec]
export const sourceByKey = (key) => SOURCES.find((s) => s.key === key) || null
