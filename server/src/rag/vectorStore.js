// Kho vector của lớp RAG: collection rag_chunks
//   { key, kind: 'rule' | 'precedent', sourceId, title, text, meta, hash, embedModel, embedding: number[], updatedAt }
// embedModel = "<nhà cung cấp>:<model embedding>": chỉ so vector cùng model với nhau.
// Tìm kiếm: Atlas Vector Search ($vectorSearch, cần index tạo bằng `npm run rag:setup`);
// MongoDB cục bộ / chưa có index thì tự tính độ tương đồng cosine trong ứng dụng (kho nhỏ, vài nghìn đoạn).
import { GET_DB, GET_SEARCH_DB } from '~/config/mongodb'
import { env } from '~/config/environment'
import { embedSignature } from './llmClient'
import { bm25Index } from './keyword'

export const RAG_COLLECTION = 'rag_chunks'
const col = () => GET_DB().collection(RAG_COLLECTION)
let atlasBroken = false // chế độ auto: lần đầu $vectorSearch lỗi thì nhớ lại, dùng cosine cục bộ

export const vectorMode = () => (env.RAG_VECTOR_SEARCH === 'local' || (env.RAG_VECTOR_SEARCH === 'auto' && atlasBroken) ? 'local' : 'atlas')

// Chỉ mục BM25 dựng từ kho trong bộ nhớ, làm mới khi kho đổi (trong tiến trình này) hoặc sau 60 giây (tiến trình khác ghi)
let corpusVersion = 0
const keywordCache = new Map()
const bump = () => {
  corpusVersion++
}

export async function upsertChunk(chunk) {
  const { key, ...rest } = chunk
  await col().updateOne({ key }, { $set: { ...rest, updatedAt: new Date() } }, { upsert: true })
  bump()
}

export const findByKeys = (keys) =>
  col()
    .find({ key: { $in: keys } }, { projection: { key: 1, hash: 1 } })
    .toArray()
export const removeKeys = async (keys) => {
  if (!keys.length) return null
  bump()
  return col().deleteMany({ key: { $in: keys } })
}
export const listKeys = (kind) =>
  col()
    .find({ kind }, { projection: { key: 1 } })
    .toArray()
// Xoá đoạn được tính bằng model embedding khác (sau khi đổi LLM_PROVIDER / LLM_EMBED_MODEL và đã index lại)
export const removeOtherModels = async () => {
  bump()
  return (await col().deleteMany({ embedModel: { $ne: embedSignature() } })).deletedCount
}
export const countByKind = async () => {
  const rows = await col()
    .aggregate([{ $group: { _id: '$kind', count: { $sum: 1 } } }])
    .toArray()
  return Object.fromEntries(rows.map((r) => [r._id, r.count]))
}

const cosine = (a, b) => {
  let dot = 0
  let na = 0
  let nb = 0
  for (let i = 0; i < a.length; i++) {
    dot += a[i] * b[i]
    na += a[i] * a[i]
    nb += b[i] * b[i]
  }
  return na && nb ? dot / Math.sqrt(na * nb) : 0
}

const PROJECT = { _id: 0, key: 1, kind: 1, sourceId: 1, title: 1, text: 1, context: 1, meta: 1 }
// kind: một loại ('rule') hoặc nhiều loại (['guide', 'rule'])
const kindFilter = (kind) => (Array.isArray(kind) ? { $in: kind } : kind)

async function searchAtlas(vector, { kind, limit, excludeSourceId }) {
  const filter = { kind: kindFilter(kind), embedModel: embedSignature() }
  if (excludeSourceId) filter.sourceId = { $ne: excludeSourceId }
  // $vectorSearch không thuộc Stable API strict: đi qua kết nối riêng (config/mongodb.js)
  return (await GET_SEARCH_DB())
    .collection(RAG_COLLECTION)
    .aggregate([
      { $vectorSearch: { index: env.RAG_VECTOR_INDEX, path: 'embedding', queryVector: vector, numCandidates: Math.max(50, limit * 15), limit, filter } },
      { $project: { ...PROJECT, score: { $meta: 'vectorSearchScore' } } }
    ])
    .toArray()
}

async function searchLocal(vector, { kind, limit, excludeSourceId }) {
  const query = { kind: kindFilter(kind), embedModel: embedSignature(), ...(excludeSourceId ? { sourceId: { $ne: excludeSourceId } } : {}) }
  const rows = await col()
    .find(query, { projection: { ...PROJECT, embedding: 1 } })
    .limit(5000)
    .toArray()
  return rows
    .map(({ embedding, ...r }) => ({ ...r, score: Array.isArray(embedding) ? cosine(vector, embedding) : 0 }))
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
}

/**
 * Tìm theo từ khoá (BM25) trong kho. kind: một loại hoặc mảng loại. Trả về đoạn kèm keywordScore.
 */
export async function keywordSearch(query, { kind, limit = 10, excludeSourceId = null }) {
  const cacheKey = `${[].concat(kind).join(',')}|${embedSignature()}`
  let entry = keywordCache.get(cacheKey)
  if (!entry || entry.version !== corpusVersion || Date.now() - entry.at > 60_000) {
    const rows = await col().find({ kind: kindFilter(kind), embedModel: embedSignature() }, { projection: PROJECT }).limit(20_000).toArray()
    entry = { version: corpusVersion, at: Date.now(), rows: new Map(rows.map((r) => [r.key, r])), index: bm25Index(rows.map((r) => ({ id: r.key, text: `${r.title || ''}\n${r.text}` }))) }
    keywordCache.set(cacheKey, entry)
  }
  return entry.index
    .search(query, limit + (excludeSourceId ? 5 : 0))
    .map((h) => ({ ...entry.rows.get(h.id), keywordScore: h.score }))
    .filter((r) => !excludeSourceId || r.sourceId !== excludeSourceId)
    .slice(0, limit)
}

/**
 * Tìm các đoạn gần nghĩa nhất (vector). kind: một loại hoặc mảng loại
 */
export async function search(vector, { kind, limit = 4, excludeSourceId = null }) {
  const opts = { kind, limit, excludeSourceId }
  if (vectorMode() === 'local') return searchLocal(vector, opts)
  try {
    return await searchAtlas(vector, opts)
  } catch (error) {
    if (env.RAG_VECTOR_SEARCH === 'atlas') throw error
    atlasBroken = true
    console.warn('⚠️  RAG: không dùng được Atlas Vector Search, chuyển sang tính cosine cục bộ:', error.message)
    return searchLocal(vector, opts)
  }
}

// Định nghĩa index cho Atlas Vector Search (dùng trong scripts/ragSetup.js và hướng dẫn docs/RAG.md)
export const vectorIndexDefinition = () => ({
  fields: [
    { type: 'vector', path: 'embedding', numDimensions: env.LLM.dimensions, similarity: 'cosine' },
    { type: 'filter', path: 'kind' },
    { type: 'filter', path: 'sourceId' },
    { type: 'filter', path: 'embedModel' }
  ]
})

// Trang Quản trị → Kho tri thức: các đoạn vừa được cập nhật (không trả embedding)
export const recentChunks = (kind, limit = 8) =>
  col()
    .find({ kind }, { projection: { sourceId: 1, title: 1, meta: 1, updatedAt: 1 } })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray()
