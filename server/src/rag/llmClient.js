// Cầu nối tới model ngôn ngữ cho lớp RAG. Mọi lời gọi model đi qua đây để:
//  - chọn nhà cung cấp theo LLM_PROVIDER: gemini (miễn phí) | ollama (chạy trên máy, miễn phí) | openai (trả phí)
//  - tắt êm khi chưa cấu hình (duyệt theo luật vẫn chạy bình thường)
//  - thay bằng bản giả khi kiểm thử (setLLMClient)
//  - gom số token đã dùng để ghi vào kết quả
import OpenAI from 'openai'
import { env } from '~/config/environment'

let client = null
let override = null
// model → thời điểm (ms) hết bị bỏ qua vì đã hết hạn mức
const exhausted = new Map()
const llm = () => env.LLM

const sdk = () => {
  if (!client) client = new OpenAI({ apiKey: llm().apiKey, baseURL: llm().baseURL, timeout: llm().timeoutMs, maxRetries: 2 })
  return client
}

// Đã cấu hình nhà cung cấp model (dùng chung cho duyệt bài và trợ lý)
export const llmReady = () => Boolean(override || llm().configured)
// Lớp AI duyệt bài đang bật
export const llmEnabled = () => llmReady() && env.LLM_REVIEW !== 'off'

// Dấu của model embedding: vector của hai model khác nhau không so được với nhau
export const embedSignature = () => `${llm().provider}:${llm().embedModel}`

// Thông tin hiển thị (không chứa key)
export const llmInfo = () => ({
  provider: llm().provider,
  label: llm().label,
  free: llm().free,
  model: llm().model,
  fallbackModels: llm().fallbackModels,
  exhaustedModels: [...exhausted.entries()].filter(([, until]) => until > Date.now()).map(([m]) => m),
  embedModel: llm().embedModel,
  dimensions: llm().dimensions,
  keyVar: llm().keyVar
})

// Kiểm thử: truyền { embed, respond } giả; truyền null để dùng lại model thật
export const setLLMClient = (fake) => {
  override = fake
}

// Kiểm thử: tạo lại client sau khi đổi env.LLM
export const resetLLMClient = () => {
  client = null
  exhausted.clear()
}

/**
 * Embedding cho nhiều đoạn văn một lần. Trả về mảng vector cùng thứ tự với texts.
 */
export async function embed(texts, request) {
  if (!texts.length) return []
  if (override) return override.embed(texts)
  const { embedModel, dimensions, sendDimensions } = llm()
  const out = []
  // Gửi theo lô 64 đoạn để không vượt giới hạn một request
  for (let i = 0; i < texts.length; i += 64) {
    const batch = texts.slice(i, i + 64)
    const res = await sdk().embeddings.create({ model: embedModel, input: batch, ...(sendDimensions ? { dimensions } : {}) }, request)
    res.data.sort((a, b) => a.index - b.index).forEach((d) => out.push(d.embedding))
  }
  const got = out[0]?.length
  if (got && got !== dimensions) {
    throw new Error(
      `Model embedding "${embedModel}" trả về vector ${got} chiều nhưng cấu hình đang là ${dimensions}. ` +
        `Đặt RAG_EMBED_DIMENSIONS=${got} trong server/.env, chạy lại npm run rag:setup (nếu dùng Atlas) và npm run rag:index.`
    )
  }
  return out
}

// Benchmark (npm run rag:eval): embedding bằng một model / số chiều cụ thể, không theo cấu hình đang chạy
export async function embedWith(texts, { model, dimensions }, request) {
  const out = []
  for (let i = 0; i < texts.length; i += 64) {
    const res = await sdk().embeddings.create({ model, input: texts.slice(i, i + 64), ...(dimensions ? { dimensions } : {}) }, request)
    res.data.sort((a, b) => a.index - b.index).forEach((d) => out.push(d.embedding))
  }
  return out
}

// Lấy JSON từ câu trả lời dạng chữ (model nhỏ đôi khi bọc trong ```json … ``` hoặc thêm lời dẫn)
export function parseJsonText(text) {
  const raw = String(text || '').trim()
  if (!raw) throw new Error('Model không trả về nội dung (có thể đã từ chối hoặc hết giới hạn token).')
  try {
    return JSON.parse(raw)
  } catch {
    const fenced = raw.match(/```(?:json)?\s*([\s\S]*?)```/i)
    const candidate = fenced ? fenced[1] : raw.slice(raw.indexOf('{'), raw.lastIndexOf('}') + 1)
    try {
      return JSON.parse(candidate)
    } catch {
      throw new Error('Model trả về nội dung không phải JSON hợp lệ.')
    }
  }
}

