/* eslint-disable no-console */
// Nạp kho tri thức cho lớp AI: quy tắc (src/rag/knowledge/guidelines.md), hướng dẫn cho trợ lý (siteGuide.js)
// án lệ (quyết định duyệt đã có) và bài viết công khai (trải nghiệm của cộng đồng cho trợ lý).
//   npm run rag:index                → tất cả
//   npm run rag:index -- --rules     → chỉ quy tắc (sau khi sửa guidelines.md)
// Đổi LLM_PROVIDER / model embedding: chạy lệnh đầy đủ để tính lại toàn bộ và xoá vector của model cũ.
// Chỉ đoạn có nội dung đổi mới tính lại embedding, chạy lại nhiều lần không tốn thêm.
import { CLOSE_DB, CONNECT_DB } from '~/config/mongodb'
import { llmInfo, llmReady } from '~/rag/llmClient'
import { backfillPrecedents, indexGuide, indexPosts, indexRules } from '~/rag/indexer'
import { env } from '~/config/environment'
import { countByKind, removeOtherModels } from '~/rag/vectorStore'

async function main() {
  if (!llmReady()) throw new Error('Chưa cấu hình model: điền GEMINI_API_KEY (miễn phí) hoặc LLM_PROVIDER=ollama trong server/.env. Xem docs/RAG.md.')
  await CONNECT_DB()
  const info = llmInfo()
  console.log(`🧠 ${info.label} · embedding ${info.embedModel} (${info.dimensions} chiều)\n`)
  const rules = await indexRules()
  console.log(`   Quy tắc: ${rules.total} mục, tính embedding ${rules.embedded}, xoá ${rules.removed} mục cũ`)
  if (!process.argv.includes('--rules')) {
    const p = await backfillPrecedents()
    const g = await indexGuide()
    console.log(`   Hướng dẫn cho trợ lý: ${g.total} mục, tính embedding ${g.embedded}`)
    console.log(`   Án lệ:   ${p.total} quyết định, tính embedding ${p.embedded}`)
    if (env.RAG_INDEX_POSTS !== 'off') {
      const posts = await indexPosts()
      console.log(`   Bài viết công khai: ${posts.total} bài, tính embedding ${posts.embedded}, gỡ ${posts.removed} bài không còn công khai`)
    }
    const removed = await removeOtherModels()
    if (removed) console.log(`   Đã xoá ${removed} đoạn tính bằng model embedding cũ`)
  }
  console.log('\n   Kho hiện có:', await countByKind())
}

main()
  .catch((e) => {
    console.error('❌', e.message)
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB().catch(() => {}))
