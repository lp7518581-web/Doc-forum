// Trợ lý Doc Forum — giai đoạn 1: trả lời bằng luật cố định + bộ câu hỏi thường gặp (không gọi AI).
// Thứ tự xử lý: luật an toàn (cấp cứu, hỏi chẩn đoán) → chào hỏi → tra câu hỏi thường gặp → không biết thì chuyển quản trị viên.
// Giai đoạn sau chỉ cần thêm bước gọi mô hình ngôn ngữ vào chỗ "không tìm thấy" trong answerQuestion();
// định dạng trả về giữ nguyên nên giao diện không phải sửa.

// Bỏ dấu, chữ thường, gom khoảng trắng: "Lưu BÀI" → "luu bai"
export const normalize = (text = '') =>
  String(text)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

const has = (q, words) => words.some((w) => ` ${q} `.includes(` ${normalize(w)} `))

// Câu hỏi gợi ý hiện ở đầu khung chat (giao diện lấy từ đây để luôn khớp với kiến thức)
export const STARTER_QUESTIONS = [
  'Làm sao để kể trải nghiệm khám?',
  'Điểm của bác sĩ được tính thế nào?',
  'Bài thảo luận khác bài đánh giá ra sao?',
  'Làm sao lưu bài để đọc lại?',
  'Báo cáo bài viết sai ở đâu?',
  'Ảnh đại diện của tôi lấy từ đâu?'
]