async function viaResponses({ instructions, input, schema, name, maxTokens = 2000, request, model }) {
  const res = await sdk().responses.create(
    {
      model: model || llm().model,
      instructions,
      input,
      text: { format: { type: 'json_schema', name, schema, strict: true } },
      max_output_tokens: maxTokens,
      // Không lưu hội thoại trên máy chủ nhà cung cấp (nội dung bài viết là dữ liệu của người dùng)
      store: false
    },
    request
  )
  return {
    data: parseJsonText(res.output_text),
    model: res.model || llm().model,
    usage: { input: res.usage?.input_tokens || 0, output: res.usage?.output_tokens || 0 }
  }
}

// Nhà cung cấp không nhận json_schema (400) → dùng JSON mode và dán schema vào lời dặn
const schemaUnsupported = (error) => error?.status === 400 || error?.status === 422

async function viaChat({ instructions, input, schema, name, maxTokens = 4000, request, model: modelOverride, extra: extraOverride }) {
  // extra (vd. reasoning_effort) chỉ hợp với model mặc định; gọi model khác (Gemma…) có thể truyền extra = {}
  const extra = extraOverride ?? llm().extra
  const model = modelOverride || llm().model
  const ask = (system, responseFormat) =>
    sdk().chat.completions.create(
      {
        model,
        messages: [
          { role: 'system', content: system },
          { role: 'user', content: input }
        ],
        response_format: responseFormat,
        // Model có suy nghĩ (thinking) tính cả phần suy nghĩ vào giới hạn này
        max_tokens: maxTokens,
        temperature: 0.2,
        ...extra
      },
      request
    )
  let res
  try {
    res = await ask(instructions, { type: 'json_schema', json_schema: { name, schema, strict: true } })
  } catch (error) {
    if (!schemaUnsupported(error)) throw error
    const system = `${instructions}\n\nChỉ trả lời bằng MỘT đối tượng JSON đúng JSON Schema sau, không thêm chữ nào khác:\n${JSON.stringify(schema)}`
    res = await ask(system, { type: 'json_object' })
  }
  const choice = res.choices?.[0]
  if (choice?.finish_reason === 'length') throw new Error('Câu trả lời của model bị cắt vì quá dài, hãy thử lại.')
  return {
    data: parseJsonText(choice?.message?.content),
    model: res.model || model,
    usage: { input: res.usage?.prompt_tokens || 0, output: res.usage?.completion_tokens || 0 }
  }
}

/**
 * Gọi model chat, câu trả lời là JSON theo schema.
 * instructions: lời dặn hệ thống; input: ngữ cảnh + bài viết; schema: JSON Schema (strict)
 * model: dùng model khác model mặc định (re-rank, chấm điểm đánh giá); extra: thay tham số riêng của nhà cung cấp
 * fallbackModels: model thử tiếp khi `model` hết hạn mức / quá tải (mặc định: không chuyển khi đã chỉ định model)
 * request: tuỳ chọn cho lần gọi này, ví dụ { timeout: 25_000, maxRetries: 0 } (trợ lý cần trả lời nhanh)
 * Trả về { data, model, usage }
 */
export async function respondJson({ fallbackModels, ...args }) {
  if (override) return override.respond(args)
  const call = (a) => (llm().apiStyle === 'responses' ? viaResponses(a) : viaChat(a))
  // Không chỉ định model: model chính + LLM_FALLBACK_MODELS. Chỉ định model (re-rank, giám khảo): chỉ chuyển khi được truyền fallbackModels
  const chain = args.model ? [args.model, ...(fallbackModels || [])] : [llm().model, ...(llm().fallbackModels || [])]
  if (chain.length === 1) return call({ ...args, model: chain[0] })
  const usable = chain.filter((m) => !(exhausted.get(m) > Date.now()))
  let lastError = null
  for (const model of usable.length ? usable : chain) {
    try {
      return await call({ ...args, model })
    } catch (error) {
      const skipFor = skipSeconds(error)
      if (!skipFor || model === chain.at(-1)) throw error
      exhausted.set(model, Date.now() + skipFor * 1000)
      // eslint-disable-next-line no-console
      console.warn(`⚠️  LLM: ${model} ${error.status === 429 ? 'hết hạn mức' : `đang quá tải (${error.status})`}, chuyển sang ${chain[chain.indexOf(model) + 1]}`)
      lastError = error
    }
  }
  throw lastError
}

// Lỗi nào thì chuyển sang model dự phòng, và bỏ qua model lỗi bao lâu (giây). 0 = không chuyển (lỗi của yêu cầu, không phải của model)
export function skipSeconds(error) {
  const status = error?.status
  if (status === 429) {
    // Hết hạn mức ngày: tới khi Google cấp lại (retryDelay, tối đa 24 giờ); hết hạn mức phút: 1 phút
    const perDay = /PerDay/i.test(String(error.message))
    const delay = Number(String(error.message).match(/"retryDelay":\s*"(\d+)s"/)?.[1]) || (perDay ? 3600 : 60)
    return Math.min(delay, 86_400)
  }
  // 500/502/503/504: model quá tải tạm thời ("high demand"), thường hết sau ít phút
  if ([500, 502, 503, 504].includes(status)) return 30
  return 0
}
