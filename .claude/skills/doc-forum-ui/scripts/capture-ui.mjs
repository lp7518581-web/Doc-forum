// Chụp màn hình kiểm tra giao diện Doc Forum với dữ liệu mẫu TỔNG HỢP.
// Script chặn mọi request tới http://localhost:8017 và trả fixture bên dưới → không đọc/ghi DB thật,
// không cần backend. Chỉ cần Vite dev server ở http://localhost:5173.
//
// Cách chạy (cài playwright-core ở thư mục tạm, dùng Chrome có sẵn trên máy):
//   mkdir %TEMP%\df-shots && cd %TEMP%\df-shots && npm init -y && npm i playwright-core@1.49.1
//   copy <repo>\.claude\skills\doc-forum-ui\scripts\capture-ui.mjs .
//   node capture-ui.mjs <thư-mục-ảnh> [desktop.png,mobile.png,...]
// Sửa CHROME bên dưới nếu Chrome nằm chỗ khác.
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const OUT = process.argv[2]
const BASE = 'http://localhost:5173'
fs.mkdirSync(OUT, { recursive: true })

const ago = (h) => new Date(Date.now() - h * 3600e3).toISOString()
const users = {
  lan: { _id: '64a000000000000000000001', name: 'Trần Thị Lan', avatar: '' },
  minh: { _id: '64a000000000000000000002', name: 'Lê Quang Minh', avatar: '' },
  hoa: { _id: '64a000000000000000000003', name: 'Phạm Thu Hoà', avatar: '' },
  duc: { _id: '64a000000000000000000004', name: 'Nguyễn Văn Đức', avatar: '' }
}
const img = (n) => `${BASE}/src/assets/${n}.jpg`
const comment = (id, u, content, h, replies = []) => ({ _id: id, user: u, content, imageUrl: '', createdAt: ago(h), replies })

