// src/server.js (bạn đã có)
import express from 'express'
import http from 'http'
import { Server } from 'socket.io'
import { CONNECT_DB, GET_DB } from '~/config/mongodb'
import cors from 'cors'
import { env } from '~/config/environment.js'
import { APIs_v1 } from '~/routes/v1/index.js'
import exitHook from 'async-exit-hook'
import { initSockets } from '~/sockets/chatsockets'
import { corsOptions } from '~/config/cors.js'
import { resumeQueue } from '~/rag/queue'
import { startPostSync } from '~/rag/postIndex'
import { ensureDoctorAccountsQuietly } from '~/services/doctorAccountService'

const START_server = async () => {
  const app = express()
  // Sau reverse proxy (nginx trong Docker): lấy IP thật của người dùng từ X-Forwarded-For để giới hạn tần suất theo từng người
  if (env.TRUST_PROXY) app.set('trust proxy', env.TRUST_PROXY)
  app.use(cors(corsOptions))
  app.use(express.json())
  app.use('/v1', APIs_v1)

  const server = http.createServer(app)
  const io = new Server(server, {
    cors: { origin: corsOptions.origin, methods: ['GET', 'POST'] }
  })

  initSockets(io)

  // tạo index messages (an toàn nếu đã tồn tại)
  try {
    const db = GET_DB()
    await db.collection('messages').createIndex({ senderId: 1, receiverId: 1, createdAt: 1 })
    await db.collection('messages').createIndex({ receiverId: 1, read: 1 })
    // hàng chờ duyệt bài + lọc bài công khai
    await db.collection('posts').createIndex({ status: 1, createdAt: -1 })
  } catch (e) {
    console.error(e)
  }

  // Lớp AI: nhặt lại các bài còn chờ phân tích từ lần chạy trước
  resumeQueue()
    .then((n) => n && console.log(`🤖 RAG: tiếp tục phân tích ${n} bài`))
    .catch((e) => console.error('RAG resume:', e.message))

  // Mỗi bác sĩ trong danh bạ có sẵn một tài khoản: tạo nốt tài khoản còn thiếu (chạy lại không sao)
  ensureDoctorAccountsQuietly()

  // Lớp AI: giữ kho tri thức khớp với bài viết (đăng / sửa / duyệt / ẩn / xoá) để trợ lý dùng dữ liệu mới nhất
  startPostSync()

  server.listen(env.APP_PORT, env.APP_HOST, () => {
    console.log(`🚀 Server chạy tại http://${env.APP_HOST}:${env.APP_PORT}/`)
  })

  exitHook(() => console.log('Exiting...'))
}

// IIFE
;(async () => {
  try {
    await CONNECT_DB()
    console.log('Connected to MongoDB')
    await START_server()
  } catch (error) {
    console.error('Error connecting to MongoDB:', error)
    process.exit(1)
  }
})()
