import express from 'express'
import { GET_DB } from '~/config/mongodb.js'
import { verifyFirebaseToken } from '~/middlewares/firebaseAuth'
import { emitToUser } from '~/sockets/realtime'

const router = express.Router()

// GET /v1/messages/unread - tin chưa đọc gửi tới mình, gom theo người gửi
// (đặt trước /:friendId để "unread" không bị hiểu là một friendId)
router.get('/unread', verifyFirebaseToken, async (req, res) => {
  try {
    const db = GET_DB()
    const rows = await db.collection('messages')
      .aggregate([
        { $match: { receiverId: String(req.user._id), read: false } },
        { $sort: { createdAt: 1 } },
        {
          $group: {
            _id: '$senderId',
            count: { $sum: 1 },
            lastText: { $last: '$text' },
            lastImage: { $last: '$imageUrl' },
            lastAt: { $last: '$createdAt' }
          }
        },
        // senderId lưu dạng chuỗi: đổi sang ObjectId để lấy tên + ảnh người gửi
        { $addFields: { senderObjectId: { $convert: { input: '$_id', to: 'objectId', onError: null, onNull: null } } } },
        { $lookup: { from: 'users', localField: 'senderObjectId', foreignField: '_id', as: 'sender' } },
        { $unwind: { path: '$sender', preserveNullAndEmptyArrays: true } }
      ])
      .toArray()

    const unread = rows.map((r) => ({
      friendId: String(r._id),
      sender: { _id: String(r._id), name: r.sender?.name || 'Người dùng', avatar: r.sender?.avatar || '' },
      count: r.count,
      lastText: r.lastText || (r.lastImage ? '[Ảnh]' : ''),
      lastAt: r.lastAt
    }))
    res.json({ unread })
  } catch (err) {
    console.error('❌ Lỗi đếm tin chưa đọc:', err)
    res.status(500).json({ message: 'Server error' })
  }
})

// PATCH /v1/messages/:friendId/read - đánh dấu đã đọc mọi tin người đó gửi cho mình
router.patch('/:friendId/read', verifyFirebaseToken, async (req, res) => {
  try {
    const db = GET_DB()
    const result = await db.collection('messages').updateMany(
      { senderId: String(req.params.friendId), receiverId: String(req.user._id), read: false },
      { $set: { read: true } }
    )
    res.json({ updated: result.modifiedCount })
  } catch (err) {
    console.error('❌ Lỗi đánh dấu tin đã đọc:', err)
    res.status(500).json({ message: 'Server error' })
  }
})

// GET /v1/messages/:friendId - lấy lịch sử chat
router.get('/:friendId', verifyFirebaseToken, async (req, res) => {
  try {
    const db = GET_DB()
    const { friendId } = req.params
    const userId = req.user._id

    const messages = await db.collection('messages')
      .find({
        $or: [
          { senderId: userId, receiverId: friendId },
          { senderId: friendId, receiverId: userId }
        ]
      })
      .sort({ createdAt: 1 })
      .toArray()

    // Convert ObjectId sang string để frontend so sánh dễ dàng
    const result = messages.map(msg => ({
      ...msg,
      _id: msg._id.toString(),
      senderId: msg.senderId.toString(),
      receiverId: msg.receiverId.toString()
    }))

    res.json({ messages: result })
  } catch (err) {
    console.error('❌ Lỗi tải lịch sử:', err)
    res.status(500).json({ message: 'Server error' })
  }
})

// POST /v1/messages - lưu tin nhắn mới
router.post('/', verifyFirebaseToken, async (req, res) => {
  try {
    const db = GET_DB()
    const senderId = req.user._id
    const { receiverId, text, imageUrl } = req.body

    if (!receiverId || (!text && !imageUrl))
      return res.status(400).json({ message: 'Thiếu dữ liệu' })

    const newMessage = {
      senderId,
      receiverId,
      text: text || '',
      imageUrl: imageUrl || '', // thêm imageUrl
      createdAt: new Date(),
      read: false
    }

    const result = await db.collection('messages').insertOne(newMessage)
    newMessage._id = result.insertedId.toString()

    // Đẩy ngay tới người nhận (khung chat đang mở, hoặc badge + toast nếu chưa mở)
    emitToUser(receiverId, 'receiveMessage', {
      ...newMessage,
      senderId: String(senderId),
      receiverId: String(receiverId),
      sender: { _id: String(senderId), name: req.user.name, avatar: req.user.avatar }
    })

    res.status(201).json({ message: 'Đã lưu tin nhắn', data: newMessage })
  } catch (err) {
    console.error('❌ Lỗi lưu tin nhắn:', err)
    res.status(500).json({ message: 'Server error' })
  }
})


export const messagesRoute = router