const posts = [
  {
    _id: 'p1', title: 'Khám tim ở Bạch Mai, bác sĩ giải thích rất kỹ', doctor: 'Nguyễn Văn An', workplace: 'Bệnh viện Bạch Mai', city: 'Hà Nội',
    rating: 4.5, tags: ['Tim mạch'], imageUrl: img(2), author: users.lan, likes: [users.minh._id, users.hoa._id, users.duc._id], createdAt: ago(3),
    content: 'Mẹ tôi 68 tuổi, hay hồi hộp và khó thở khi leo cầu thang. Chúng tôi đến khám sáng thứ Ba, lấy số lúc 6 giờ 30 và chờ khoảng hai tiếng.\n\nBác sĩ An hỏi rất kỹ tiền sử, đo điện tim và siêu âm tim ngay trong buổi sáng. Ông giải thích bằng hình vẽ để mẹ tôi hiểu van tim bị hở nhẹ, chưa cần mổ, chỉ cần dùng thuốc và tái khám sau ba tháng. Chi phí tổng khoảng 850 nghìn có bảo hiểm.',
    comments: [
      comment('c1', users.minh, 'Bác sĩ An khám cho bố tôi năm ngoái, cũng rất tận tâm. Nên đi sớm vì chiều đông hơn.', 2, [comment('r1', users.lan, 'Cảm ơn anh, lần sau tôi sẽ đi sớm hơn nữa.', 1)]),
      comment('c2', users.hoa, 'Chị cho hỏi khám thứ mấy thì bác sĩ An có lịch ạ?', 1.5)
    ]
  },
  {
    _id: 'p2', title: 'Đưa con khám tai mũi họng, chờ lâu nhưng đáng', doctor: 'Trần Thị Mai', workplace: 'Bệnh viện Nhi Đồng 1', city: 'TP. Hồ Chí Minh',
    rating: 4, tags: ['Nhi khoa'], imageUrl: '', author: users.hoa, likes: [users.lan._id], createdAt: ago(20),
    content: 'Bé nhà tôi 4 tuổi bị viêm tai giữa tái đi tái lại. Bác sĩ Mai nội soi tai cho bé rất nhẹ nhàng, bé không khóc. Phải chờ gần ba tiếng vì đông.',
    comments: [comment('c3', users.duc, 'Nhi Đồng 1 lúc nào cũng đông, chị nên đặt lịch qua tổng đài trước.', 10)]
  },
  {
    _id: 'p3', title: 'Da liễu: được kê thuốc rẻ mà hiệu quả', doctor: 'Phạm Hoàng Long', workplace: 'Bệnh viện Đà Nẵng', city: 'Đà Nẵng',
    rating: 5, tags: ['Da liễu'], imageUrl: img(3), author: users.duc, likes: [users.lan._id, users.minh._id, users.hoa._id, '64a0000000000000000000aa', '64a0000000000000000000ab'], createdAt: ago(50),
    content: 'Tôi bị viêm da cơ địa ở tay hơn một năm. Bác sĩ Long không kê kem đắt tiền mà hướng dẫn cách dưỡng ẩm, sau hai tuần đỡ rõ.', comments: []
  },
  {
    _id: 'p4', title: 'Khám mắt cho bà, hơi vội nhưng chẩn đoán đúng', doctor: 'Vũ Đình Khoa', workplace: 'Bệnh viện Trung ương Huế', city: 'Thừa Thiên Huế',
    rating: 3, tags: ['Mắt'], imageUrl: '', author: users.minh, likes: [], createdAt: ago(120),
    content: 'Bà tôi bị đục thuỷ tinh thể. Bác sĩ khám nhanh, ít giải thích, nhưng chỉ định mổ đúng và ca mổ thành công.', comments: [comment('c4', users.lan, 'Mổ ở Huế chi phí khoảng bao nhiêu vậy anh?', 100)]
  },
  {
    _id: 'p5', title: 'Lần đầu khám nội tiết, chưa chấm điểm', doctor: '', workplace: 'Bệnh viện Chợ Rẫy', city: 'TP. Hồ Chí Minh',
    rating: 0, tags: ['Nội tiết'], imageUrl: '', author: users.lan, likes: [], createdAt: ago(200),
    content: 'Tôi đi khám tuyến giáp, đang chờ kết quả xét nghiệm nên chưa đánh giá bác sĩ. Sẽ cập nhật sau.', comments: []
  }
]
const byId = Object.fromEntries(posts.map((p) => [p._id, p]))
const ranking = {
  posts: [...posts].sort((a, b) => b.likes.length - a.likes.length).filter((p) => p.likes.length).map((p) => ({ _id: p._id, title: p.title, author: p.author.name, avatar: '', likes: p.likes.length })),
  doctors: [
    { _id: 'd1', doctor: 'Phạm Hoàng Long', workplace: 'Bệnh viện Đà Nẵng', city: 'Đà Nẵng', rating: 5, ratings: [5], tags: ['Da liễu'] },
    { _id: 'd2', doctor: 'Nguyễn Văn An', workplace: 'Bệnh viện Bạch Mai', city: 'Hà Nội', rating: 4.5, ratings: [4.5], tags: ['Tim mạch'] },
    { _id: 'd3', doctor: 'Trần Thị Mai', workplace: 'Bệnh viện Nhi Đồng 1', city: 'TP. Hồ Chí Minh', rating: 4, ratings: [4], tags: ['Nhi khoa', 'Tai mũi họng'] },
    { _id: 'd4', doctor: 'Vũ Đình Khoa', workplace: 'Bệnh viện Trung ương Huế', city: 'Thừa Thiên Huế', rating: 3, ratings: [3], tags: ['Mắt'] }
  ],
  users: [
    { ...users.lan, postCount: 2 }, { ...users.duc, postCount: 1 }, { ...users.hoa, postCount: 1 }, { ...users.minh, postCount: 1 }
  ]
}

const json = (route, body, status = 200) => route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body), headers: { 'access-control-allow-origin': '*' } })

