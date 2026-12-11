import { AxiosError, AxiosHeaders, type AxiosAdapter, type InternalAxiosRequestConfig } from 'axios'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { consumeChatSseStream } from '@/api/chatApi'
import {
  apiClient,
  extractFastApiErrorMessage,
  parseRetryAfterSeconds,
  requestJson,
  setGlobalHeaderProvider,
  uploadFormDataWithProgress,
} from '@/api/client'
import { ApiError } from '@/types/api'

const originalAdapter = apiClient.defaults.adapter

describe('Axios API client and SSE transport', () => {
  afterEach(() => {
    apiClient.defaults.adapter = originalAdapter
    setGlobalHeaderProvider(null)
    vi.restoreAllMocks()
  })

  it('parses Retry-After header seconds and falls back to 60', () => {
    expect(parseRetryAfterSeconds('42')).toBe(42)
    expect(parseRetryAfterSeconds(null)).toBe(60)
    expect(parseRetryAfterSeconds('not-a-number')).toBe(60)
  })

  it('normalizes FastAPI string and Pydantic array validation details', () => {
    expect(extractFastApiErrorMessage({ detail: 'Invalid key' }, 'Fallback')).toBe(
      'Invalid key'
    )
    expect(
      extractFastApiErrorMessage(
        {
          detail: [
            { loc: ['body', 'query'], msg: 'String should have at least 1 character' },
          ],
        },
        'Fallback'
      )
    ).toBe('body.query: String should have at least 1 character')
  })

  it('throws ApiError with retryAfterSeconds on 429 and injects global headers via Axios interceptor', async () => {
    setGlobalHeaderProvider(() => ({ Authorization: 'Bearer test-token' }))

    let capturedConfig: InternalAxiosRequestConfig | undefined

    const mockAdapter: AxiosAdapter = async (config) => {
      capturedConfig = config
      throw new AxiosError(
        'Request failed with status code 429',
        AxiosError.ERR_BAD_REQUEST,
        config,
        null,
        {
          data: { detail: 'Rate limit exceeded' },
          status: 429,
          statusText: 'Too Many Requests',
          headers: new AxiosHeaders({
            'content-type': 'application/json',
            'retry-after': '37',
          }),
          config,
        }
      )
    }

    apiClient.defaults.adapter = mockAdapter

    await expect(
      requestJson('/api/v1/chat', { method: 'POST', body: { query: 'VPN down' } })
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 429,
      code: 'RATE_LIMITED',
      retryAfterSeconds: 37,
      message: 'Rate limit exceeded',
    } satisfies Partial<ApiError>)

    expect(AxiosHeaders.from(capturedConfig?.headers).get('Authorization')).toBe(
      'Bearer test-token'
    )
  })

  it('normalizes Axios timeout errors and supports upload progress via Axios', async () => {
    apiClient.defaults.adapter = async (config) => {
      throw new AxiosError('timeout of 5000ms exceeded', AxiosError.ECONNABORTED, config)
    }

    await expect(
      requestJson('/api/v1/health', { timeoutMs: 5000 })
    ).rejects.toMatchObject({
      name: 'ApiError',
      status: 0,
      code: 'TIMEOUT',
    } satisfies Partial<ApiError>)

    const progressValues: number[] = []
    apiClient.defaults.adapter = async (config) => {
      config.onUploadProgress?.({
        loaded: 50,
        total: 100,
        progress: 0.5,
        bytes: 50,
        rate: 100,
        estimated: 1,
        upload: true,
        lengthComputable: true,
      })
      return {
        data: {
          filename: 'vpn.md',
          document_type: 'technical',
          chunks_indexed: 5,
          status: 'indexed',
        },
        status: 200,
        statusText: 'OK',
        headers: new AxiosHeaders(),
        config,
      }
    }

    const formData = new FormData()
    formData.append('file', new File(['# VPN'], 'vpn.md', { type: 'text/markdown' }))

    const result = await uploadFormDataWithProgress<{ chunks_indexed: number }>(
      '/api/v1/ingest',
      formData,
      {
        headers: { 'X-API-Key': 'admin-key' },
        onProgress: (pct) => progressValues.push(pct),
      }
    )

    expect(result.chunks_indexed).toBe(5)
    expect(progressValues).toEqual([50, 100])
  })

  it('parses chunked SSE status, token, and done events across boundaries', async () => {
    const encoder = new TextEncoder()
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(
          encoder.encode(
            'event: status\ndata: {"node":"retrieve_kb","label":"Searching KB"}\n\n'
          )
        )
        controller.enqueue(encoder.encode('event: token\ndata: {"content":"Reset "}\n\n'))
        controller.enqueue(encoder.encode('event: token\ndata: {"conte'))
        controller.enqueue(encoder.encode('nt":"MFA"}\n\n'))
        controller.enqueue(
          encoder.encode(
            'event: done\ndata: {"answer_source":"kb","confidence":"high","sources":[],"trace":["router:kb"],"audit_id":99}\n\n'
          )
        )
        controller.close()
      },
    })

    const statuses: string[] = []
    let tokens = ''
    let doneAuditId: number | null | undefined

    await consumeChatSseStream(stream, {
      onStatus: (s) => statuses.push(`${s.node}:${s.label}`),
      onToken: (t) => {
        tokens += t.content
      },
      onDone: (d) => {
        doneAuditId = d.audit_id
      },
    })

    expect(statuses).toEqual(['retrieve_kb:Searching KB'])
    expect(tokens).toBe('Reset MFA')
    expect(doneAuditId).toBe(99)
  })
})
