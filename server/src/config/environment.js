import 'dotenv/config' // Load environment variables from .env file

// Nhà cung cấp model cho lớp AI duyệt bài. Cả ba đều nói chuyện qua giao thức kiểu OpenAI (thư viện `openai`).
//   gemini: Google Gemini API, gói miễn phí (key tạo ở Google AI Studio, KHÔNG bật thanh toán thì không bao giờ bị tính tiền)
//   ollama: model chạy ngay trên máy (https://ollama.com), không cần key, không gửi dữ liệu ra ngoài, 0 đồng
//   openai: OpenAI (ChatGPT) trả phí theo token
export const LLM_PRESETS = {
  gemini: {
    label: 'Google Gemini (gói miễn phí)',
    free: true,
    baseURL: 'https://generativelanguage.googleapis.com/v1beta/openai/',
    keyVar: 'GEMINI_API_KEY',
    // gemini-4-hydrogen nhanh hơn nhưng gói miễn phí chỉ cho 20 lần gọi / ngày / project: không đủ cho duyệt bài + trợ lý
    model: 'gemini-3.6-flash',
    // Model chat thứ hai khi model chính hết hạn mức (429): flash-lite có hạn mức miễn phí lớn
    fallbackModels: ['gemini-3.5-flash-lite'],
    embedModel: 'gemini-embedding-001',
    // Model nhỏ, nhanh cho bước re-ranking
    rerankModel: 'gemini-3.5-flash-lite',
    // Khi model re-rank quá tải (503) hoặc hết hạn mức (429)
    rerankFallbackModels: ['gemini-3.1-flash-lite'],
    dimensions: 3072,
    apiStyle: 'chat',
    // Gói miễn phí giới hạn số yêu cầu mỗi phút: phân tích lần lượt từng bài
    concurrency: 1,
    timeoutMs: 90_000,
    sendDimensions: false,
    extra: { reasoning_effort: 'low' }
  },
  ollama: {
    label: 'Ollama (chạy trên máy)',
    free: true,
    // Địa chỉ lấy từ OLLAMA_HOST (mặc định http://localhost:11434), xem resolveLLM
    baseURL: null,
    keyVar: null,
    model: 'gemma3:4b',
    fallbackModels: [],
    embedModel: 'bge-m3',
    rerankModel: null,
    rerankFallbackModels: [],
    dimensions: 1024,
    apiStyle: 'chat',
    concurrency: 1,
    // Máy không có GPU chạy chậm: cho mỗi bài tới 5 phút
    timeoutMs: 300_000,
    sendDimensions: false,
    extra: {}
  },
  openai: {
    label: 'OpenAI (trả phí)',
    free: false,
    baseURL: undefined,
    keyVar: 'OPENAI_API_KEY',
    model: 'gpt-6-luna',
    fallbackModels: [],
    embedModel: 'text-embedding-3-small',
    rerankModel: null,
    rerankFallbackModels: [],
    dimensions: 1536,
    apiStyle: 'responses',
    concurrency: 2,
    timeoutMs: 60_000,
    sendDimensions: true,
    extra: {}
  }
}

// Danh sách model dự phòng từ biến môi trường: 'a,b' → ['a','b']; 'none' → []; không đặt → mặc định
const modelList = (value, fallback) =>
  value === 'none'
    ? []
    : value
      ? value
        .split(',')
        .map((m) => m.trim())
        .filter(Boolean)
      : fallback

export function resolveLLM() {
  const e = process.env
  // Không ghi LLM_PROVIDER: có GEMINI_API_KEY → gemini; chỉ có OPENAI_API_KEY → openai; không có gì → gemini (đang tắt)
  const provider = LLM_PRESETS[e.LLM_PROVIDER] ? e.LLM_PROVIDER : e.OPENAI_API_KEY && !e.GEMINI_API_KEY ? 'openai' : 'gemini'
  const p = LLM_PRESETS[provider]
  const apiKey = p.keyVar ? e[p.keyVar] || '' : 'ollama'
  return {
    provider,
    label: p.label,
    free: p.free,
    apiKey,
    // ollama không cần key nhưng phải chọn rõ LLM_PROVIDER='ollama' mới bật
    configured: provider === 'ollama' ? e.LLM_PROVIDER === 'ollama' : Boolean(apiKey),
    keyVar: p.keyVar,
    baseURL: e.LLM_BASE_URL || (provider === 'ollama' ? `${(e.OLLAMA_HOST || 'http://localhost:11434').replace(/\/+$/, '')}/v1` : p.baseURL),
    // OPENAI_MODEL / OPENAI_EMBED_MODEL: tên cũ, vẫn đọc khi dùng openai
    model: e.LLM_MODEL || (provider === 'openai' && e.OPENAI_MODEL) || p.model,
    embedModel: e.LLM_EMBED_MODEL || (provider === 'openai' && e.OPENAI_EMBED_MODEL) || p.embedModel,
    // LLM_FALLBACK_MODELS='a,b': thử lần lượt khi model chính báo hết hạn mức; 'none' = tắt
    fallbackModels: modelList(e.LLM_FALLBACK_MODELS, e.LLM_MODEL ? [] : p.fallbackModels),
    rerankModel: e.LLM_RERANK_MODEL || p.rerankModel || e.LLM_MODEL || (provider === 'openai' && e.OPENAI_MODEL) || p.model,
    // LLM_RERANK_FALLBACK_MODELS='a,b' | 'none'
    rerankFallbackModels: modelList(e.LLM_RERANK_FALLBACK_MODELS, e.LLM_RERANK_MODEL ? [] : p.rerankFallbackModels),
    dimensions: Number(e.RAG_EMBED_DIMENSIONS) || p.dimensions,
    apiStyle: ['chat', 'responses'].includes(e.LLM_API_STYLE) ? e.LLM_API_STYLE : p.apiStyle,
    concurrency: Math.max(1, Number(e.LLM_CONCURRENCY) || p.concurrency),
    timeoutMs: Number(e.LLM_TIMEOUT_MS) || p.timeoutMs,
    sendDimensions: p.sendDimensions,
    extra: p.extra
  }
}

