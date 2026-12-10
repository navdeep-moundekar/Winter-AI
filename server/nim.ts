const bytes=(s:string)=>new TextEncoder().encode(s).length
export type Message = { role: 'user' | 'assistant'; content: string }
export const prompt =
  "You are Winter AI, a general-purpose assistant. Match the user's language. Lead with the useful answer. Be clear about what you know and what you're assuming. Don't invent sources or claim you've browsed, run code, or opened files. Don't claim to remember anything outside the current conversation."
const base = 'https://integrate.api.nvidia.com/v1'
export class Problem extends Error {
  status: number
  retry: string | null
  constructor(status: number, message: string, retry: string | null = null) {
    super(message)
    this.status = status
    this.retry = retry
  }
}
export function context(input: unknown): Message[] {
  if (!Array.isArray(input) || !input.length || input.length > 101 || input.length % 2 === 0)
    throw new Problem(400, 'Expected complete turns followed by a question.')
  for (const [i, m] of input.entries()) {
    if (
      !m ||
      m.role !== (i % 2 ? 'assistant' : 'user') ||
      typeof m.content !== 'string' ||
      !m.content.trim() ||
      bytes(m.content) > 32000
    )
      throw new Problem(400, 'Invalid role or message size (32 KB maximum).')
  }
  // A UTF-8 byte budget is conservative for byte-fallback tokenizers. Leave room for template and output.
  let start = input.length - 1,
    size = bytes(input[start].content) + 16
  while (start >= 2) {
    const pair =
      bytes(input[start - 1].content) + bytes(input[start - 2].content) + 32
    if (size + pair > 32768) break
    size += pair
    start -= 2
  }
  return input.slice(start).map(({ role, content }) => ({ role, content }))
}
export async function* answerText(body: ReadableStream<Uint8Array>) {
  const reader = body.getReader(),
    decoder = new TextDecoder()
  let buffer = '',
    data: string[] = []
  try {
    while (true) {
      const next = await reader.read()
      buffer += next.done ? decoder.decode() : decoder.decode(next.value, { stream: true })
      let pos
      while ((pos = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, pos).replace(/\r$/, '')
        buffer = buffer.slice(pos + 1)
        if (line.startsWith('data:')) data.push(line.slice(5).trimStart())
        if (!line && data.length) {
          const payload = data.join('\n')
          data = []
          if (payload === '[DONE]') return
          const event = JSON.parse(payload)
          if (event.error) throw new Problem(502, 'NVIDIA interrupted the response.')
          const delta = event.choices?.[0]?.delta?.content
          if (typeof delta === 'string' && delta) yield delta
        }
      }
      if (buffer.length > 262144 || data.join('').length > 262144)
        throw new Problem(502, 'Invalid stream event.')
      if (next.done) throw new Problem(502, 'The response was interrupted. Retry when ready.')
    }
  } finally {
    await reader.cancel().catch(() => {})
    reader.releaseLock()
  }
}
