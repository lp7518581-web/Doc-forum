/* eslint-disable no-console */
// Tạo index Atlas Vector Search cho collection rag_chunks (chạy một lần trên cụm Atlas).
//   npm run rag:setup              → tạo index nếu chưa có, rồi chờ index sẵn sàng
//   npm run rag:setup -- --print   → chỉ in định nghĩa index (để dán vào giao diện Atlas)
// MongoDB cục bộ không có Vector Search: đặt RAG_VECTOR_SEARCH='local' và bỏ qua bước này.
import { CLOSE_DB, CONNECT_DB, GET_DB, GET_SEARCH_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { RAG_COLLECTION, vectorIndexDefinition } from '~/rag/vectorStore'

const definition = vectorIndexDefinition()

async function main() {
  if (process.argv.includes('--print')) {
    console.log(JSON.stringify({ name: env.RAG_VECTOR_INDEX, type: 'vectorSearch', collection: RAG_COLLECTION, definition }, null, 2))
    return
  }
  await CONNECT_DB()
  const db = GET_DB()
  if (!(await db.listCollections({ name: RAG_COLLECTION }).hasNext())) await db.createCollection(RAG_COLLECTION)
  const col = db.collection(RAG_COLLECTION)
  await col.createIndex({ key: 1 }, { unique: true })
  await col.createIndex({ kind: 1, sourceId: 1 })
  // Lệnh search index không thuộc Stable API strict: đi qua kết nối riêng
  const searchCol = (await GET_SEARCH_DB()).collection(RAG_COLLECTION)

  const existing = await searchCol.listSearchIndexes(env.RAG_VECTOR_INDEX).toArray()
  if (existing.length) {
    // Đổi nhà cung cấp / model embedding thì số chiều đổi theo: cập nhật lại định nghĩa index
    const current = JSON.stringify(existing[0].latestDefinition?.fields || [])
    if (current !== JSON.stringify(definition.fields)) {
      await searchCol.updateSearchIndex(env.RAG_VECTOR_INDEX, definition)
      console.log(`🛠  Đã cập nhật index "${env.RAG_VECTOR_INDEX}" theo cấu hình mới (${definition.fields[0].numDimensions} chiều).`)
    } else {
      console.log(`✔ Index "${env.RAG_VECTOR_INDEX}" đã có, đúng cấu hình (trạng thái: ${existing[0].status}).`)
    }
  } else {
    await searchCol.createSearchIndex({ name: env.RAG_VECTOR_INDEX, type: 'vectorSearch', definition })
    console.log(`🛠  Đã gửi yêu cầu tạo index "${env.RAG_VECTOR_INDEX}" (${definition.fields[0].numDimensions} chiều, cosine).`)
  }
  // Atlas dựng index bất đồng bộ: chờ tối đa ~2 phút
  for (let i = 0; i < 24; i++) {
    const [idx] = await searchCol.listSearchIndexes(env.RAG_VECTOR_INDEX).toArray()
    if (idx?.queryable) return console.log('✔ Index sẵn sàng. Tiếp theo: npm run rag:index')
    process.stdout.write('.')
    await new Promise((r) => setTimeout(r, 5000))
  }
  console.log('\n… Index vẫn đang dựng. Xem tiến độ trong Atlas → Database → Search & Vector Search, rồi chạy npm run rag:index.')
}

main()
  .catch((e) => {
    console.error('\n❌', e.message)
    if (/not supported|command not found|Unrecognized|requires Atlas/i.test(e.message)) {
      console.error(
        'Cụm MongoDB này không hỗ trợ Vector Search (cần MongoDB Atlas). Dùng RAG_VECTOR_SEARCH=\'local\' hoặc tạo index trong giao diện Atlas với: npm run rag:setup -- --print'
      )
    }
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB().catch(() => {}))
