import { ObjectId } from 'mongodb'
import { UserModel } from '~/models/user'
import { PostModel, kindOf, pickPostFields } from '~/models/postModel'
import { NotificationModel } from '~/models/notification'
import { DoctorModel } from '~/models/doctorModel'
import { notify, notifyAdmins, snippet } from '~/services/notificationService'
import { REPORT_REASONS, ReportModel } from '~/models/reportModel'
import { emitToAdmins } from '~/sockets/realtime'

const titleOf = (post) => snippet(post?.title || post?.content || 'bài viết', 50)

export const postController = {
  async createPost(req, res) {
    try {
      const { _id, name, email, avatar } = req.user
      const kind = kindOf(req.body)
      const fields = pickPostFields(kind, req.body)
      if (!String(fields.title || '').trim()) return res.status(400).json({ message: 'Tiêu đề không được để trống' })
      if (!String(fields.content || '').trim()) return res.status(400).json({ message: 'Nội dung không được để trống' })

      const postData = {
        ...fields,
        kind,
        author: { _id, name, email, avatar }
      }

      // 1. Tạo bài viết mới
      const result = await PostModel.createNew(postData)
      const postId = result.insertedId

      // Tính lại hồ sơ bác sĩ từ các bài viết (điểm TB, chuyên khoa, nơi làm việc)
      if (kind === 'review') await DoctorModel.recompute(fields.doctor)
      // 2. Lấy danh sách bạn bè của người dùng
      const friends = await UserModel.getFriends(_id)

      // 3. Tạo thông báo cho từng bạn bè
      await notify(
        friends.map((friend) => ({
          userId: friend._id,
          type: 'new_post',
          postId,
          message: `${name} đã ${kind === 'discussion' ? 'mở thảo luận' : 'đăng bài viết'} mới: “${snippet(fields.title, 50)}”`
        })),
        req.user
      )

      // 4. Trả về kết quả tạo bài viết
      return res.status(201).json({ message: 'Tạo bài viết thành công', postId })
    } catch (error) {
      console.error('❌ Lỗi tạo bài viết:', error)
      return res.status(500).json({ error: error.message })
    }
  },

  async getAllPosts(req, res) {
    try {
      const posts = await PostModel.getAll()
      return res.status(200).json(posts)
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
      const posts = await PostModel.findByUserId(userId)

      return res.status(200).json({ posts })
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

      const commentData = {
        user: { _id, name, avatar },
        content: content || '',
        imageUrl: imageUrl || ''
      }

      const newComment = await PostModel.addComment(postId, commentData)

      const post = await PostModel.findById(postId)
      await notify(
        [{ userId: post?.author?._id, type: 'post_comment', postId, message: `${name} đã bình luận bài viết của bạn: “${snippet(content) || 'một ảnh'}”` }],
        req.user
      )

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

      const replyData = {
        user: { _id, name, avatar },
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
      return res.status(200).json({ posts, savedIds: posts.map((p) => String(p._id)) })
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
      const detail = String(req.body?.detail || '').replace(/\r\n/g, '\n').trim().slice(0, 500)
      if (!reason) return res.status(400).json({ message: 'Hãy chọn lý do báo cáo.' })
      if (reason === 'other' && detail.length < 10) return res.status(400).json({ message: 'Hãy mô tả vấn đề (ít nhất 10 ký tự).' })

      const post = await PostModel.findById(postId)
      if (!post) return res.status(404).json({ message: 'Bài viết không tồn tại hoặc đã bị gỡ.' })
      if (String(post.author?._id) === String(req.user._id)) return res.status(400).json({ message: 'Bạn không thể báo cáo bài của chính mình.' })

      const report = await ReportModel.create({ postId, reporter: req.user, reason, detail })
      await notifyAdmins(
        { type: 'post_report', link: '/admin/bai-viet?loc=bao-cao', postId, message: `${req.user.name} đã báo cáo bài viết “${titleOf(post)}”` },
        req.user
      )
      emitToAdmins('reports:changed', { postId })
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
      const post = await PostModel.findById(postId)

      if (!post) {
        return res.status(404).json({ message: 'Không tìm thấy bài viết' })
      }

      return res.status(200).json(post)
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
      const updated = await PostModel.updateById(postId, req.user._id, req.body)
      // Đổi điểm / đổi tên bác sĩ: tính lại cả hồ sơ cũ và mới
      if (kindOf(before) === 'review') {
        await DoctorModel.recompute(before?.doctor)
        if (updated?.doctor !== before?.doctor) await DoctorModel.recompute(updated?.doctor)
      }
      return res.status(200).json(updated)
    } catch (error) {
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
      await DoctorModel.recompute(before?.doctor)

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