let MODE = ''
async function api(route) {
  if (MODE === 'error' && new URL(route.request().url()).pathname === '/v1/posts') return json(route, { message: 'Không kết nối được máy chủ' }, 500)
  if (MODE === 'loading' && new URL(route.request().url()).pathname === '/v1/posts') return new Promise(() => {})
  const url = new URL(route.request().url())
  const p = url.pathname.replace(/^\/v1/, '')
  if (p === '/posts') return json(route, posts)
  if (p.startsWith('/posts/user/')) return json(route, { posts: posts.filter((x) => x.author._id === p.split('/')[3]) })
  if (p.startsWith('/posts/')) return json(route, byId[p.split('/')[2]] || { message: 'Không tìm thấy' }, byId[p.split('/')[2]] ? 200 : 404)
  if (p === '/ranking') return json(route, ranking)
  if (p === '/doctors/posts') { const d = ranking.doctors.find((x) => x._id === url.searchParams.get('doctorId')); return json(route, { posts: posts.filter((x) => x.doctor === d?.doctor) }) }
  if (p.startsWith('/users/')) return json(route, { user: { ...users.lan, email: 'lan@example.com', createdAt: ago(24 * 90), isFriend: false, isRequestSent: false, isRequestReceived: false } })
  return json(route, { message: 'fixture: không hỗ trợ' }, 404)
}

const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const browser = await chromium.launch({ executablePath: CHROME, headless: true })

async function shot(name, url, { width, height, fullPage = false, before, mode = '' } = {}) {
  MODE = mode
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, reducedMotion: 'reduce' })
  const page = await ctx.newPage()
  page.on('console', (m) => m.type() === 'error' && console.log('  [console]', name, m.text().slice(0, 200)))
  page.on('pageerror', (e) => console.log('  [pageerror]', name, e.message.slice(0, 200)))
  await page.route('http://localhost:8017/**', api)
  await page.goto(BASE + url, { waitUntil: mode === 'loading' ? 'load' : 'networkidle' })
  await page.evaluate(() => document.fonts.ready)
  if (before) await before(page)
  await page.waitForTimeout(600)
  await page.screenshot({ path: path.join(OUT, name), fullPage })
  console.log('saved', name)
  await ctx.close()
}

const only = process.argv[3] ? process.argv[3].split(',') : null
const jobs = [
  ['landing-1440.png', '/', { width: 1440, height: 900 }],
  ['landing-1440-full.png', '/', { width: 1440, height: 900, fullPage: true }],
  ['landing-390-full.png', '/', { width: 390, height: 844, fullPage: true }],
  ['forum-1440.png', '/forum', { width: 1440, height: 900 }],
  ['forum-1440-full.png', '/forum', { width: 1440, height: 900, fullPage: true }],
  ['forum-1024.png', '/forum', { width: 1024, height: 768 }],
  ['forum-390-full.png', '/forum', { width: 390, height: 844, fullPage: true }],
  ['forum-filtered.png', '/forum?specialty=Tim%20m%E1%BA%A1ch', { width: 1440, height: 900 }],
  ['forum-empty.png', '/forum?q=zzzz', { width: 1440, height: 900 }],
  ['forum-error.png', '/forum', { width: 1440, height: 900, mode: 'error' }],
  ['detail-story.png', '/forum?post=p1', { width: 1440, height: 900 }],
  ['detail-comments.png', '/forum?post=p1&side=B', { width: 1440, height: 900 }],
  ['detail-390.png', '/forum?post=p1', { width: 390, height: 844 }],
  ['login-dialog.png', '/forum', { width: 1440, height: 900, before: async (page) => { await page.getByRole('button', { name: /^Thích/ }).first().click() } }],
  ['select-open.png', '/forum', { width: 1440, height: 900, before: async (page) => { await page.getByRole('combobox', { name: 'Chuyên khoa' }).click() } }],
  ['doctor.png', '/forum', { width: 1440, height: 900, before: async (page) => { await page.getByRole('button', { name: /BS\. Phạm Hoàng Long/ }).first().click() } }],
  ['profile.png', '/profile/64a000000000000000000001', { width: 1440, height: 900, fullPage: true }],
  ['login-390.png', '/login', { width: 390, height: 844 }]
]
for (const [name, url, opts] of jobs) if (!only || only.includes(name)) await shot(name, url, opts)
await browser.close()






