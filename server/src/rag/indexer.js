// Lập chỉ mục kho tri thức RAG:
//   - rule:      các mục quy tắc trong knowledge/guidelines.md (mã QT-xx)
//   - guide:     hướng dẫn dùng trang trong knowledge/siteGuide.js (trợ lý AI dùng)
//   - precedent: án lệ = quyết định duyệt / từ chối của quản trị viên với bài đã bị giữ lại
// Chỉ tính lại embedding cho đoạn có nội dung đổi (so hash), nên chạy lại nhiều lần không tốn thêm.
import fs from 'fs'
import path from 'path'
import crypto from 'crypto'
import { GET_DB } from '~/config/mongodb'
import { ObjectId } from 'mongodb'
import { PUBLIC_POST, isPublicPost, kindOf } from '~/models/postModel'
import { REJECT_REASONS } from '~/services/moderationService'
import { embed, embedSignature, llmEnabled } from './llmClient'
import { marked } from 'marked'
import { env } from '~/config/environment'
import { chunkItems, sectionText } from './chunking'
import { KNOWLEDGE } from './knowledge/siteGuide'
import { redact } from './redact'
import { findByKeys, listKeys, removeKeys, upsertChunk } from './vectorStore'

const GUIDELINES = path.join(__dirname, 'knowledge', 'guidelines.md')
// Hash gồm cả model embedding: đổi nhà cung cấp / model thì mọi đoạn được tính lại
const sha = (text) => crypto.createHash('sha256').update(`${embedSignature()}\n${text}`).digest('hex').slice(0, 16)

// Parse guidelines.md bằng marked (lexer Markdown chuẩn), không tách bằng regex trên toàn văn:
// mỗi tiêu đề cấp 2 "## [QT-xx] Tên mục" mở một mục; đoạn văn và từng ý của danh sách là các khối nội dung.
export function parseGuidelineItems(md = fs.readFileSync(GUIDELINES, 'utf8')) {
  const items = []
  let current = null
  for (const token of marked.lexer(md)) {
    if (token.type === 'heading') {
      const m = token.depth === 2 ? token.text.match(/^\[(QT-\d+)\]\s*(.+)$/) : null
      current = m ? { key: `rule:${m[1]}`, kind: 'rule', sourceId: m[1], title: m[2].trim(), heading: `${m[1]} ${m[2].trim()}`, paragraphs: [], meta: { id: m[1] } } : null
      if (current) items.push(current)
      continue
    }
    if (!current || token.type === 'space') continue
    if (token.type === 'list') token.items.forEach((it) => current.paragraphs.push(`- ${it.text.trim()}`))
    else if (token.text || token.raw) current.paragraphs.push(String(token.text ?? token.raw).trim())
  }
  return items.filter((it) => it.paragraphs.length)
}

// Giữ tên cũ cho các chỗ đang dùng: mỗi mục một đoạn
export const parseGuidelines = (md) =>
  parseGuidelineItems(md).map((it) => {
    const text = sectionText(it)
    return { key: it.key, kind: 'rule', sourceId: it.sourceId, title: it.title, text, embedText: text, meta: it.meta }
  })

// Mục hướng dẫn dùng trang (siteGuide.js đã có cấu trúc sẵn, không cần parse)
export const guideItems = () =>
  KNOWLEDGE.map((k) => ({ key: `guide:${k.id}`, kind: 'guide', sourceId: k.id, title: k.title, heading: k.title, paragraphs: k.answer, meta: { id: k.id, links: k.links } }))

// Hash gồm cả văn bản đoạn và mục cha (khi khác nhau): mục cha đổi thì đoạn con cũng được cập nhật.
// Chia theo mục (context = text) và án lệ giữ hash như cũ nên kho đã có không bị tính lại.
const hashOf = (chunk) => sha(chunk.context && chunk.context !== chunk.text ? `${chunk.text}\n${chunk.context}` : chunk.text)

async function embedAndSave(chunks) {
  if (!chunks.length) return 0
  const vectors = await embed(chunks.map((c) => c.embedText || c.text))
  for (let i = 0; i < chunks.length; i++) {
    const { embedText, ...chunk } = chunks[i]
    await upsertChunk({ ...chunk, hash: hashOf(chunk), embedModel: embedSignature(), embedding: vectors[i] })
  }
  return chunks.length
}

