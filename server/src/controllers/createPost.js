import { ObjectId } from 'mongodb'
import { UserModel } from '~/models/user'
import { PostModel, kindOf, pickPostFields, canViewPost, isPublicPost, statusOf } from '~/models/postModel'
import { NotificationModel } from '~/models/notification'
import { DoctorModel, doctorFieldsForPost } from '~/models/doctorModel'
import { DirectoryError, resolveReviewDoctor } from '~/services/directoryService'
import { notify, notifyAdmins, snippet, SYSTEM_SENDER } from '~/services/notificationService'
import { assessEdit, assessPost, historyEntry, postForViewer, withFlag } from '~/services/moderationService'
import { env } from '~/config/environment'
import { enqueueReview, shouldReview } from '~/rag/queue'
import { REPORT_REASONS, ReportModel } from '~/models/reportModel'
import { emitToAdmins } from '~/sockets/realtime'
import { isDoctorAccount, notifyReviewedDoctor } from '~/services/doctorAccountService'

const titleOf = (post) => snippet(post?.title || post?.content || 'bài viết', 50)
const NOT_PUBLIC = 'Bài viết này đang chờ duyệt hoặc đã bị ẩn nên chưa thể thích, bình luận hay lưu.'
const flagCodes = (flags) => flags.map((f) => f.code)

// Báo quản trị viên có bài vào hàng chờ duyệt
const announcePending = async (post, postId, user, flags, isEdit = false) => {
  const why = flags
    .slice(0, 2)
    .map((f) => f.label.toLowerCase())
    .join('; ')
  await notifyAdmins(
    { type: 'post_pending', link: '/admin/duyet-bai', postId, message: `${isEdit ? 'Bài vừa sửa' : 'Bài mới'} chờ duyệt: “${titleOf(post)}”${why ? ` (${why})` : ''}` },
    user
  )
  emitToAdmins('moderation:changed', { postId: String(postId) })
}

// Báo bạn bè có bài mới (chỉ khi bài thật sự công khai)
export const announceToFriends = async (post, postId, author) => {
  const friends = await UserModel.getFriends(author._id)
  await notify(
    friends.map((friend) => ({
      userId: friend._id,
      type: 'new_post',
      postId,
      message: `${author.name} đã ${kindOf(post) === 'discussion' ? 'mở thảo luận' : 'đăng bài viết'} mới: “${snippet(post.title, 50)}”`
    })),
    author
  )
}

