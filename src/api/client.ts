import axios, {
  AxiosError,
  AxiosHeaders,
  type AxiosResponseHeaders,
  type RawAxiosResponseHeaders,
} from 'axios'

import { env } from '@/config/env'
import { ApiError, type ApiErrorCode } from '@/types/api'

export type GlobalHeaderProvider = () => Record<string, string>

let globalHeaderProvider: GlobalHeaderProvider | null = null

/**
 * Registers a provider for global request headers (e.g. Bearer auth or X-User-Id in v1.1).
 */
export function setGlobalHeaderProvider(provider: GlobalHeaderProvider | null): void {
  globalHeaderProvider = provider
}

export function getGlobalHeaders(): Record<string, string> {
  return globalHeaderProvider ? globalHeaderProvider() : {}
}

export function buildApiUrl(
  path: string,
  query?: Record<string, string | number | undefined>
): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`
  const base = `${env.apiBaseUrl}${normalizedPath}`

  if (!query) {
    return base
  }

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) {
    if (value !== undefined && value !== '') {
      params.set(key, String(value))
    }
  }

  const queryString = params.toString()
  return queryString ? `${base}?${queryString}` : base
}

export function mapStatusToErrorCode(status: number): ApiErrorCode {
  switch (status) {
    case 400:
      return 'BAD_REQUEST'
    case 401:
      return 'UNAUTHORIZED'
    case 404:
      return 'NOT_FOUND'
    case 413:
      return 'PAYLOAD_TOO_LARGE'
    case 415:
      return 'UNSUPPORTED_MEDIA_TYPE'
    case 422:
      return 'VALIDATION_ERROR'
    case 429:
      return 'RATE_LIMITED'
    case 502:
      return 'BAD_GATEWAY'
    case 503:
      return 'SERVICE_UNAVAILABLE'
    default:
      return 'UNKNOWN'
  }
}

export function parseRetryAfterSeconds(
  headerValue: string | null | undefined,
  fallbackSeconds = 60
): number {
  if (!headerValue) {
    return fallbackSeconds
  }

  const trimmed = headerValue.trim()
  if (/^\d+$/.test(trimmed)) {
    const parsed = Number.parseInt(trimmed, 10)
    return Number.isFinite(parsed) && parsed > 0 ? parsed : fallbackSeconds
  }

  const targetDateMs = Date.parse(trimmed)
  if (!Number.isNaN(targetDateMs)) {
    const diffSeconds = Math.ceil((targetDateMs - Date.now()) / 1000)
    return diffSeconds > 0 ? diffSeconds : 1
  }

  return fallbackSeconds
}

export function extractFastApiErrorMessage(
  payload: unknown,
  fallbackMessage: string
): string {
  if (typeof payload === 'string' && payload.trim().length > 0) {
    return payload.trim()
  }

  if (payload && typeof payload === 'object') {
    const record = payload as Record<string, unknown>
    const detail = record.detail

    if (typeof detail === 'string' && detail.trim().length > 0) {
      return detail.trim()
    }

    if (Array.isArray(detail) && detail.length > 0) {
      const messages = detail
        .map((item) => {
          if (item && typeof item === 'object') {
            const entry = item as Record<string, unknown>
            const msg = typeof entry.msg === 'string' ? entry.msg : null
            const loc = Array.isArray(entry.loc)
              ? entry.loc
                  .filter(
                    (part) => typeof part === 'string' || typeof part === 'number'
                  )
                  .join('.')
              : null
            if (msg && loc) {
              return `${loc}: ${msg}`
            }
            return msg
          }
          return null
        })
        .filter((msg): msg is string => Boolean(msg))

      if (messages.length > 0) {
        return messages.join('; ')
      }
    }

    if (typeof record.message === 'string' && record.message.trim().length > 0) {
      return record.message.trim()
    }
  }

  return fallbackMessage
}

function readHeaderValue(
  headers: RawAxiosResponseHeaders | AxiosResponseHeaders | undefined,
  headerName: string
): string | null {
  if (!headers) {
    return null
  }

  if (headers instanceof AxiosHeaders || typeof headers.get === 'function') {
    const value = (headers as AxiosHeaders).get(headerName)
    if (typeof value === 'string') {
      return value
    }
    if (Array.isArray(value) && value.length > 0) {
      return String(value[0])
    }
  }

  const targetLower = headerName.toLowerCase()
  for (const [key, value] of Object.entries(headers)) {
    if (key.toLowerCase() === targetLower && value !== undefined && value !== null) {
      return Array.isArray(value) ? String(value[0]) : String(value)
    }
  }

  return null
}

export function buildApiErrorFromResponse(
  status: number,
  statusText: string,
  payload: unknown,
  retryAfterHeader: string | null
): ApiError {
  const code = mapStatusToErrorCode(status)
  const defaultMsg = statusText
    ? `Request failed (${status} ${statusText})`
    : `Request failed with status ${status}`
  const message = extractFastApiErrorMessage(payload, defaultMsg)
  const retryAfterSeconds =
    status === 429 ? parseRetryAfterSeconds(retryAfterHeader, 60) : undefined

  return new ApiError({
    status,
    code,
    message,
    retryAfterSeconds,
    details: payload,
  })
}

export function normalizeAxiosError(error: unknown): ApiError {
  if (error instanceof ApiError) {
    return error
  }

  if (axios.isCancel(error)) {
    return new ApiError({
      status: 0,
      code: 'ABORTED',
      message: 'Request was cancelled.',
    })
  }

  if (axios.isAxiosError(error)) {
    if (
      error.code === AxiosError.ECONNABORTED ||
      error.code === AxiosError.ETIMEDOUT
    ) {
      return new ApiError({
        status: 0,
        code: 'TIMEOUT',
        message: 'The request timed out while waiting for the backend service.',
      })
    }

    if (error.response) {
      return buildApiErrorFromResponse(
        error.response.status,
        error.response.statusText ?? '',
        error.response.data,
        readHeaderValue(error.response.headers, 'retry-after')
      )
    }

    return new ApiError({
      status: 0,
      code: 'NETWORK_ERROR',
      message: error.message
        ? `Unable to reach the backend service: ${error.message}`
        : 'Unable to reach the backend service.',
    })
  }

  return new ApiError({
    status: 0,
    code: 'NETWORK_ERROR',
    message:
      error instanceof Error
        ? `Unable to reach the backend service: ${error.message}`
        : 'Unable to reach the backend service.',
  })
}

export const apiClient = axios.create({
  baseURL: env.apiBaseUrl,
  headers: {
    Accept: 'application/json',
  },
})

apiClient.interceptors.request.use((config) => {
  const headers = AxiosHeaders.from(config.headers)
  for (const [key, value] of Object.entries(getGlobalHeaders())) {
    if (!headers.has(key)) {
      headers.set(key, value)
    }
  }
  config.headers = headers
  return config
})

apiClient.interceptors.response.use(
  (response) => response,
  (error) => Promise.reject(normalizeAxiosError(error))
)

export interface RequestOptions {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
  body?: unknown
  headers?: Record<string, string>
  query?: Record<string, string | number | undefined>
  timeoutMs?: number
  signal?: AbortSignal
}

export async function requestJson<T>(
  path: string,
  options: RequestOptions = {}
): Promise<T> {
  const {
    method = 'GET',
    body,
    headers = {},
    query,
    timeoutMs = 60_000,
    signal,
  } = options

  const cleanParams: Record<string, string | number> = {}
  if (query) {
    for (const [key, value] of Object.entries(query)) {
      if (value !== undefined && value !== '') {
        cleanParams[key] = value
      }
    }
  }

  const response = await apiClient.request<T>({
    url: path,
    method,
    data: body,
    params: Object.keys(cleanParams).length > 0 ? cleanParams : undefined,
    headers,
    timeout: timeoutMs,
    signal,
  })

  return response.data
}

export interface UploadProgressOptions {
  headers?: Record<string, string>
  timeoutMs?: number
  signal?: AbortSignal
  onProgress?: (percent: number) => void
}

export async function uploadFormDataWithProgress<T>(
  path: string,
  formData: FormData,
  options: UploadProgressOptions = {}
): Promise<T> {
  const { headers = {}, timeoutMs = 120_000, signal, onProgress } = options

  const response = await apiClient.post<T>(path, formData, {
    headers,
    timeout: timeoutMs,
    signal,
    onUploadProgress: (progressEvent) => {
      if (progressEvent.total && progressEvent.total > 0 && onProgress) {
        const percent = Math.min(
          100,
          Math.round((progressEvent.loaded / progressEvent.total) * 100)
        )
        onProgress(percent)
      }
    },
  })

  onProgress?.(100)
  return response.data
}