// Đồng bộ một loại đoạn cố định (quy tắc, hướng dẫn): tính lại đoạn đổi, xoá đoạn không còn
async function syncFixed(kind, chunks) {
  const existing = new Map((await findByKeys(chunks.map((c) => c.key))).map((c) => [c.key, c.hash]))
  const changed = chunks.filter((c) => existing.get(c.key) !== hashOf(c))
  const embedded = await embedAndSave(changed)
  const keep = new Set(chunks.map((c) => c.key))
  const stale = (await listKeys(kind)).map((c) => c.key).filter((k) => !keep.has(k))
  await removeKeys(stale)
  return { total: chunks.length, embedded, removed: stale.length }
}

export const indexRules = () => syncFixed('rule', chunkItems(parseGuidelineItems(), env.RAG_CHUNKING))

export const indexGuide = () => syncFixed('guide', chunkItems(guideItems(), env.RAG_CHUNKING))

// Một án lệ: nội dung bài (đã che thông tin cá nhân) + quyết định + lý do. Embedding chỉ tính trên nội dung bài
// để bài mới giống nội dung tìm ra được án lệ tương tự.
export function precedentChunk(post, decision) {
  const kind = kindOf(post)
  const flags = (post.moderation?.flags || []).map((f) => f.label).join('; ') || 'không có'
  const body = redact(`${post.title || ''}\n${post.content || ''}`).slice(0, 900)
  const reasonLabel = REJECT_REASONS[decision.reason] || null
  const verdict = decision.action === 'rejected' ? `TỪ CHỐI${reasonLabel ? ` (lý do: ${reasonLabel})` : ''}` : 'DUYỆT, cho đăng'
  const text = [
    `Quyết định của quản trị viên: ${verdict}.`,
    `Loại bài: ${kind === 'discussion' ? 'thảo luận' : `đánh giá${post.rating ? `, ${post.rating} sao` : ''}`}. Cờ của hệ thống luật: ${flags}.`,
    `Bài viết: ${body}`,
    decision.message ? `Lời nhắn gửi người viết: ${redact(decision.message)}` : ''
  ]
    .filter(Boolean)
    .join('\n')
  return {
    key: `precedent:${post._id}`,
    kind: 'precedent',
    sourceId: String(post._id),
    title: post.title || '',
    text,
    embedText: body,
    meta: { action: decision.action, reason: decision.reason || null, reasonLabel, flags: (post.moderation?.flags || []).map((f) => f.code) }
  }
}

// Gọi sau mỗi lần quản trị viên duyệt / từ chối bài bị giữ (không chặn thao tác của quản trị viên)
export async function indexDecision(post, decision) {
  if (!llmEnabled() || !post) return
  try {
    await embedAndSave([precedentChunk(post, decision)])
  } catch (error) {
    console.error('⚠️  RAG: không lưu được án lệ:', error.message)
  }
}

// Nạp án lệ từ các quyết định đã có trong DB (chạy một lần khi cài, hoặc sau khi đổi model embedding)
export async function backfillPrecedents({ limit = 500 } = {}) {
  const posts = await GET_DB()
    .collection('posts')
    .find({ 'moderation.history.action': { $in: ['approved', 'rejected'] } })
    .sort({ updatedAt: -1 })
    .limit(limit)
    .toArray()
  const chunks = posts
    .map((p) => {
      const last = [...(p.moderation?.history || [])].reverse().find((h) => h.action === 'approved' || h.action === 'rejected')
      return last ? precedentChunk(p, { action: last.action, reason: last.reason || p.moderation?.reason, message: last.message || p.moderation?.message }) : null
    })
    .filter(Boolean)
  const existing = new Map((await findByKeys(chunks.map((c) => c.key))).map((c) => [c.key, c.hash]))
  const changed = chunks.filter((c) => existing.get(c.key) !== hashOf(c))
  return { total: chunks.length, embedded: await embedAndSave(changed) }
}

// ---------- Bài viết công khai (kind = post): trải nghiệm thật của cộng đồng cho trợ lý ----------
// Chỉ bài đang công khai; đã che số điện thoại, email, số giấy tờ; KHÔNG ghi tên người viết.
// Bài chờ duyệt / bị từ chối / tạm ẩn / đã xoá bị gỡ khỏi kho (xem syncPosts, rag/postIndex.js).
const dateVi = (d) => (d ? new Date(d).toLocaleDateString('vi-VN', { timeZone: 'Asia/Ho_Chi_Minh' }) : 'không rõ ngày')

