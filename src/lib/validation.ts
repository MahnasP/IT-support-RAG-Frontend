import type { ParsedTraceStep } from '@/types/chat'

export const MAX_QUERY_LENGTH = 4000
export const MAX_CONSECUTIVE_IDENTICAL_CHARS = 29
export const SESSION_ID_REGEX = /^[a-zA-Z0-9._:-]{1,128}$/
export const ALLOWED_INGEST_EXTENSIONS = [
  '.pdf',
  '.docx',
  '.md',
  '.markdown',
  '.txt',
] as const
export const MAX_INGEST_FILE_BYTES = 20 * 1024 * 1024 // 20 MB

const ALPHANUMERIC_REGEX = /[\p{L}\p{N}]/u
const REPEATED_CHAR_REGEX = /(.)\1{29,}/u

export interface QueryValidationResult {
  valid: boolean
  error: string | null
  length: number
  trimmedLength: number
}

export function isValidSessionId(sessionId: string): boolean {
  return SESSION_ID_REGEX.test(sessionId)
}

export function generateSessionId(): string {
  const timestamp = Date.now().toString(36)
  const randomPart =
    typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
      ? crypto.randomUUID().replace(/-/g, '').slice(0, 12)
      : Math.random().toString(36).slice(2, 14)

  const candidate = `it-${timestamp}-${randomPart}`
  return isValidSessionId(candidate) ? candidate : `it-${timestamp}`
}

export function validateChatQuery(rawQuery: string): QueryValidationResult {
  const length = rawQuery.length
  const trimmed = rawQuery.trim()
  const trimmedLength = trimmed.length

  if (length > MAX_QUERY_LENGTH) {
    return {
      valid: false,
      error: `Message exceeds the ${MAX_QUERY_LENGTH.toLocaleString()} character limit.`,
      length,
      trimmedLength,
    }
  }

  if (trimmedLength === 0) {
    return {
      valid: false,
      error: 'Please enter an IT support question.',
      length,
      trimmedLength,
    }
  }

  if (!ALPHANUMERIC_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: 'Message must include at least one letter or number.',
      length,
      trimmedLength,
    }
  }

  if (REPEATED_CHAR_REGEX.test(trimmed)) {
    return {
      valid: false,
      error: 'Message cannot contain 30 or more identical consecutive characters.',
      length,
      trimmedLength,
    }
  }

  return {
    valid: true,
    error: null,
    length,
    trimmedLength,
  }
}

export interface FileValidationResult {
  valid: boolean
  error: string | null
  extension: string
}

export function getFileExtension(filename: string): string {
  const dotIndex = filename.lastIndexOf('.')
  if (dotIndex < 0) {
    return ''
  }
  return filename.slice(dotIndex).toLowerCase()
}

export function validateIngestFile(
  file: Pick<File, 'name' | 'size'>
): FileValidationResult {
  const extension = getFileExtension(file.name)
  const isAllowedExtension = (
    ALLOWED_INGEST_EXTENSIONS as readonly string[]
  ).includes(extension)

  if (!isAllowedExtension) {
    return {
      valid: false,
      error: `Unsupported file type "${extension || 'none'}". Allowed: ${ALLOWED_INGEST_EXTENSIONS.join(', ')}.`,
      extension,
    }
  }

  if (file.size <= 0) {
    return {
      valid: false,
      error: 'File is empty (0 bytes) and cannot be indexed.',
      extension,
    }
  }

  if (file.size > MAX_INGEST_FILE_BYTES) {
    return {
      valid: false,
      error: 'File exceeds the 20 MB maximum upload size.',
      extension,
    }
  }

  return {
    valid: true,
    error: null,
    extension,
  }
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes} B`
  }
  if (bytes < 1024 * 1024) {
    return `${(bytes / 1024).toFixed(1)} KB`
  }
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

export function hasPiiRedaction(trace: string[]): boolean {
  return trace.some((entry) => entry.startsWith('guardrail:redacted:'))
}

export function getRedactedCategories(trace: string[]): string[] {
  return trace
    .filter((entry) => entry.startsWith('guardrail:redacted:'))
    .map((entry) => entry.replace(/^guardrail:redacted:/, '').trim())
    .filter(Boolean)
}

const TRACE_STAGE_LABELS: Record<string, string> = {
  router: 'Routed query',
  rewrite: 'Rewrote search query',
  retrieve_kb: 'Searched internal KB',
  grade_kb: 'Evaluated KB evidence',
  retrieve_web: 'Searched external web',
  grade_web: 'Evaluated web results',
  generate_kb: 'Generated KB-grounded answer',
  generate_web: 'Generated web-assisted answer',
  generate_direct: 'Generated direct response',
  generate_fallback: 'Generated fallback guidance',
  guardrail: 'Applied safety & PII guardrails',
}

export function parseTraceSteps(trace: string[]): ParsedTraceStep[] {
  return trace.map((raw) => {
    const parts = raw.split(':')
    const stage = parts[0] ?? raw
    const rest = parts.slice(1).join(':').trim()

    if (stage === 'guardrail' && rest.startsWith('redacted:')) {
      const category = rest.replace('redacted:', '')
      return {
        raw,
        stage,
        label: 'Masked sensitive input before processing',
        detail: category,
        status: 'warning',
      }
    }

    if (stage === 'guardrail' && rest.startsWith('blocked')) {
      return {
        raw,
        stage,
        label: 'Blocked by policy guardrail',
        detail: rest.replace(/^blocked:?/, '').trim() || undefined,
        status: 'error',
      }
    }

    if (stage.includes('error') || rest === 'error' || rest === 'failed') {
      return {
        raw,
        stage,
        label: TRACE_STAGE_LABELS[stage] ?? stage,
        detail: rest || undefined,
        status: 'error',
      }
    }

    return {
      raw,
      stage,
      label: TRACE_STAGE_LABELS[stage] ?? raw,
      detail: rest || undefined,
      status: 'complete',
    }
  })
}
