export interface HealthResponse {
  status: 'ok' | string
}

export interface ReadyResponse {
  status: 'ready' | string
}

export type AnswerSource = 'kb' | 'web' | 'direct' | 'fallback' | 'blocked'

export type ConfidenceLevel = 'high' | 'medium' | 'low'

export interface SourceDocument {
  type?: 'kb' | 'web' | string | null
  title?: string | null
  source?: string | null
  page_label?: string | null
  section_path?: string | null
  score?: number | null
}

export interface ChatRequest {
  query: string
  session_id?: string | null
}

export interface ChatResponse {
  answer: string
  answer_source?: AnswerSource | null
  confidence?: ConfidenceLevel | null
  sources: SourceDocument[]
  trace: string[]
  audit_id?: number | null
  session_id?: string | null
}

export type DocumentType =
  | 'faq'
  | 'policy'
  | 'program'
  | 'operational'
  | 'technical'
  | 'general'

export type IngestStatus = 'indexed' | 'skipped_unchanged' | 'updated' | string

export interface IngestResponse {
  filename: string
  document_type: string
  chunks_indexed: number
  status: IngestStatus
}

export interface AuditRecord {
  id: number
  created_at: string
  session_id?: string | null
  question: string
  rewritten_query?: string | null
  route?: string | null
  kb_grade?: string | null
  web_grade?: string | null
  retries: number
  kb_doc_count: number
  web_result_count: number
  answer_source?: string | null
  confidence?: string | null
  answer: string
  citations: Record<string, unknown>[]
  trace: string[]
  latency_ms?: number | null
  status: 'success' | 'error' | string
  error_message?: string | null
}

export interface AuditListParams {
  limit?: number
  offset?: number
  session_id?: string
}

export interface AuditListResponse {
  items: AuditRecord[]
  limit: number
  offset: number
}

// v1.1 Streaming SSE contracts
export interface StreamStatusPayload {
  node: string
  label: string
}

export interface StreamTokenPayload {
  content: string
}

export interface StreamDonePayload {
  answer_source?: AnswerSource | null
  confidence?: ConfidenceLevel | null
  sources: SourceDocument[]
  trace: string[]
  audit_id?: number | null
  session_id?: string | null
}

export interface StreamErrorPayload {
  detail: string
  status_code?: number
}

export type StreamEvent =
  | { type: 'status'; data: StreamStatusPayload }
  | { type: 'token'; data: StreamTokenPayload }
  | { type: 'done'; data: StreamDonePayload }
  | { type: 'error'; data: StreamErrorPayload }

// v1.1 Feedback scoring contracts
export interface FeedbackRequest {
  audit_id: number
  session_id?: string | null
  score: 1 | -1
  comment?: string | null
}

export interface FeedbackResponse {
  status: string
}

export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'NOT_FOUND'
  | 'PAYLOAD_TOO_LARGE'
  | 'UNSUPPORTED_MEDIA_TYPE'
  | 'VALIDATION_ERROR'
  | 'RATE_LIMITED'
  | 'BAD_GATEWAY'
  | 'SERVICE_UNAVAILABLE'
  | 'TIMEOUT'
  | 'NETWORK_ERROR'
  | 'ABORTED'
  | 'UNKNOWN'

export interface ApiErrorOptions {
  status: number
  code: ApiErrorCode
  message: string
  retryAfterSeconds?: number
  details?: unknown
}

export class ApiError extends Error {
  readonly status: number
  readonly code: ApiErrorCode
  readonly retryAfterSeconds?: number
  readonly details?: unknown

  constructor(options: ApiErrorOptions) {
    super(options.message)
    this.name = 'ApiError'
    this.status = options.status
    this.code = options.code
    this.retryAfterSeconds = options.retryAfterSeconds
    this.details = options.details
  }
}
