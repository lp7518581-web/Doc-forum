/* eslint-disable no-console */
// Thử lớp AI trên một bài mà không ghi gì vào DB: in ngữ cảnh đã truy xuất và gợi ý của model (Gemini / Ollama / OpenAI).
//   npm run rag:review -- --post=<id bài>
//   npm run rag:review -- --title="Khám tim" --content="Bác sĩ ... gọi 0912345678" --rating=1
//   thêm --show-input để in toàn bộ đầu vào gửi cho model
import { ObjectId } from 'mongodb'
import { CLOSE_DB, CONNECT_DB, GET_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { llmEnabled } from '~/rag/llmClient'
import { analyzePost } from '~/rag/reviewer'

const arg = (name) => {
  const hit = process.argv.find((a) => a.startsWith(`--${name}=`))
  return hit ? hit.slice(name.length + 3) : undefined
}

async function main() {
  if (!llmEnabled()) throw new Error('Chưa bật lớp AI: điền GEMINI_API_KEY (miễn phí) hoặc LLM_PROVIDER=ollama trong server/.env. Xem docs/RAG.md.')
  await CONNECT_DB()
  const id = arg('post')
  const post = id
    ? await GET_DB()
      .collection('posts')
      .findOne({ _id: new ObjectId(id) })
    : { _id: new ObjectId(), kind: arg('kind') || 'review', title: arg('title') || '', content: arg('content') || '', rating: Number(arg('rating')) || 0, author: {} }
  if (!post) throw new Error('Không tìm thấy bài ' + id)
  const { result, retrieved, model, usage, input } = await analyzePost(post)
  if (process.argv.includes('--show-input')) console.log('──── Đầu vào gửi model ────\n' + input + '\n')
  console.log(`Model: ${model} · token vào ${usage.input}, ra ${usage.output} · tìm kiếm vector: ${env.RAG_VECTOR_SEARCH}`)
  console.log('Quy tắc truy xuất:', retrieved.rules.map((r) => `${r.id}${r.score != null ? ` (${r.score.toFixed(3)})` : ''}`).join(', '))
  console.log('Án lệ truy xuất:  ', retrieved.precedents.map((p) => `${p.id}=${p.postId} (${p.score?.toFixed(3)})`).join(', ') || 'không có')
  console.log('\n' + JSON.stringify(result, null, 2))
}

main()
  .catch((e) => {
    console.error('❌', e.message)
    process.exitCode = 1
  })
  .finally(() => CLOSE_DB().catch(() => {}))
