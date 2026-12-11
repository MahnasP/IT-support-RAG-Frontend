import {
  buildApiErrorFromResponse,
  buildApiUrl,
  getGlobalHeaders,
  requestJson,
} from './client'
import {
  ApiError,
  type ChatRequest,
  type ChatResponse,
  type FeedbackRequest,
  type FeedbackResponse,
  type StreamDonePayload,
  type StreamErrorPayload,
  type StreamEvent,
  type StreamStatusPayload,
  type StreamTokenPayload,
} from '@/types/api'

export interface StreamCallbacks {
  onStatus?: (payload: StreamStatusPayload) => void
  onToken?: (payload: StreamTokenPayload) => void
  onDone?: (payload: StreamDonePayload) => void
  onError?: (payload: StreamErrorPayload) => void
}

export interface ChatTransport {
  sendMessage(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse>
  streamMessage(
    request: ChatRequest,
    callbacks: StreamCallbacks,
    signal?: AbortSignal
  ): Promise<void>
  clearSession(sessionId: string, signal?: AbortSignal): Promise<void>
  submitFeedback(payload: FeedbackRequest, signal?: AbortSignal): Promise<FeedbackResponse>
}

function parseSseBlock(block: string): StreamEvent | null {
  const lines = block.split(/\r?\n/)
  let eventType = 'message'
  const dataLines: string[] = []

  for (const line of lines) {
    if (!line || line.startsWith(':')) {
      continue
    }
    if (line.startsWith('event:')) {
      eventType = line.slice('event:'.length).trim()
    } else if (line.startsWith('data:')) {
      dataLines.push(line.slice('data:'.length).trimStart())
    }
  }

  if (dataLines.length === 0) {
    return null
  }

  const rawData = dataLines.join('\n')
  const parsed = JSON.parse(rawData) as Record<string, unknown>

  switch (eventType) {
    case 'status':
      return { type: 'status', data: parsed as unknown as StreamStatusPayload }
    case 'token':
      return { type: 'token', data: parsed as unknown as StreamTokenPayload }
    case 'done':
      return { type: 'done', data: parsed as unknown as StreamDonePayload }
    case 'error':
      return { type: 'error', data: parsed as unknown as StreamErrorPayload }
    default:
      return null
  }
}

export async function consumeChatSseStream(
  bodyStream: ReadableStream<Uint8Array>,
  callbacks: StreamCallbacks
): Promise<void> {
  const reader = bodyStream.getReader()
  const decoder = new TextDecoder()
  let buffer = ''

  try {
    while (true) {
      const { value, done } = await reader.read()
      if (done) {
        break
      }

      buffer += decoder.decode(value, { stream: true })
      const normalized = buffer.replace(/\r\n/g, '\n')
      const blocks = normalized.split('\n\n')
      buffer = blocks.pop() ?? ''

      for (const block of blocks) {
        if (!block.trim()) {
          continue
        }
        const event = parseSseBlock(block)
        if (!event) {
          continue
        }
        if (event.type === 'status') {
          callbacks.onStatus?.(event.data)
        } else if (event.type === 'token') {
          callbacks.onToken?.(event.data)
        } else if (event.type === 'done') {
          callbacks.onDone?.(event.data)
        } else if (event.type === 'error') {
          callbacks.onError?.(event.data)
        }
      }
    }

    if (buffer.trim()) {
      const trailingEvent = parseSseBlock(buffer)
      if (trailingEvent?.type === 'status') {
        callbacks.onStatus?.(trailingEvent.data)
      } else if (trailingEvent?.type === 'token') {
        callbacks.onToken?.(trailingEvent.data)
      } else if (trailingEvent?.type === 'done') {
        callbacks.onDone?.(trailingEvent.data)
      } else if (trailingEvent?.type === 'error') {
        callbacks.onError?.(trailingEvent.data)
      }
    }
  } finally {
    reader.releaseLock()
  }
}

export const chatApi: ChatTransport = {
  sendMessage(request: ChatRequest, signal?: AbortSignal): Promise<ChatResponse> {
    return requestJson<ChatResponse>('/api/v1/chat', {
      method: 'POST',
      body: request,
      timeoutMs: 90_000,
      signal,
    })
  },

  async streamMessage(
    request: ChatRequest,
    callbacks: StreamCallbacks,
    signal?: AbortSignal
  ): Promise<void> {
    // SSE token streaming uses Fetch + ReadableStream so incremental chunks flush as they arrive.
    const response = await fetch(buildApiUrl('/api/v1/chat/stream'), {
      method: 'POST',
      headers: {
        Accept: 'text/event-stream',
        'Content-Type': 'application/json',
        ...getGlobalHeaders(),
      },
      body: JSON.stringify(request),
      signal,
    })

    if (!response.ok) {
      let payload: unknown = null
      try {
        payload = await response.json()
      } catch {
        payload = null
      }
      throw buildApiErrorFromResponse(
        response.status,
        response.statusText,
        payload,
        response.headers.get('Retry-After')
      )
    }

    if (!response.body) {
      throw new ApiError({
        status: 502,
        code: 'BAD_GATEWAY',
        message: 'Streaming response body was empty.',
      })
    }

    await consumeChatSseStream(response.body, callbacks)
  },

  async clearSession(sessionId: string, signal?: AbortSignal): Promise<void> {
    await requestJson<unknown>(`/api/v1/chat/${encodeURIComponent(sessionId)}`, {
      method: 'DELETE',
      timeoutMs: 15_000,
      signal,
    })
  },

  submitFeedback(payload: FeedbackRequest, signal?: AbortSignal): Promise<FeedbackResponse> {
    return requestJson<FeedbackResponse>('/api/v1/feedback', {
      method: 'POST',
      body: payload,
      timeoutMs: 15_000,
      signal,
    })
  },
}