// Phản hồi của tài khoản bác sĩ trong bình luận (tối đa 3, mới nhất trước): trợ lý biết bác sĩ đã trả lời gì.
// Bình luận của người thường không đưa vào kho (ngắn, nhiều nhiễu, có thể chứa thông tin cá nhân).
function doctorResponses(post) {
  const items = (post.comments || [])
    .flatMap((c) => [c, ...(c.replies || [])])
    .filter((c) => c?.user?.doctorId && (c.content || '').trim())
    .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt))
    .slice(0, 3)
  return items.map((c) => {
    const self = post.doctorId && String(c.user.doctorId) === String(post.doctorId)
    return `Phản hồi của ${self ? 'chính bác sĩ được đánh giá' : 'một bác sĩ trên diễn đàn'} (BS. ${c.user.name || 'không rõ'}, ${dateVi(c.createdAt)}): ${redact(c.content).slice(0, 400)}`
  })
}

export function postChunk(post) {
  const kind = kindOf(post)
  const specialty = post.tags?.[0] || ''
  const header =
    kind === 'review'
      ? `Bài đánh giá BS. ${post.doctor || 'không rõ'}${post.workplace ? ` (${post.workplace})` : ''}${specialty ? `, khoa ${specialty}` : ''}, ${post.rating ? `chấm ${post.rating}/5 sao` : 'không chấm sao'}, đăng ngày ${dateVi(post.createdAt)}`
      : `Bài thảo luận${specialty ? ` (${specialty})` : ''}, đăng ngày ${dateVi(post.createdAt)}`
  const text = [header, `Tiêu đề: ${redact(post.title || '')}`, redact(post.content || '').slice(0, 1200), ...doctorResponses(post)].join('\n')
  return {
    key: `post:${post._id}`,
    kind: 'post',
    sourceId: String(post._id),
    title: post.title || '',
    text,
    meta: {
      postKind: kind,
      doctor: post.doctor || null,
      doctorId: post.doctorId ? String(post.doctorId) : null,
      workplace: post.workplace || null,
      specialty,
      rating: post.rating || null,
      createdAt: post.createdAt || null
    }
  }
}

const toObjectIds = (ids) => [...new Set(ids.map(String))].filter((id) => ObjectId.isValid(id)).map((id) => new ObjectId(id))

/**
 * Đồng bộ một nhóm bài (vừa đổi): bài công khai thì thêm / cập nhật (chỉ tính lại embedding khi nội dung đổi),
 * bài không còn công khai hoặc đã xoá thì gỡ khỏi kho.
 */
export async function syncPosts(ids) {
  const objectIds = toObjectIds(ids)
  if (!objectIds.length) return { embedded: 0, removed: 0 }
  const posts = await GET_DB()
    .collection('posts')
    .find({ _id: { $in: objectIds } })
    .toArray()
  const live = posts.filter(isPublicPost).map(postChunk)
  const existing = new Map((await findByKeys(live.map((c) => c.key))).map((c) => [c.key, c.hash]))
  const embedded = await embedAndSave(live.filter((c) => existing.get(c.key) !== hashOf(c)))
  const keep = new Set(live.map((c) => c.key))
  const gone = objectIds.map((id) => `post:${id}`).filter((k) => !keep.has(k))
  const removed = gone.length ? (await removeKeys(gone))?.deletedCount || 0 : 0
  return { embedded, removed }
}

/**
 * Đối chiếu toàn bộ: mọi bài công khai có trong kho với nội dung mới nhất, bài không còn công khai bị gỡ.
 * Chạy khi lập chỉ mục (npm run rag:index) và định kỳ (RAG_POST_SYNC_MINUTES).
 */
export async function indexPosts({ limit = 5000 } = {}) {
  const posts = await GET_DB().collection('posts').find(PUBLIC_POST).sort({ createdAt: -1 }).limit(limit).toArray()
  const chunks = posts.map(postChunk)
  const existing = new Map((await findByKeys(chunks.map((c) => c.key))).map((c) => [c.key, c.hash]))
  const embedded = await embedAndSave(chunks.filter((c) => existing.get(c.key) !== hashOf(c)))
  const keep = new Set(chunks.map((c) => c.key))
  const stale = (await listKeys('post')).map((c) => c.key).filter((k) => !keep.has(k))
  await removeKeys(stale)
  return { total: chunks.length, embedded, removed: stale.length }
}
