// Hướng dẫn dùng Doc Forum: nguồn kiến thức chung của trợ lý.
//   - assistantService.js dùng để trả lời theo từ khoá (khi chưa bật AI hoặc AI lỗi)
//   - rag/indexer.js lập chỉ mục thành các đoạn kind = 'guide' để trợ lý AI truy xuất theo nghĩa
// Sửa nội dung ở đây rồi chạy `npm run rag:index` để AI dùng bản mới (máy chủ cũng tự cập nhật ở câu hỏi đầu tiên sau khi khởi động).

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
export const KNOWLEDGE = [
  {
    id: 'post_review',
    title: 'Kể trải nghiệm khám (đăng bài đánh giá)',
    keywords: ['ke trai nghiem', 'dang bai', 'viet bai', 'danh gia bac si', 'cham sao', 'dang danh gia', 'tao bai'],
    answer: [
      'Để kể một lần đi khám: đăng nhập bằng Google, vào Bảng tin, ở tab "Đánh giá bác sĩ" bấm "Kể trải nghiệm".',
      'Gõ tên bác sĩ hoặc tên bệnh viện để chọn bác sĩ trong danh bạ (không cần dấu). Chưa có trong danh bạ thì bấm "Thêm bác sĩ mới", ghi đủ họ tên và nơi làm việc: bác sĩ đó hiện "Chưa xác minh" cho tới khi quản trị viên đối chiếu với nguồn công khai.',
      'Rồi chọn chuyên khoa, chấm sao (không bắt buộc), viết tiêu đề và lời kể. Có thể thêm một ảnh minh hoạ. Bấm "Xem trước" để xem bài hiện trên bảng tin thế nào rồi "Đăng bài".'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Điểm của bác sĩ được tính thế nào?', 'Làm sao sửa hoặc xoá bài của tôi?']
  },
  {
    id: 'discussion',
    title: 'Bài thảo luận khác bài đánh giá',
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
    title: 'Điểm bác sĩ và bảng xếp hạng',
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
    title: 'Lưu bài để đọc lại',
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
    title: 'Sửa hoặc xoá bài của mình',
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
    title: 'Báo cáo bài viết sai phạm',
    keywords: ['bao cao', 'to cao', 'vi pham', 'bai sai', 'noi dung sai', 'xuc pham', 'spam', 'ghi sai'],
    answer: [
      'Báo cáo ngay trên bài: bấm nút ba chấm ở chân thẻ bài và chọn "Báo cáo bài", hoặc mở bài rồi bấm "Báo cáo" ở cuối bài. Chọn lý do (thông tin sai, xúc phạm, quảng cáo, lộ thông tin cá nhân, lời khuyên y khoa nguy hiểm…) và ghi thêm nếu cần. Áp dụng cho cả bài đánh giá và bài thảo luận.',
      'Chỉ báo cáo được bài của người khác, mỗi bài một lần. Người viết không biết ai đã báo cáo. Khi quản trị viên gỡ bài hoặc giữ lại bài, bạn nhận thông báo kết quả.'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Làm sao sửa hoặc xoá bài của tôi?']
  },
  {
    id: 'moderation',
    title: 'Duyệt bài: vì sao bài chưa hiện, bị từ chối, tạm ẩn',
    keywords: ['cho duyet', 'duyet bai', 'chua hien', 'khong thay bai', 'bai bi an', 'tu choi', 'bi tu choi', 'tam an', 'kiem duyet', 'gui lai'],
    answer: [
      'Phần lớn bài đăng hiện ngay. Bài chỉ vào hàng chờ duyệt khi có dấu hiệu cần người xem trước: bài đầu tiên của bạn, bác sĩ chưa được xác minh trong danh bạ, có số điện thoại, email hoặc đường link, lời lẽ nặng nề, cáo buộc nghiêm trọng (lừa đảo, nhận phong bì…), chấm điểm thấp nhưng kể quá ngắn, hoặc đăng dồn dập. Trong lúc chờ, chỉ bạn và quản trị viên thấy bài; bài chưa tính vào điểm bác sĩ.',
      'Bạn xem trạng thái ở trang cá nhân (nhãn "Chờ duyệt", "Chưa được đăng", "Tạm ẩn") và nhận thông báo khi có kết quả. Bài bị từ chối có kèm lý do; sửa lại bài là tự gửi duyệt lại. Bài bị nhiều người báo cáo sẽ tạm ẩn cho tới khi quản trị viên xem xong.'
    ],
    links: [],
    related: ['Làm sao sửa hoặc xoá bài của tôi?', 'Báo cáo bài viết sai ở đâu?']
  },
  {
    id: 'login',
    title: 'Đăng nhập bằng Google',
    keywords: ['dang nhap', 'dang ky', 'tai khoan', 'google', 'dang xuat', 'khong dang nhap duoc'],
    answer: [
      'Người bệnh và người nhà đăng nhập bằng tài khoản Google, không cần đăng ký riêng. Khách vẫn đọc được mọi bài, tìm bác sĩ và xem xếp hạng.',
      'Cần đăng nhập để kể trải nghiệm, bình luận, thích, lưu bài, kết bạn và nhắn tin. Tên Google của bạn hiện công khai trên bài và bình luận.',
      'Bác sĩ có tên trong danh bạ không dùng Google mà đăng nhập bằng tài khoản bác sĩ riêng: trong hộp đăng nhập chọn "Bạn là bác sĩ?".'
    ],
    links: [],
    related: ['Tôi là bác sĩ, đăng nhập thế nào?', 'Ảnh đại diện của tôi lấy từ đâu?', 'Tài khoản bị khoá thì làm gì?']
  },
  {
    id: 'doctor_account',
    title: 'Tài khoản bác sĩ',
    keywords: [
      'tai khoan bac si',
      'toi la bac si',
      'ban la bac si',
      'bac si dang nhap',
      'dang nhap bac si',
      'mat khau tam',
      'doi mat khau',
      'quen mat khau',
      'trang bac si',
      'ten dang nhap'
    ],
    answer: [
      'Mỗi bác sĩ đã xác minh trong danh bạ có sẵn một tài khoản bác sĩ do hệ thống tạo. Tên đăng nhập có dạng "bs." và họ tên viết liền không dấu, ví dụ bs.nguyenvanan. Quản trị viên trao tên đăng nhập và mật khẩu tạm cho bác sĩ.',
      'Cách đăng nhập: bấm "Đăng nhập", chọn "Bạn là bác sĩ? Đăng nhập tài khoản bác sĩ", nhập tên đăng nhập và mật khẩu. Lần đầu hãy đổi mật khẩu tạm ở "Trang bác sĩ của tôi" (menu tài khoản). Quên mật khẩu thì liên hệ quản trị viên để được cấp mật khẩu tạm mới.',
      'Tài khoản bác sĩ được báo ngay khi có bài đánh giá mới về mình, tự đổi ảnh hồ sơ (ảnh hiện trên mọi bài đánh giá về bác sĩ đó), đọc bài, mở thảo luận và bình luận. Bác sĩ không viết bài đánh giá; bài sai sự thật thì dùng nút Báo cáo.'
    ],
    links: [{ to: '/bac-si', label: 'Trang bác sĩ' }],
    related: ['Phản hồi của bác sĩ hiện ở đâu?', 'Làm sao liên hệ quản trị viên?']
  },
  {
    id: 'doctor_reply',
    title: 'Phản hồi của bác sĩ trong bình luận',
    keywords: ['bac si tra loi', 'bac si phan hoi', 'phan hoi cua bac si', 'nhan bac si', 'binh luan cua bac si', 'bac si binh luan'],
    answer: [
      'Bình luận của tài khoản bác sĩ có nhãn "Bác sĩ" cạnh tên; nếu đó là chính bác sĩ được đánh giá trong bài thì nhãn ghi "Bác sĩ được đánh giá".',
      'Trong tab Bình luận, phản hồi của bác sĩ được đưa lên đầu ở mục "Bác sĩ phản hồi" và có khung nổi bật. Trên bảng tin, bài có bác sĩ trả lời hiện dòng "BS. … đã phản hồi"; bấm vào để mở thẳng phản hồi đó.',
      'Phản hồi của bác sĩ trên diễn đàn là trao đổi chung, không thay cho buổi khám hay lời khuyên y khoa trực tiếp.'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Tôi là bác sĩ, đăng nhập thế nào?']
  },
  {
    id: 'banned',
    title: 'Tài khoản bị khoá',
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
    title: 'Tên và ảnh đại diện',
    keywords: ['anh dai dien', 'avatar', 'doi ten', 'ten hien thi', 'doi anh'],
    answer: [
      'Tên và ảnh đại diện lấy từ tài khoản Google của bạn. Muốn đổi, hãy đổi trên Google rồi đăng xuất và đăng nhập lại Doc Forum; ảnh mới sẽ được cập nhật khi đăng nhập.',
      'Tài khoản bác sĩ dùng tên và ảnh của hồ sơ trong danh bạ (ảnh từ Hello Bacsi). Bác sĩ tự đổi ảnh ở "Trang bác sĩ của tôi".'
    ],
    links: [],
    related: ['Làm sao liên hệ quản trị viên?']
  },
  {
    id: 'friends_chat',
    title: 'Kết bạn và nhắn tin',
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
    title: 'Thông báo',
    keywords: ['thong bao', 'chuong', 'khong nhan duoc thong bao'],
    answer: [
      'Chuông ở thanh trên báo ngay khi có người thích, bình luận, trả lời bình luận của bạn, gửi lời mời kết bạn, hoặc khi quản trị viên trả lời yêu cầu liên hệ. Số đỏ là số thông báo chưa đọc.'
    ],
    links: [],
    related: ['Làm sao lưu bài để đọc lại?']
  },
  {
    id: 'search',
    title: 'Tìm bác sĩ, lọc theo chuyên khoa và bệnh viện',
    keywords: ['tim bac si', 'tim kiem', 'loc', 'chuyen khoa', 'benh vien', 'tinh thanh', 'sap xep'],
    answer: [
      'Gõ tên bác sĩ, bệnh viện hoặc nội dung vào ô tìm ở thanh trên. Ở Bảng tin, dải lọc cho phép chọn chuyên khoa, bệnh viện (Doc Forum chỉ gồm bác sĩ ở Hà Nội) và cách sắp xếp (mới nhất, nhiều lượt thích, điểm cao nhất).',
      'Bấm tên bác sĩ trong bảng xếp hạng để xem hồ sơ và mọi bài viết về bác sĩ đó.'
    ],
    links: [{ to: '/forum', label: 'Mở bảng tin' }],
    related: ['Điểm của bác sĩ được tính thế nào?']
  },
  {
    id: 'privacy',
    title: 'Quyền riêng tư, thông tin cá nhân',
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
    title: 'Liên hệ quản trị viên',
    keywords: ['lien he', 'quan tri', 'admin', 'gop y', 'bao loi', 'ho tro', 'phan hoi'],
    answer: [
      'Vào trang Liên hệ (thanh trên), chọn chủ đề (góp ý, lỗi kỹ thuật, tài khoản…), ghi tiêu đề và nội dung rồi gửi.',
      'Yêu cầu có trạng thái Mới, Đang xử lý, Đã xong. Khi quản trị viên trả lời, bạn nhận thông báo và trao đổi tiếp ngay trên trang đó.'
    ],
    links: [{ to: '/lien-he', label: 'Mở trang Liên hệ' }],
    related: ['Báo cáo bài viết sai ở đâu?']
  }
]

// Các đường dẫn trong trang mà trợ lý được phép gợi ý
export const GUIDE_LINKS = [...new Map(KNOWLEDGE.flatMap((k) => k.links).map((l) => [l.to, l])).values()]
