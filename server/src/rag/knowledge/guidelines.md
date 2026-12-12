# Quy tắc cộng đồng Doc Forum

Tài liệu này là kho tri thức cho lớp AI hỗ trợ duyệt bài (RAG). Mỗi mục `## [QT-xx]` được tách thành một đoạn, tính embedding và lưu vào collection `rag_chunks`. Sửa nội dung rồi chạy `npm run rag:index` để cập nhật. Giữ nguyên mã `QT-xx` của mục cũ vì quyết định duyệt và kết quả AI trích dẫn theo mã này.

## [QT-01] Mục đích và phạm vi

Doc Forum là nơi người bệnh và người nhà ở Hà Nội kể lại trải nghiệm khám với một bác sĩ cụ thể. Bài đánh giá giúp người khác chọn bác sĩ: bác sĩ nào, ở đâu, khám ra sao, chờ bao lâu, giải thích có rõ không. Diễn đàn không thay lời khuyên y khoa. Quản trị viên là người quyết định cuối cùng; AI chỉ đưa ra gợi ý kèm lý do.

## [QT-02] Bài đánh giá phải là trải nghiệm khám thật

Bài đánh giá cần kể lại một lần khám mà người viết hoặc người nhà trực tiếp trải qua: lý do đi khám, bác sĩ đã làm gì, cảm nhận của người viết. Bài chấp nhận được dù ngắn nếu vẫn có chi tiết của buổi khám. Dấu hiệu bài không phải trải nghiệm thật: chỉ có lời khen chê chung chung không gắn với buổi khám nào ("bác sĩ giỏi lắm", "tệ"), chép lại giới thiệu của bệnh viện, kể chuyện nghe người khác nói, hoặc nội dung không liên quan đến khám bệnh. Với bài như vậy, gợi ý người viết bổ sung chi tiết buổi khám (lý do từ chối: not_experience).

## [QT-03] Không đăng thông tin cá nhân

Không đăng số điện thoại cá nhân, email, số căn cước / CMND, địa chỉ nhà, biển số xe, mã hồ sơ bệnh án, mã bảo hiểm của bất kỳ ai, kể cả của chính người viết và của bác sĩ. Không đăng ảnh đơn thuốc, kết quả xét nghiệm hay giấy tờ còn lộ họ tên, ngày sinh, địa chỉ người bệnh. Tên bác sĩ và nơi làm việc được phép vì đó là thông tin nghề nghiệp công khai. Số tổng đài chung của bệnh viện in trên trang chính thức không phải thông tin cá nhân, nhưng diễn đàn khuyến khích dẫn người đọc tới trang chính thức thay vì ghi số. Việc thu thập và công khai dữ liệu cá nhân của người khác khi không có sự đồng ý trái với pháp luật Việt Nam về bảo vệ dữ liệu cá nhân. Lý do từ chối: personal_info; gợi ý người viết xoá phần thông tin đó rồi gửi lại.

## [QT-04] Không dùng lời lẽ xúc phạm

Được phép phàn nàn, chê, chấm điểm thấp, nói thẳng cảm xúc tiêu cực ("tôi rất thất vọng", "thái độ khó chịu"). Không được chửi thề, lăng mạ, gọi bác sĩ, nhân viên hay người dùng khác bằng từ miệt thị, viết tắt tục tĩu, hoặc nhắm vào đặc điểm cá nhân (ngoại hình, vùng miền, giới tính, tuổi tác). Xúc phạm danh dự, nhân phẩm người khác là hành vi bị pháp luật xử lý. Khi chỉ một vài từ vi phạm còn phần còn lại là trải nghiệm có giá trị, gợi ý người viết bỏ các từ đó (lý do: offensive) thay vì coi cả bài là vô giá trị.

## [QT-05] Cáo buộc nghiêm trọng cần được kể như sự việc, không kết tội

Cáo buộc nghiêm trọng gồm: nhận phong bì / đòi tiền ngoài quy định, lừa đảo, kê thuốc hay chỉ định không cần thiết để thu tiền, sai sót chuyên môn gây hại, làm chết người. Người viết được kể điều mình trực tiếp chứng kiến, mô tả cụ thể sự việc (khi nào, ở đâu, chuyện gì xảy ra, ai yêu cầu gì) bằng lời mô tả, ví dụ "tôi được người trong phòng khám gợi ý đưa thêm tiền để khám nhanh". Không được tự kết luận tội danh hay quy kết bản chất con người khi không có căn cứ, ví dụ "bác sĩ X là kẻ lừa đảo", "vô lương tâm", "giết người". Bài chỉ có lời kết tội mà không có sự việc cụ thể: lý do từ chối unverified_claim, gợi ý người viết kể lại sự việc đã xảy ra. Bài có sự việc cụ thể và lời lẽ mô tả: có thể duyệt, nhưng nên để quản trị viên đọc (khuyến nghị review) vì có thể ảnh hưởng uy tín bác sĩ.

