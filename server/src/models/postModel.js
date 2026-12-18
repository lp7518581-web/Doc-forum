// src/models/post.js
import { GET_DB } from '~/config/mongodb'
import { ObjectId } from 'mongodb'
import { postChanged } from '~/services/postChanges'

const POST_COLLECTION_NAME = 'posts'

// Hai loại bài: 'review' = kể trải nghiệm khám có bác sĩ + chấm sao (bài cũ không có trường kind cũng là review),
// 'discussion' = thảo luận / chia sẻ chung, không bác sĩ, không chấm sao, chỉ bình luận.
export const POST_KINDS = ['review', 'discussion']
export const kindOf = (post) => (post?.kind === 'discussion' ? 'discussion' : 'review')
// Bác sĩ, nơi khám, tỉnh không nhận từ người viết: máy chủ chép từ danh bạ bác sĩ (doctorFieldsForPost)
const REVIEW_FIELDS = ['title', 'content', 'imageUrl', 'rating', 'tags']
const DISCUSSION_FIELDS = ['title', 'content', 'imageUrl', 'tags']

// Trạng thái duyệt (services/moderationService.js): 'published' | 'pending' | 'rejected' | 'hidden'.
// Bài cũ không có trường status coi như đã đăng, nên lọc bằng $nin thay vì so bằng 'published'.
export const POST_STATUSES = ['published', 'pending', 'rejected', 'hidden']
export const PUBLIC_POST = { status: { $nin: ['pending', 'rejected', 'hidden'] } }
export const statusOf = (post) => (POST_STATUSES.includes(post?.status) ? post.status : 'published')
export const isPublicPost = (post) => statusOf(post) === 'published'
// Người xem có được mở bài này không: bài công khai, hoặc là tác giả / quản trị viên
export const canViewPost = (post, user) => isPublicPost(post) || Boolean(user && (user.isAdmin || String(post?.author?._id) === String(user._id)))

// Chỉ giữ các trường hợp lệ với loại bài, để bài thảo luận không bao giờ mang điểm hay tên bác sĩ
export const pickPostFields = (kind, data = {}) => {
  const out = {}
  for (const field of kind === 'discussion' ? DISCUSSION_FIELDS : REVIEW_FIELDS) {
    if (data[field] !== undefined) out[field] = data[field]
  }
  return out
}

