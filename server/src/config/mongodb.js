import { MongoClient, ServerApiVersion } from 'mongodb'
import { env } from '~/config/environment.js' // Load environment variables

let docPlatDatabaseinstance = null

const MongoClientInstance = new MongoClient(env.MONGODB_URI, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true
  }
})

export const CONNECT_DB = async () => {
  // goi ket noi toi mongoDB
  await MongoClientInstance.connect()

  docPlatDatabaseinstance = MongoClientInstance.db(env.DATABASE_NAME)
}

export const GET_DB = () => {
  if (!docPlatDatabaseinstance) {
    throw new Error('Database not initialized. Call CONNECT_DB first.')
  }
  return docPlatDatabaseinstance
}

// Atlas Search / Vector Search ($vectorSearch, tạo / xem search index) không thuộc Stable API v1,
// nên bị chặn khi strict: true. Lớp RAG dùng một kết nối riêng không strict; phần còn lại giữ nguyên.
let searchDbPromise = null
let searchClient = null
export const GET_SEARCH_DB = () => {
  if (!searchDbPromise) {
    searchClient = new MongoClient(env.MONGODB_URI, {
      serverApi: { version: ServerApiVersion.v1, strict: false, deprecationErrors: true },
      maxPoolSize: 5
    })
    searchDbPromise = searchClient
      .connect()
      .then((c) => c.db(env.DATABASE_NAME))
      .catch((error) => {
        searchDbPromise = null
        throw error
      })
  }
  return searchDbPromise
}

// Đóng kết nối (dùng cho script chạy một lần như migrate:directory)
export const CLOSE_DB = async () => {
  await MongoClientInstance.close()
  docPlatDatabaseinstance = null
  if (searchClient) {
    await searchClient.close().catch(() => {})
    searchClient = null
    searchDbPromise = null
  }
}