export const postController = {
  async createPost(req, res) {
    try {
      const { _id, name, email, avatar } = req.user
      const kind = kindOf(req.body)
      const fields = pickPostFields(kind, req.body)
      if (!String(fields.title || '').trim()) return res.status(400).json({ message: 'Tiêu đề không được để trống' })
      if (!String(fields.content || '').trim()) return res.status(400).json({ message: 'Nội dung không được để trống' })

      // Bài đánh giá phải gắn với một bác sĩ trong danh bạ (chọn có sẵn hoặc đề xuất mới)
      let doctorFields = {}
      // Tài khoản bác sĩ không viết bài đánh giá (tránh xung đột lợi ích), vẫn mở thảo luận được
      if (kind === 'review' && isDoctorAccount(req.user)) return res.status(403).json({ message: 'Tài khoản bác sĩ không viết bài đánh giá. Bạn vẫn mở thảo luận và bình luận được.' })
      if (kind === 'review') {
        const doctor = await resolveReviewDoctor(req.body, req.user)
        if (!doctor) return res.status(400).json({ message: 'Hãy chọn bác sĩ trong danh bạ hoặc đề xuất bác sĩ mới.' })
        doctorFields = doctorFieldsForPost(doctor)
      }

      // Tài khoản bác sĩ: bài thảo luận hiện nhãn "Bác sĩ" cạnh tên người viết
      const author = { _id, name, email, avatar, ...(req.user.doctorId ? { doctorId: req.user.doctorId } : {}) }
      // Chấm rủi ro: bài dính cờ vào hàng chờ duyệt, chưa hiện công khai và chưa tính điểm bác sĩ
      const { status, flags } = await assessPost({ ...fields, ...doctorFields, kind, author }, { user: req.user })
      const postData = {
        ...fields,
        ...doctorFields,
        kind,
        author,
        status,
        ...(status === 'published' ? { publishedAt: new Date() } : {}),
        moderation: {
          flags,
          mode: env.MODERATION_MODE,
          history: [historyEntry(status === 'pending' ? 'held' : 'published', null, { flags: flagCodes(flags) })]
        }
      }

      const result = await PostModel.createNew(postData)
      const postId = result.insertedId

      if (status === 'published') {
        // Tính lại hồ sơ bác sĩ (điểm TB, chuyên khoa, nơi làm việc) và báo bạn bè
        if (kind === 'review') {
          await DoctorModel.recompute(doctorFields.doctorId)
          await notifyReviewedDoctor(postData, postId)
        }
        await announceToFriends(postData, postId, author)
      } else {
        await announcePending(postData, postId, req.user, flags)
      }
      // Lớp AI (RAG + model ngôn ngữ) phân tích nền, kết quả hiện ở trang Duyệt bài
      if (shouldReview(status)) enqueueReview(postId, 'create')

      return res.status(201).json({
        message: status === 'pending' ? 'Bài viết đang chờ quản trị viên duyệt' : 'Tạo bài viết thành công',
        postId,
        status,
        flags: flags.map(({ code, label }) => ({ code, label })),
        doctorVerified: Boolean(doctorFields.doctorVerified)
      })
    } catch (error) {
      if (error instanceof DirectoryError) return res.status(error.status).json({ message: error.message })
      console.error('❌ Lỗi tạo bài viết:', error)
      return res.status(500).json({ error: error.message })
    }
  },

  async getAllPosts(req, res) {
    try {
      const posts = await PostModel.getAll()
      return res.status(200).json(posts.map((p) => postForViewer(p, null)))
    } catch (error) {
      console.error('❌ Lỗi khi lấy bài viết:', error)
      return res.status(500).json({ error: error.message })
    }
  },
  async getUserById(req, res) {
    try {
      const { id } = req.params
      const user = await UserModel.findById(id)

      if (!user) {
        return res.status(404).json({ message: 'User not found' })
      }

      return res.status(200).json({ user })
    } catch (error) {
      console.error('❌ getUserById error:', error)
      return res.status(500).json({ error: error.message })
    }
  },
  async getPostsByUser(req, res) {
    try {
      const { userId } = req.params
      // Tác giả (và quản trị viên) thấy cả bài đang chờ duyệt / bị từ chối / tạm ẩn của mình
      const own = Boolean(req.user && (req.user.isAdmin || String(req.user._id) === String(userId)))
      const posts = await PostModel.findByUserId(userId, { includeHidden: own })

      return res.status(200).json({ posts: posts.map((p) => postForViewer(p, req.user)) })
    } catch (error) {
      console.error('❌ Lỗi khi lấy bài viết theo user:', error)
      return res.status(500).json({ error: error.message })
    }
  },
  async likePost(req, res) {
    try {
      const { postId } = req.params
      const userId = req.user._id

      const post = await PostModel.findById(postId)
      if (!post) {
        return res.status(404).json({ message: 'Không tìm thấy bài viết' })
      }
      if (!isPublicPost(post)) return res.status(403).json({ message: NOT_PUBLIC })

      const hasLiked = post.likes?.some((id) => id.toString() === userId.toString())

      let updatedPost
      const authorId = post.author?._id
      if (hasLiked) {
        updatedPost = await PostModel.unlikePost(postId, userId)
        if (authorId) await NotificationModel.removeLike(authorId, userId, postId).catch(() => {})
      } else {
        updatedPost = await PostModel.likePost(postId, userId)
        if (authorId && String(authorId) !== String(userId)) {
          // Thích → bỏ thích → thích lại không sinh nhiều thông báo
          await NotificationModel.removeLike(authorId, userId, postId).catch(() => {})
          await notify([{ userId: authorId, type: 'post_like', postId, message: `${req.user.name} đã thích bài viết của bạn: “${titleOf(post)}”` }], req.user)
        }
      }

      return res.status(200).json({
        liked: !hasLiked,
        totalLikes: updatedPost.likes?.length || 0,
        message: hasLiked ? 'Đã bỏ like' : 'Đã like'
      })
    } catch (error) {
      console.error('❌ Lỗi khi like bài viết:', error)
      return res.status(500).json({ message: error.message })
    }
  },
  async addComment(req, res) {
    try {
      const { postId } = req.params
      const { content, imageUrl } = req.body
      const { _id, name, avatar } = req.user

      if (!content && !imageUrl) {
        return res.status(400).json({ message: 'Bình luận không được để trống' })
      }

      const post = await PostModel.findById(postId)
      if (!post) return res.status(404).json({ message: 'Không tìm thấy bài viết' })
      if (!isPublicPost(post)) return res.status(403).json({ message: NOT_PUBLIC })

      const commentData = {
        user: { _id, name, avatar, doctorId: req.user.doctorId },
        content: content || '',
        imageUrl: imageUrl || ''
      }

      const newComment = await PostModel.addComment(postId, commentData)

      await notify([{ userId: post?.author?._id, type: 'post_comment', postId, message: `${name} đã bình luận bài viết của bạn: “${snippet(content) || 'một ảnh'}”` }], req.user)

      return res.status(201).json({ comment: newComment })
    } catch (error) {
      console.error('❌ Lỗi khi thêm bình luận:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  async replyComment(req, res) {
    try {
      const { postId, commentId } = req.params
      const { content, imageUrl } = req.body
      const { _id, name, avatar } = req.user

      if (!content && !imageUrl) {
        return res.status(400).json({ message: 'Nội dung hoặc ảnh không được để trống' })
      }

      const target = await PostModel.findById(postId)
      if (!target) return res.status(404).json({ message: 'Không tìm thấy bài viết' })
      if (!isPublicPost(target)) return res.status(403).json({ message: NOT_PUBLIC })

      const replyData = {
        user: { _id, name, avatar, doctorId: req.user.doctorId },
        content: content || '',
        imageUrl: imageUrl || ''
      }

      const newReply = await PostModel.addReply(postId, commentId, replyData)

      // Báo cho người viết bình luận gốc, và cho chủ bài nếu là người khác
      const post = await PostModel.findById(postId)
      const parent = post?.comments?.find((c) => String(c._id) === String(commentId))
      const parentAuthor = parent?.user?._id
      const items = [{ userId: parentAuthor, type: 'comment_reply', postId, message: `${name} đã trả lời bình luận của bạn: “${snippet(content) || 'một ảnh'}”` }]
      if (post?.author?._id && String(post.author._id) !== String(parentAuthor)) {
        items.push({ userId: post.author._id, type: 'post_comment', postId, message: `${name} đã trả lời một bình luận trong bài viết của bạn: “${titleOf(post)}”` })
      }
      await notify(items, req.user)

      return res.status(201).json({ reply: newReply })
    } catch (error) {
      console.error('❌ Lỗi khi trả lời bình luận:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  // GET /v1/posts/saved — bài đã lưu của người đang đăng nhập (mới lưu trước)
  async getSavedPosts(req, res) {
    try {
      const me = await UserModel.findById(req.user._id)
      const ids = [...(me?.savedPosts || [])].reverse()
      const posts = await PostModel.findManyByIds(ids)
      return res.status(200).json({ posts: posts.map((p) => postForViewer(p, null)), savedIds: posts.map((p) => String(p._id)) })
    } catch (error) {
      console.error('❌ Lỗi khi lấy bài đã lưu:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  // POST /v1/posts/:postId/save — lưu / bỏ lưu (bật tắt), áp dụng cho cả bài đánh giá và bài thảo luận
  async toggleSave(req, res) {
    try {
      const { postId } = req.params
      if (!ObjectId.isValid(postId)) return res.status(400).json({ message: 'ID bài viết không hợp lệ' })
      const me = await UserModel.findById(req.user._id)
      const wasSaved = (me?.savedPosts || []).some((id) => String(id) === String(postId))
      if (wasSaved) {
        await UserModel.pullFromArray(req.user._id, 'savedPosts', postId)
      } else {
        const post = await PostModel.findById(postId)
        if (!post) return res.status(404).json({ message: 'Không tìm thấy bài viết' })
        if (!isPublicPost(post)) return res.status(403).json({ message: NOT_PUBLIC })
        await UserModel.pushToArray(req.user._id, 'savedPosts', postId)
      }
      return res.status(200).json({ saved: !wasSaved, message: wasSaved ? 'Đã bỏ lưu bài viết' : 'Đã lưu bài viết' })
    } catch (error) {
      console.error('❌ Lỗi khi lưu bài viết:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  // GET /v1/posts/:postId/report — người đang đăng nhập đã báo cáo bài này chưa
  async getMyReport(req, res) {
    try {
      const { postId } = req.params
      if (!ObjectId.isValid(postId)) return res.status(400).json({ message: 'ID bài viết không hợp lệ' })
      const report = await ReportModel.findByReporter(postId, req.user._id)
      return res.status(200).json({ reported: Boolean(report), report })
    } catch (error) {
      console.error('❌ Lỗi khi xem báo cáo:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  // POST /v1/posts/:postId/report { reason, detail } — báo cáo bài của người khác, mỗi người một lần
  async reportPost(req, res) {
    try {
      const { postId } = req.params
      if (!ObjectId.isValid(postId)) return res.status(400).json({ message: 'ID bài viết không hợp lệ' })
      const reason = REPORT_REASONS.includes(req.body?.reason) ? req.body.reason : null
      const detail = String(req.body?.detail || '')
        .replace(/\r\n/g, '\n')
        .trim()
        .slice(0, 500)
      if (!reason) return res.status(400).json({ message: 'Hãy chọn lý do báo cáo.' })
      if (reason === 'other' && detail.length < 10) return res.status(400).json({ message: 'Hãy mô tả vấn đề (ít nhất 10 ký tự).' })

      const post = await PostModel.findById(postId)
      if (!post || !isPublicPost(post)) return res.status(404).json({ message: 'Bài viết không tồn tại hoặc đã bị gỡ.' })
      if (String(post.author?._id) === String(req.user._id)) return res.status(400).json({ message: 'Bạn không thể báo cáo bài của chính mình.' })

      const report = await ReportModel.create({ postId, reporter: req.user, reason, detail })
      await notifyAdmins({ type: 'post_report', link: '/admin/bai-viet?loc=bao-cao', postId, message: `${req.user.name} đã báo cáo bài viết “${titleOf(post)}”` }, req.user)
      emitToAdmins('reports:changed', { postId })

      // Đủ số báo cáo đang mở: tạm ẩn bài chờ quản trị viên xem (không xoá, không phạt người viết)
      const open = await ReportModel.countOpen(postId)
      if (open >= env.REPORT_HIDE_THRESHOLD) {
        await PostModel.setStatus(postId, 'hidden', {
          flags: withFlag(post.moderation?.flags, 'reported', `${open} báo cáo đang mở`),
          entry: historyEntry('auto_hidden', null, { reports: open })
        })
        if (kindOf(post) === 'review') await DoctorModel.syncForPost(post)
        await notify(
          [
            {
              userId: post.author?._id,
              type: 'post_hidden',
              postId,
              message: `Bài “${titleOf(post)}” tạm ẩn vì có nhiều báo cáo. Quản trị viên sẽ xem lại sớm.`
            }
          ],
          SYSTEM_SENDER
        )
        emitToAdmins('moderation:changed', { postId })
        enqueueReview(postId, 'reported')
      }
      return res.status(201).json({ reported: true, report, message: 'Đã gửi báo cáo cho quản trị viên.' })
    } catch (error) {
      if (error.message === 'DUPLICATE') return res.status(409).json({ message: 'Bạn đã báo cáo bài này rồi. Quản trị viên đang xem xét.' })
      console.error('❌ Lỗi khi báo cáo bài viết:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  async getPostById(req, res) {
    try {
      const { postId } = req.params
      if (!ObjectId.isValid(postId)) return res.status(404).json({ message: 'Không tìm thấy bài viết' })
      const post = await PostModel.findById(postId)

      // Bài chưa công khai: chỉ tác giả và quản trị viên mở được
      if (!post || !canViewPost(post, req.user)) {
        return res.status(404).json({ message: 'Không tìm thấy bài viết' })
      }

      return res.status(200).json(postForViewer(post, req.user))
    } catch (error) {
      console.error('❌ Lỗi khi lấy chi tiết bài viết:', error)
      return res.status(500).json({ message: error.message })
    }
  },
  async updatePost(req, res) {
    try {
      const { postId } = req.params
      const { title, content } = req.body
      if (title !== undefined && !String(title).trim()) {
        return res.status(400).json({ message: 'Tiêu đề không được để trống' })
      }
      if (content !== undefined && !String(content).trim()) {
        return res.status(400).json({ message: 'Nội dung không được để trống' })
      }

      const before = await PostModel.findById(postId)
      if (!before) return res.status(404).json({ message: 'Bài viết không tồn tại' })
      if (String(before.author?._id) !== String(req.user._id)) return res.status(403).json({ message: 'Bạn không có quyền sửa bài viết này' })
      // Đổi bác sĩ: chọn lại trong danh bạ hoặc đề xuất mới; không gửi gì thì giữ bác sĩ cũ
      const kind = kindOf(before)
      const doctor = kind === 'review' ? await resolveReviewDoctor(req.body, req.user, before.doctorId) : null
      const doctorFields = doctor ? doctorFieldsForPost(doctor) : {}

      // Chấm lại bản sau khi sửa: có thể đưa bài về hàng chờ (xem assessEdit)
      const verdict = await assessEdit(before, { ...before, ...pickPostFields(kind, req.body), ...doctorFields }, req.user)
      await PostModel.updateById(postId, req.user._id, req.body, doctorFields)
      const prevStatus = statusOf(before)
      await PostModel.setStatus(postId, verdict.status, {
        flags: verdict.flags,
        entry: verdict.changed ? historyEntry(prevStatus === 'rejected' ? 'resubmitted' : 'held', null, { flags: flagCodes(verdict.flags), edit: true }) : null,
        extra: verdict.status === 'published' && !before.publishedAt && prevStatus !== 'published' ? { publishedAt: new Date() } : {}
      })
      const updated = await PostModel.findById(postId)
      if (verdict.changed) await announcePending(updated, postId, req.user, verdict.flags, true)
      if (shouldReview(verdict.status)) enqueueReview(postId, 'edit')
      // Đổi điểm / đổi bác sĩ: tính lại cả hồ sơ cũ và mới
      if (kindOf(before) === 'review') {
        await DoctorModel.syncForPost(before)
        if (String(updated?.doctorId || updated?.doctor) !== String(before?.doctorId || before?.doctor)) await DoctorModel.syncForPost(updated)
      }
      return res.status(200).json(postForViewer(updated, req.user))
    } catch (error) {
      if (error instanceof DirectoryError) return res.status(error.status).json({ message: error.message })
      if (error.message === 'NOT_FOUND') {
        return res.status(404).json({ message: 'Bài viết không tồn tại' })
      }
      if (error.message === 'FORBIDDEN') {
        return res.status(403).json({ message: 'Bạn không có quyền sửa bài viết này' })
      }
      console.error('❌ Lỗi khi cập nhật bài viết:', error)
      return res.status(500).json({ message: error.message })
    }
  },

  async deletePost(req, res) {
    try {
      const { postId } = req.params
      const userId = req.user._id // lấy từ verifyFirebaseToken

      const before = await PostModel.findById(postId)
      const deleted = await PostModel.deleteById(postId, userId)

      if (!deleted) {
        return res.status(400).json({ message: 'Không thể xoá bài viết' })
      }
      if (kindOf(before) === 'review') await DoctorModel.syncForPost(before)

      return res.status(200).json({ message: 'Xoá bài viết thành công' })
    } catch (error) {
      if (error.message === 'NOT_FOUND') {
        return res.status(404).json({ message: 'Bài viết không tồn tại' })
      }
      if (error.message === 'FORBIDDEN') {
        return res.status(403).json({ message: 'Bạn không có quyền xoá bài viết này' })
      }
      console.error('❌ Lỗi khi xoá bài viết:', error)
      return res.status(500).json({ message: error.message })
    }
  }
}
