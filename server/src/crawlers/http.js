// Tải trang từ nguồn công khai một cách lịch sự: mỗi máy chủ cách nhau tối thiểu `delayMs`,
// có giới hạn thời gian, thử lại khi lỗi mạng / 429 / 5xx, và tự giới thiệu bằng User-Agent.
const USER_AGENT = 'DocForumDirectorySync/1.0 (student course project; non-commercial)'
const lastHit = new Map()
const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

export class CrawlError extends Error {
  constructor(message, status) {
    super(message)
    this.status = status
  }
}

async function politeGap(url, delayMs) {
  const host = new URL(url).host
  const gap = (lastHit.get(host) || 0) + delayMs - Date.now()
  if (gap > 0) await wait(gap)
  lastHit.set(host, Date.now())
}

export async function request(url, { method = 'GET', body, headers = {}, delayMs = 1500, timeoutMs = 30000, retries = 3, signal } = {}) {
  for (let attempt = 0; ; attempt += 1) {
    if (signal?.aborted) throw new CrawlError('Đã dừng đồng bộ.')
    await politeGap(url, delayMs)
    try {
      const res = await fetch(url, {
        method,
        headers: { 'User-Agent': USER_AGENT, 'Accept-Language': 'vi', ...(body ? { 'Content-Type': 'application/json' } : {}), ...headers },
        body: body ? JSON.stringify(body) : undefined,
        signal: AbortSignal.timeout(timeoutMs)
      })
      if (res.status === 429 || res.status >= 500) throw new CrawlError(`${url} trả về ${res.status}`, res.status)
      if (!res.ok) throw new CrawlError(`${url} trả về ${res.status}`, res.status)
      return res
    } catch (error) {
      const retryable = !(error instanceof CrawlError) || error.status === 429 || error.status >= 500
      if (!retryable || attempt >= retries) throw error
      await wait(delayMs * 2 ** (attempt + 1))
    }
  }
}

export const getText = async (url, options) => (await request(url, options)).text()
export const postJson = async (url, body, options) => (await request(url, { ...options, method: 'POST', body })).json()