export const PostModel = {
  async createNew(data) {
    const newData = {
      ...data,
      createdAt: new Date(),
      updatedAt: new Date()
    }
    const result = await GET_DB().collection(POST_COLLECTION_NAME).insertOne(newData)
    postChanged(result.insertedId)
    return result
  },

  async getAll() {
    const result = await GET_DB().collection(POST_COLLECTION_NAME).find(PUBLIC_POST).sort({ createdAt: -1 }).toArray()

    return result
  },

  // includeHidden: tác giả xem trang của chính mình (hoặc quản trị viên) thì thấy cả bài chờ duyệt / bị từ chối
  async findByUserId(userId, { includeHidden = false } = {}) {
    const query = { 'author._id': userId, ...(includeHidden ? {} : PUBLIC_POST) }
    return await GET_DB().collection(POST_COLLECTION_NAME).find(query).sort({ createdAt: -1 }).toArray()
  },

  async findById(postId) {
    const db = GET_DB()
    const result = await db.collection(POST_COLLECTION_NAME).findOne({ _id: new ObjectId(postId) })

    if (result?.comments) {
      // Bình luận / trả lời của tài khoản bác sĩ: hiện ảnh hồ sơ hiện tại của bác sĩ (ảnh lưu lúc bình luận có thể đã cũ hoặc trống)
      const doctorIds = [
        ...new Set(result.comments.flatMap((c) => [c.user, ...(c.replies || []).map((r) => r.user)]).filter((u) => u?.doctorId).map((u) => String(u.doctorId)))
      ]
      const photos = new Map()
      if (doctorIds.length) {
        const docs = await db
          .collection('doctors')
          .find({ _id: { $in: doctorIds.filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id)) } }, { projection: { photoUrl: 1, ownPhotoUrl: 1 } })
          .toArray()
        docs.forEach((d) => photos.set(String(d._id), d.ownPhotoUrl || d.photoUrl || ''))
      }
      const person = (u) => ({
        _id: u._id.toString(),
        name: u.name,
        avatar: (u.doctorId && photos.get(String(u.doctorId))) || u.avatar,
        // Tài khoản bác sĩ: giao diện gắn nhãn "Bác sĩ" và đưa bình luận lên đầu
        ...(u.doctorId ? { doctorId: String(u.doctorId) } : {})
      })
      result.comments = result.comments
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
        .map((c) => ({
          ...c,
          _id: c._id.toString(),
          user: person(c.user),
          replies: (c.replies || []).map((r) => ({ ...r, _id: r._id ? String(r._id) : r._id, user: r.user?._id ? person(r.user) : r.user })),
          createdAt: c.createdAt
        }))
    }

    return result
  },

  async likePost(postId, userId) {
    const db = GET_DB()
    await db.collection(POST_COLLECTION_NAME).updateOne({ _id: new ObjectId(postId) }, { $addToSet: { likes: new ObjectId(userId) } })
    return this.findById(postId)
  },

  async unlikePost(postId, userId) {
    const db = GET_DB()
    await db.collection(POST_COLLECTION_NAME).updateOne({ _id: new ObjectId(postId) }, { $pull: { likes: new ObjectId(userId) } })
    return this.findById(postId)
  },

  async addComment(postId, commentData) {
    const db = GET_DB()

    const newComment = {
      _id: new ObjectId(),
      user: {
        _id: new ObjectId(commentData.user._id),
        name: commentData.user.name,
        avatar: commentData.user.avatar,
        // Người bình luận là tài khoản bác sĩ: hiện nhãn "Bác sĩ" cạnh tên
        ...(commentData.user.doctorId ? { doctorId: new ObjectId(String(commentData.user.doctorId)) } : {})
      },
      content: commentData.content,
      imageUrl: commentData.imageUrl || '',
      createdAt: new Date()
    }

    const result = await db.collection(POST_COLLECTION_NAME).updateOne({ _id: new ObjectId(postId) }, { $push: { comments: newComment } })

    if (result.modifiedCount === 0) {
      throw new Error('Không thể thêm bình luận, bài viết không tồn tại')
    }
    // Phản hồi của bác sĩ được đưa vào kho tri thức của trợ lý (rag/indexer.js → postChunk)
    if (newComment.user.doctorId) postChanged(postId)

    return {
      ...newComment,
      _id: newComment._id.toString(),
      user: {
        ...newComment.user,
        _id: newComment.user._id.toString()
      }
    }
  },

  async addReply(postId, commentId, replyData) {
    const db = GET_DB()

    const newReply = {
      _id: new ObjectId(),
      user: {
        _id: new ObjectId(replyData.user._id),
        name: replyData.user.name,
        avatar: replyData.user.avatar,
        // Người bình luận là tài khoản bác sĩ: hiện nhãn "Bác sĩ" cạnh tên
        ...(replyData.user.doctorId ? { doctorId: new ObjectId(String(replyData.user.doctorId)) } : {})
      },
      content: replyData.content || '',
      imageUrl: replyData.imageUrl || '',
      createdAt: new Date()
    }

    const result = await db.collection(POST_COLLECTION_NAME).updateOne(
      {
        _id: new ObjectId(postId),
        'comments._id': new ObjectId(commentId)
      },
      {
        $push: {
          'comments.$.replies': newReply
        }
      }
    )

    if (result.modifiedCount === 0) {
      throw new Error('Không thể thêm trả lời, bình luận không tồn tại')
    }
    if (newReply.user.doctorId) postChanged(postId)

    return {
      ...newReply,
      _id: newReply._id.toString(),
      user: {
        ...newReply.user,
        _id: newReply.user._id.toString()
      }
    }
  },

  // Bài đã lưu của một người, theo thứ tự lưu mới nhất trước; bài đã bị xoá thì tự bỏ qua
  async findManyByIds(ids = []) {
    const objectIds = ids.filter((id) => ObjectId.isValid(String(id))).map((id) => new ObjectId(String(id)))
    if (!objectIds.length) return []
    const posts = await GET_DB()
      .collection(POST_COLLECTION_NAME)
      .find({ _id: { $in: objectIds }, ...PUBLIC_POST })
      .toArray()
    const byId = new Map(posts.map((p) => [String(p._id), p]))
    return objectIds.map((id) => byId.get(String(id))).filter(Boolean)
  },

  async getTopPosts(limit = 5) {
    const db = GET_DB()
    return db
      .collection('posts')
      .aggregate([
        { $match: PUBLIC_POST },
        {
          $addFields: {
            likesCount: { $size: { $ifNull: ['$likes', []] } }
          }
        },
        { $sort: { likesCount: -1, createdAt: -1 } },
        { $limit: limit },
        {
          $project: {
            _id: 1,
            title: 1,
            author: '$author.name',
            avatar: '$author.avatar',
            likes: '$likesCount'
          }
        }
      ])
      .toArray()
  },

  // Đổi trạng thái duyệt (quản trị viên / báo cáo tự ẩn); ghi thêm một dòng lịch sử
  async setStatus(postId, status, { flags, entry, extra = {} } = {}) {
    const $set = { status, updatedAt: new Date(), ...extra }
    if (flags) $set['moderation.flags'] = flags
    const update = { $set }
    if (entry) update.$push = { 'moderation.history': { $each: [entry], $slice: -30 } }
    await GET_DB()
      .collection(POST_COLLECTION_NAME)
      .updateOne({ _id: new ObjectId(String(postId)) }, update)
    postChanged(postId)
  },

  async deleteById(postId, userId) {
    const db = GET_DB()

    // tìm bài viết
    const post = await db.collection(POST_COLLECTION_NAME).findOne({ _id: new ObjectId(postId) })
    if (!post) {
      throw new Error('NOT_FOUND')
    }

    // kiểm tra quyền xoá (chỉ chủ bài viết mới được xoá)
    if (post.author._id.toString() !== userId) {
      throw new Error('FORBIDDEN')
    }

    const result = await db.collection(POST_COLLECTION_NAME).deleteOne({ _id: new ObjectId(postId) })
    if (result.deletedCount) postChanged(postId)
    return result.deletedCount > 0
  },

  // Chỉ cho phép sửa các trường nội dung; tác giả, like, bình luận giữ nguyên
  // extra: các trường máy chủ tự đặt (vd. bác sĩ lấy từ danh bạ)
  async updateById(postId, userId, data, extra = {}) {
    const db = GET_DB()
    const post = await db.collection(POST_COLLECTION_NAME).findOne({ _id: new ObjectId(postId) })
    if (!post) throw new Error('NOT_FOUND')
    if (post.author._id.toString() !== userId) throw new Error('FORBIDDEN')

    // Loại bài cố định từ lúc đăng; chỉ sửa các trường của đúng loại đó
    const update = { ...pickPostFields(kindOf(post), data), ...(kindOf(post) === 'review' ? extra : {}), updatedAt: new Date() }

    await db.collection(POST_COLLECTION_NAME).updateOne({ _id: new ObjectId(postId) }, { $set: update })
    postChanged(postId)
    return this.findById(postId)
  }
}