export const env = {
  MONGODB_URI: process.env.MONGODB_URI,
  DATABASE_NAME: process.env.DATABASE_NAME,
  APP_HOST: process.env.APP_HOST,
  // Nền tảng như Railway, Render cấp cổng qua PORT: ưu tiên PORT, không có thì dùng APP_PORT
  APP_PORT: process.env.PORT || process.env.APP_PORT,
  AUTHOR: process.env.AUTHOR,
  // Số lớp proxy đứng trước server (Docker: 1 = nginx). Để trống khi chạy trực tiếp, tránh bị giả IP qua X-Forwarded-For
  TRUST_PROXY: /^\d+$/.test(process.env.TRUST_PROXY || '') ? Number(process.env.TRUST_PROXY) : process.env.TRUST_PROXY || false,
  // Danh sách origin của client được phép gọi API, ngăn cách bằng dấu phẩy
  CLIENT_ORIGINS: (process.env.CLIENT_ORIGINS || 'http://localhost:5173,http://localhost:4173')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean),
  // Email Google của quản trị viên, ngăn cách bằng dấu phẩy (không phân biệt hoa thường)
  ADMIN_EMAILS: (process.env.ADMIN_EMAILS || '')
    .split(',')
    .map((email) => email.trim().toLowerCase())
    .filter(Boolean),
  // Duyệt bài: 'risk' = chỉ giữ bài dính luật rủi ro (mặc định), 'all' = mọi bài đánh giá chờ duyệt
  MODERATION_MODE: process.env.MODERATION_MODE === 'all' ? 'all' : 'risk',
  // Số báo cáo đang mở khiến bài tự tạm ẩn chờ quản trị viên xem
  REPORT_HIDE_THRESHOLD: Math.max(1, Number(process.env.REPORT_HIDE_THRESHOLD) || 3),

  // Lớp LLM hỗ trợ duyệt (RAG, src/rag): xem LLM bên dưới. Chưa cấu hình nhà cung cấp thì lớp này tắt, duyệt theo luật vẫn chạy.
  LLM: resolveLLM(),
  // off = tắt; pending = chỉ phân tích bài đang chờ duyệt (mặc định); all = phân tích cả bài đăng ngay, AI được giữ bài rủi ro cao lại
  LLM_REVIEW: ['off', 'pending', 'all'].includes(process.env.LLM_REVIEW) ? process.env.LLM_REVIEW : 'pending',
  // auto = thử Atlas Vector Search, không được thì tự tính cosine trong ứng dụng; atlas | local = ép một cách
  RAG_VECTOR_SEARCH: ['auto', 'atlas', 'local'].includes(process.env.RAG_VECTOR_SEARCH) ? process.env.RAG_VECTOR_SEARCH : 'auto',
  RAG_VECTOR_INDEX: process.env.RAG_VECTOR_INDEX || 'rag_vector_index',
  // Truy xuất: hybrid (vector + BM25, gộp bằng RRF, mặc định) | vector | keyword
  RAG_SEARCH: ['hybrid', 'vector', 'keyword'].includes(process.env.RAG_SEARCH) ? process.env.RAG_SEARCH : 'hybrid',
  // Re-ranking sau truy xuất: llm (model nhỏ chấm lại mức liên quan) | off
  RAG_RERANK: ['llm', 'off'].includes(process.env.RAG_RERANK) ? process.env.RAG_RERANK : 'llm',
  // Chia đoạn kho tri thức: section | paragraph | window (xem src/rag/chunking.js và docs/RAG_EVAL.md)
  RAG_CHUNKING: ['section', 'paragraph', 'window'].includes(process.env.RAG_CHUNKING) ? process.env.RAG_CHUNKING : 'section',
  // Đưa bài viết công khai vào kho tri thức để trợ lý trả lời bằng trải nghiệm thật của cộng đồng (rag/postIndex.js)
  RAG_INDEX_POSTS: process.env.RAG_INDEX_POSTS === 'off' ? 'off' : 'on',
  // Bao lâu đối chiếu toàn bộ bài viết với kho một lần (phút), để bắt thay đổi không đi qua PostModel; 0 = tắt
  RAG_POST_SYNC_MINUTES: process.env.RAG_POST_SYNC_MINUTES === undefined ? 30 : Number(process.env.RAG_POST_SYNC_MINUTES) || 0,
  // Trợ lý (trang /tro-ly) dùng chung nhà cung cấp model ở trên: on (mặc định khi đã cấu hình model) | off = chỉ trả lời theo câu hỏi thường gặp
  ASSISTANT_AI: process.env.ASSISTANT_AI === 'off' ? 'off' : 'on',
  // Thời gian chờ tối đa một câu trả lời của trợ lý (ms); để trống = 30 giây (Ollama: 3 phút)
  ASSISTANT_TIMEOUT_MS: Number(process.env.ASSISTANT_TIMEOUT_MS) || 0
}