// Mỗi mục: keywords (cụm từ, so khớp sau khi bỏ dấu), answer (các đoạn), links (nút điều hướng), related (câu hỏi gợi ý tiếp)
const KNOWLEDGE = [
  {
    id: 'post_review',
    keywords: ['ke trai nghiem', 'dang bai', 'viet bai', 'danh gia bac si', 'cham sao', 'dang danh gia', 'tao bai'],
    answer: [
      'Để kể một lần đi khám: đăng nhập bằng Google, vào Bảng tin, ở tab "Đánh giá bác sĩ" bấm "Kể trải nghiệm".',
      'Điền tên bác sĩ, chuyên khoa, tỉnh/thành, nơi khám, chấm sao (không bắt buộc), tiêu đề và lời kể. Có thể thêm một ảnh minh hoạ. Bấm "Xem trước" để xem bài hiện trên bảng tin thế nào rồi "Đăng bài".'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Điểm của bác sĩ được tính thế nào?', 'Làm sao sửa hoặc xoá bài của tôi?']
  },
  {
    id: 'discussion',
    keywords: ['thao luan', 'chia se', 'hoi dap', 'dat cau hoi', 'mo thao luan', 'hoi cong dong'],
    answer: [
      'Bài đánh giá kể một lần khám với một bác sĩ cụ thể và có thể chấm sao. Bài thảo luận dùng để hỏi cộng đồng hoặc chia sẻ kinh nghiệm chung: không ghi bác sĩ, không chấm sao, mọi người trả lời bằng bình luận.',
      'Vào Bảng tin, chọn tab "Thảo luận" rồi bấm "Mở thảo luận". Bài thảo luận không được tính vào điểm của bác sĩ.'
    ],
    links: [{ to: '/forum?loai=thao-luan', label: 'Xem thảo luận' }],
    related: ['Làm sao để kể trải nghiệm khám?', 'Làm sao lưu bài để đọc lại?']
  },
  {
    id: 'rating',
    keywords: ['diem', 'tinh diem', 'xep hang', 'bang xep hang', 'diem trung binh', 'it du lieu', 'danh gia trung binh'],
    answer: [
      'Điểm của bác sĩ là trung bình các lượt chấm sao trong những bài đánh giá về bác sĩ đó. Bài không chấm sao và bài thảo luận không được tính.',
      'Điểm luôn đi kèm số lượt đánh giá; dưới 3 lượt sẽ ghi "ít dữ liệu". Bảng xếp hạng ở cột phải Bảng tin có ba mục: bài được thích nhiều, bác sĩ điểm cao và người kể tích cực.'
    ],
    links: [{ to: '/forum', label: 'Xem bảng xếp hạng' }],
    related: ['Làm sao để kể trải nghiệm khám?', 'Làm sao tìm bác sĩ theo chuyên khoa?']
  },
  {
    id: 'save',
    keywords: ['luu bai', 'bai da luu', 'danh dau', 'doc lai', 'bo luu', 'luu lai'],
    answer: [
      'Bấm biểu tượng đánh dấu ở chân thẻ bài, hoặc nút "Lưu bài" trong trang chi tiết. Lưu được cả bài đánh giá lẫn bài thảo luận.',
      'Xem lại trong mục "Bài đã lưu" ở menu tài khoản (bấm ảnh đại diện góc trên). Danh sách lưu theo tài khoản nên mở ở máy nào cũng thấy.'
    ],
    links: [{ to: '/da-luu', label: 'Mở Bài đã lưu' }],
    related: ['Bài thảo luận khác bài đánh giá ra sao?']
  },
  {
    id: 'edit_delete',
    keywords: ['sua bai', 'xoa bai', 'chinh sua', 'go bai cua toi', 'xoa bai viet', 'sua bai viet'],
    answer: [
      'Trên thẻ bài của bạn có nút ba chấm với "Sửa bài" và "Xoá bài"; trong trang chi tiết bài cũng có nút Sửa và Xoá.',
      'Bài đã xoá không khôi phục được, kèm toàn bộ bình luận. Loại bài (đánh giá hay thảo luận) không đổi được sau khi đăng.'
    ],
    links: [],
    related: ['Báo cáo bài viết sai ở đâu?']
  },
  {
    id: 'report',
    keywords: ['bao cao', 'to cao', 'vi pham', 'bai sai', 'noi dung sai', 'xuc pham', 'spam', 'ghi sai'],
    answer: [
      'Báo cáo ngay trên bài: bấm nút ba chấm ở chân thẻ bài và chọn "Báo cáo bài", hoặc mở bài rồi bấm "Báo cáo" ở cuối bài. Chọn lý do (thông tin sai, xúc phạm, quảng cáo, lộ thông tin cá nhân, lời khuyên y khoa nguy hiểm…) và ghi thêm nếu cần. Áp dụng cho cả bài đánh giá và bài thảo luận.',
      'Chỉ báo cáo được bài của người khác, mỗi bài một lần. Người viết không biết ai đã báo cáo. Khi quản trị viên gỡ bài hoặc giữ lại bài, bạn nhận thông báo kết quả.'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Làm sao sửa hoặc xoá bài của tôi?']
  },
  {
    id: 'login',
    keywords: ['dang nhap', 'dang ky', 'tai khoan', 'google', 'dang xuat', 'khong dang nhap duoc'],
    answer: [
      'Doc Forum chỉ đăng nhập bằng tài khoản Google, không cần đăng ký riêng. Khách vẫn đọc được mọi bài, tìm bác sĩ và xem xếp hạng.',
      'Cần đăng nhập để kể trải nghiệm, bình luận, thích, lưu bài, kết bạn và nhắn tin. Tên Google của bạn hiện công khai trên bài và bình luận.'
    ],
    links: [],
    related: ['Ảnh đại diện của tôi lấy từ đâu?', 'Tài khoản bị khoá thì làm gì?']
  },
  {
    id: 'banned',
    keywords: ['tai khoan bi khoa', 'bi khoa', 'khoa tai khoan', 'mo khoa', 'bi cam', 'banned'],
    answer: [
      'Tài khoản bị quản trị viên khoá sẽ bị đăng xuất và không dùng được các chức năng cần đăng nhập, kể cả gửi yêu cầu liên hệ.',
      'Nếu bạn nghĩ đó là nhầm lẫn, hãy đăng nhập bằng một tài khoản Google khác và gửi yêu cầu ở trang Liên hệ, ghi rõ email của tài khoản bị khoá.'
    ],
    links: [{ to: '/lien-he', label: 'Mở trang Liên hệ' }],
    related: []
  },
  {
    id: 'avatar',
    keywords: ['anh dai dien', 'avatar', 'doi ten', 'ten hien thi', 'doi anh'],
    answer: [
      'Tên và ảnh đại diện lấy từ tài khoản Google của bạn. Muốn đổi, hãy đổi trên Google rồi đăng xuất và đăng nhập lại Doc Forum; ảnh mới sẽ được cập nhật khi đăng nhập.'
    ],
    links: [],
    related: ['Làm sao liên hệ quản trị viên?']
  },
  {
    id: 'friends_chat',
    keywords: ['ket ban', 'ban be', 'nhan tin', 'tin nhan', 'chat', 'loi moi'],
    answer: [
      'Vào trang cá nhân của một người (bấm tên họ trên bài) để gửi lời mời kết bạn. Khi đã là bạn, bấm biểu tượng tin nhắn ở thanh trên để nhắn tin 1-1, có gửi được ảnh.',
      'Lời mời kết bạn và tin nhắn mới hiện ở chuông thông báo và số đỏ trên nút tin nhắn.'
    ],
    links: [],
    related: ['Thông báo hoạt động thế nào?']
  },
  {
    id: 'notifications',
    keywords: ['thong bao', 'chuong', 'khong nhan duoc thong bao'],
    answer: [
      'Chuông ở thanh trên báo ngay khi có người thích, bình luận, trả lời bình luận của bạn, gửi lời mời kết bạn, hoặc khi quản trị viên trả lời yêu cầu liên hệ. Số đỏ là số thông báo chưa đọc.'
    ],
    links: [],
    related: ['Làm sao lưu bài để đọc lại?']
  },
  {
    id: 'search',
    keywords: ['tim bac si', 'tim kiem', 'loc', 'chuyen khoa', 'benh vien', 'tinh thanh', 'sap xep'],
    answer: [
      'Gõ tên bác sĩ, bệnh viện hoặc nội dung vào ô tìm ở thanh trên. Ở Bảng tin, dải lọc cho phép chọn chuyên khoa, tỉnh/thành, bệnh viện và cách sắp xếp (mới nhất, nhiều lượt thích, điểm cao nhất).',
      'Bấm tên bác sĩ trong bảng xếp hạng để xem hồ sơ và mọi bài viết về bác sĩ đó.'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Điểm của bác sĩ được tính thế nào?']
  },
  {
    id: 'privacy',
    keywords: ['rieng tu', 'bao mat', 'so dien thoai', 'cccd', 'ho so benh an', 'thong tin ca nhan', 'cong khai'],
    answer: [
      'Bài viết, bình luận và tên Google của bạn hiển thị công khai. Đừng đăng số điện thoại, số CCCD, địa chỉ hay hồ sơ bệnh án lên diễn đàn hoặc trong yêu cầu liên hệ.',
      'Danh sách bài đã lưu chỉ mình bạn thấy.'
    ],
    links: [],
    related: ['Làm sao sửa hoặc xoá bài của tôi?']
  },
  {
    id: 'contact_admin',
    keywords: ['lien he', 'quan tri', 'admin', 'gop y', 'bao loi', 'ho tro', 'phan hoi'],
    answer: [
      'Vào trang Liên hệ (thanh trên), chọn chủ đề (góp ý, lỗi kỹ thuật, tài khoản…), ghi tiêu đề và nội dung rồi gửi.',
      'Yêu cầu có trạng thái Mới, Đang xử lý, Đã xong. Khi quản trị viên trả lời, bạn nhận thông báo và trao đổi tiếp ngay trên trang đó.'
    ],
    links: [{ to: '/lien-he', label: 'Mở trang Liên hệ' }],
    related: ['Báo cáo bài viết sai ở đâu?']
  }
]

const ALL_RELATED = KNOWLEDGE.flatMap((k) => k.related)

// Luật an toàn chạy trước mọi thứ: trợ lý không tư vấn y khoa
// Chỉ dùng cụm đủ rõ: bỏ dấu rồi thì "bi ngat" (ngắt / ngất) hay "tu tu" (từ từ / tự tử) bị lẫn
const EMERGENCY = ['cap cuu', 'kho tho', 'ngat xiu', 'lim di', 'bat tinh', 'dot quy', 'dau nguc', 'co giat', 'chay mau nhieu', 'tu sat', 'muon chet', 'ngo doc']
const MEDICAL = ['bi benh gi', 'benh gi', 'chan doan', 'uong thuoc', 'thuoc gi', 'lieu thuoc', 'trieu chung', 'co sao khong', 'co nguy hiem', 'nen dieu tri', 'chua benh', 'ke don', 'xet nghiem nay']
const GREETING = ['xin chao', 'chao', 'hello', 'hi', 'alo', 'chao ban']
const THANKS = ['cam on', 'thank', 'thanks']

const reply = (source, answer, extra = {}) => ({ source, answer, links: [], suggestions: [], handoff: false, ...extra })

export function answerQuestion(question) {
  const q = normalize(question)

  if (has(q, EMERGENCY)) {
    return reply('rule', [
      'Nếu bạn hoặc người bên cạnh đang có dấu hiệu nguy hiểm (khó thở, đau ngực, ngất, co giật, chảy máu nhiều…), hãy gọi cấp cứu 115 hoặc đến cơ sở y tế gần nhất ngay.',
      'Trợ lý chỉ trả lời về cách dùng Doc Forum và không thể hỗ trợ trường hợp khẩn cấp.'
    ], { tone: 'warning' })
  }
  if (has(q, MEDICAL)) {
    return reply('rule', [
      'Trợ lý không tư vấn hay chẩn đoán bệnh. Hãy hỏi trực tiếp bác sĩ hoặc cơ sở y tế.',
      'Bạn có thể đọc trải nghiệm khám của người khác để chọn bác sĩ, hoặc mở một bài thảo luận để hỏi kinh nghiệm đi khám (không phải chẩn đoán qua mạng).'
    ], {
      links: [
        { to: '/forum', label: 'Tìm bác sĩ' },
        { to: '/forum?loai=thao-luan', label: 'Xem thảo luận' }
      ]
    })
  }
  if (q.split(' ').length <= 3 && has(q, THANKS)) {
    return reply('rule', ['Không có gì. Nếu cần gì thêm về Doc Forum, bạn cứ hỏi nhé.'], { suggestions: STARTER_QUESTIONS.slice(0, 3) })
  }
  if (q.split(' ').length <= 3 && has(q, GREETING)) {
    return reply('rule', ['Chào bạn! Mình là trợ lý của Doc Forum, trả lời các câu hỏi về cách dùng trang: đăng bài, điểm bác sĩ, lưu bài, tài khoản, liên hệ quản trị viên…'], {
      suggestions: STARTER_QUESTIONS.slice(0, 4)
    })
  }

  // Tra câu hỏi thường gặp: mỗi cụm từ khoá khớp được 1 điểm, cụm dài (nhiều chữ) được thêm điểm
  const scored = KNOWLEDGE.map((k) => ({
    k,
    score: k.keywords.reduce((sum, w) => (has(q, [w]) ? sum + 1 + (w.split(' ').length - 1) * 0.5 : sum), 0)
  }))
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)

  if (scored.length) {
    const best = scored[0].k
    const others = scored.slice(1, 3).map((x) => x.k.related[0] || null)
    const suggestions = [...new Set([...best.related, ...others].filter((s) => s && normalize(s) !== q))].slice(0, 3)
    return reply('faq', best.answer, { links: best.links, suggestions, topic: best.id })
  }

  // Chưa có câu trả lời: chuyển cho quản trị viên (giai đoạn sau sẽ gọi mô hình ngôn ngữ ở đây)
  return reply('none', [
    'Mình chưa có câu trả lời cho câu hỏi này. Bạn có thể gửi câu hỏi cho quản trị viên, họ sẽ trả lời trên trang Liên hệ.'
  ], { handoff: true, suggestions: STARTER_QUESTIONS.slice(0, 3) })
}

export const assistantInfo = { starters: STARTER_QUESTIONS, topics: KNOWLEDGE.length, related: ALL_RELATED.length }
