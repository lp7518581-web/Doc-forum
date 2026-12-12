// Tìm theo từ khoá bằng BM25 (nửa "keyword" của hybrid search).
// Tách từ tiếng Việt: bỏ dấu (người dùng hay gõ không dấu), mỗi âm tiết là một từ, thêm cặp âm tiết liền nhau
// ("bac_si", "tu_choi") vì từ tiếng Việt thường gồm hai âm tiết. Từ đơn quá phổ biến bị bỏ, cặp từ thì giữ.
import { plainKey } from '~/utils/textKey'

const STOP = new Set('la cua va thi de cho voi cac nhung mot nay do o tai trong khi neu ma duoc bi rat cung nhu ve hay hoac'.split(' '))

export function tokenize(text) {
  const words = plainKey(text).split(' ').filter(Boolean)
  const out = words.filter((w) => !STOP.has(w))
  for (let i = 0; i + 1 < words.length; i++) out.push(`${words[i]}_${words[i + 1]}`)
  return out
}

/**
 * Dựng chỉ mục BM25 cho docs [{ id, text }]. search(query, limit) → [{ id, score }] (điểm > 0, giảm dần)
 */
export function bm25Index(docs, { k1 = 1.2, b = 0.75 } = {}) {
  const tfs = docs.map((d) => {
    const tf = new Map()
    const toks = tokenize(d.text)
    toks.forEach((t) => tf.set(t, (tf.get(t) || 0) + 1))
    return { id: d.id, tf, len: toks.length }
  })
  const N = tfs.length || 1
  const avgdl = tfs.reduce((s, d) => s + d.len, 0) / N || 1
  const df = new Map()
  tfs.forEach((d) => d.tf.forEach((_, t) => df.set(t, (df.get(t) || 0) + 1)))
  const idf = (t) => Math.log(1 + (N - (df.get(t) || 0) + 0.5) / ((df.get(t) || 0) + 0.5))

  return {
    size: tfs.length,
    search(query, limit = 10) {
      const q = [...new Set(tokenize(query))]
      return tfs
        .map((d) => {
          let score = 0
          for (const t of q) {
            const f = d.tf.get(t)
            if (f) score += idf(t) * ((f * (k1 + 1)) / (f + k1 * (1 - b + (b * d.len) / avgdl)))
          }
          return { id: d.id, score }
        })
        .filter((r) => r.score > 0)
        .sort((x, y) => y.score - x.score)
        .slice(0, limit)
    }
  }
}

/**
 * Reciprocal Rank Fusion: gộp nhiều bảng xếp hạng [[id…]] thành một. k = 60 như bài báo gốc (Cormack 2009).
 */
export function rrf(rankings, k = 60) {
  const score = new Map()
  rankings.forEach((list) => list.forEach((id, i) => score.set(id, (score.get(id) || 0) + 1 / (k + i + 1))))
  return [...score.entries()].sort((a, b) => b[1] - a[1]).map(([id, s]) => ({ id, score: s }))
}
