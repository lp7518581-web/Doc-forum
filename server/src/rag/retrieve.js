// Truy xuất dùng chung cho duyệt bài và trợ lý:
//   1. Vector search (Atlas $vectorSearch hoặc cosine cục bộ) và BM25 (từ khoá) chạy song song, mỗi bên lấy nhiều ứng viên
//   2. Gộp hai bảng xếp hạng bằng Reciprocal Rank Fusion (RAG_SEARCH = hybrid; vector / keyword để so sánh)
//   3. Gom các đoạn con về mục cha (cùng kind + sourceId), giữ đoạn xếp cao nhất
//   4. Re-ranking bằng model nhỏ (RAG_RERANK = llm), rồi cắt còn `limit`
// Mỗi kết quả: { key, kind, sourceId, title, text (= toàn văn mục cha), chunkText, meta, score, vectorScore, keywordScore, rerankScore }
import { env } from '~/config/environment'
import { rrf } from './keyword'
import { rerank, rerankEnabled } from './rerank'
import { keywordSearch, search as vectorSearch } from './vectorStore'

const sourceKey = (r) => `${r.kind}:${r.sourceId}`

export async function retrieve({ text, vector, kind, limit = 4, excludeSourceId = null, mode = env.RAG_SEARCH, useRerank = rerankEnabled(), rerankRequest } = {}) {
  const pool = Math.max(limit * 4, 12)
  const [byVector, byKeyword] = await Promise.all([
    mode === 'keyword' || !vector ? [] : vectorSearch(vector, { kind, limit: pool, excludeSourceId }),
    mode === 'vector' || !text ? [] : keywordSearch(text, { kind, limit: pool, excludeSourceId })
  ])

  const byKey = new Map()
  for (const r of byVector) byKey.set(r.key, { ...r, vectorScore: r.score })
  for (const r of byKeyword) byKey.set(r.key, { ...byKey.get(r.key), ...r, keywordScore: r.keywordScore })
  const fused = rrf([byVector.map((r) => r.key), byKeyword.map((r) => r.key)])

  // Gom về mục cha: tìm bằng đoạn nhỏ, trả về cả mục
  const seen = new Set()
  let results = []
  for (const { id, score } of fused) {
    const r = byKey.get(id)
    if (!r || seen.has(sourceKey(r))) continue
    seen.add(sourceKey(r))
    results.push({ ...r, score, chunkText: r.text, text: r.context || r.text })
  }

  if (useRerank && results.length > 1) {
    const head = results.slice(0, Math.max(limit * 2, 8))
    results = [...(await rerank(text, head, { request: rerankRequest })), ...results.slice(head.length)]
  }
  return results.slice(0, limit)
}