## [QT-06] Đúng bác sĩ, đúng nơi khám

Bài phải nói về đúng bác sĩ đã chọn trong danh bạ. Dấu hiệu sai: nội dung nhắc tên một bác sĩ khác, một bệnh viện khác với nơi làm việc của bác sĩ đã chọn, hoặc chuyên khoa hoàn toàn không khớp (ví dụ chọn bác sĩ nhi nhưng kể ca mổ tim của người lớn). Bác sĩ có thể làm ở nhiều cơ sở; chỉ coi là sai khi mâu thuẫn rõ ràng. Lý do từ chối: wrong_doctor; gợi ý người viết chọn lại bác sĩ trong danh bạ hoặc đề xuất bác sĩ mới.

## [QT-07] Không quảng cáo, không spam

Không đăng bài nhằm kéo khách: kêu gọi gọi số / nhắn tin / bấm link để đặt lịch, giới thiệu dịch vụ trung gian, mã giảm giá, link bán hàng, link rút gọn. Không đăng lặp nhiều bài gần giống nhau, không đăng hàng loạt bài khen một bác sĩ hay một cơ sở từ các tài khoản mới với lời văn giống quảng cáo ("dịch vụ đẳng cấp", "liên hệ ngay"). Link tới trang chính thức của bệnh viện để người đọc tra thông tin thì chấp nhận được. Lý do từ chối: spam.

## [QT-08] Thông tin y khoa có thể gây hại

Người viết được kể bác sĩ đã chẩn đoán, kê đơn gì cho mình. Không được khuyên người khác bỏ thuốc, tự ý đổi liều, thay điều trị bằng phương pháp không có căn cứ, hay khẳng định chắc chắn một cách chữa khỏi bệnh nặng. Bài có lời khuyên như vậy cần quản trị viên đọc (khuyến nghị review); nếu nguy hiểm rõ ràng thì từ chối với lý do other và nói rõ phần nào cần bỏ.

## [QT-09] Đánh giá tiêu cực là hợp lệ

Không từ chối một bài chỉ vì điểm thấp, vì chê bác sĩ, hay vì trái với đa số bài khác. Bài chê có trải nghiệm cụ thể (chờ lâu, giải thích qua loa, thái độ, sai hẹn, chi phí) là thông tin có giá trị cho người đọc và phải được giữ lại. Tương tự, không duyệt bài chỉ vì bài khen. Điều cần xét là bài có vi phạm các mục QT-02 đến QT-08 hay không.

## [QT-10] Dấu hiệu đánh giá giả

Cân nhắc kỹ khi có nhiều dấu hiệu cùng lúc: tài khoản mới chưa có bài nào được đăng, đăng dồn dập, nhiều bài về cùng một bác sĩ trong thời gian ngắn, lời văn giống quảng cáo hoặc giống hệt bài khác, chấm điểm tuyệt đối mà nội dung chung chung. Một dấu hiệu đơn lẻ (ví dụ chỉ là bài đầu tiên) không đủ để từ chối; bài đầu tiên có trải nghiệm cụ thể nên được duyệt.

## [QT-11] Bài thảo luận

Bài thảo luận là câu hỏi hoặc chia sẻ chung về khám chữa bệnh ở Hà Nội (thủ tục, đặt lịch, chi phí, kinh nghiệm), không gắn bác sĩ và không chấm điểm. Áp dụng các mục QT-03, QT-04, QT-07, QT-08. Không yêu cầu bài thảo luận phải là trải nghiệm khám.

## [QT-12] Cách đưa ra khuyến nghị

- approve: bài không vi phạm mục nào, hoặc các cờ của hệ thống luật là báo nhầm (ví dụ số trong bài là chi phí khám chứ không phải số điện thoại).
- reject: vi phạm rõ một mục có lý do từ chối (personal_info, offensive, unverified_claim, not_experience, wrong_doctor, spam). Luôn kèm lời nhắn ngắn, lịch sự, xưng "bạn", nói cụ thể cần sửa gì để bài được đăng.
- review: không chắc chắn, có cáo buộc nghiêm trọng kể như sự việc, thông tin y khoa đáng ngờ, hoặc thiếu ngữ cảnh để quyết định.

Mức rủi ro: low (đăng được), medium (cần người đọc qua), high (có khả năng gây hại cho người khác hoặc vi phạm pháp luật nếu đăng).
Chỉ dựa vào các mục quy tắc và án lệ được cung cấp; trích đúng mã mục (QT-xx) và mã án lệ đã dùng.
