import { describe, expect, it } from 'vitest'

import {
  generateSessionId,
  getRedactedCategories,
  hasPiiRedaction,
  isValidSessionId,
  MAX_INGEST_FILE_BYTES,
  MAX_QUERY_LENGTH,
  parseTraceSteps,
  validateChatQuery,
  validateIngestFile,
} from '@/lib/validation'

describe('validation helpers', () => {
  describe('session_id validation', () => {
    it('generates valid session IDs matching backend regex', () => {
      for (let i = 0; i < 10; i += 1) {
        const id = generateSessionId()
        expect(isValidSessionId(id)).toBe(true)
        expect(id.length).toBeLessThanOrEqual(128)
      }
    })

    it('rejects empty or invalid session IDs', () => {
      expect(isValidSessionId('')).toBe(false)
      expect(isValidSessionId('invalid session')).toBe(false)
      expect(isValidSessionId('abc/123')).toBe(false)
      expect(isValidSessionId('a'.repeat(129))).toBe(false)
      expect(isValidSessionId('valid_user:session-1.0')).toBe(true)
    })
  })

  describe('validateChatQuery', () => {
    it('rejects empty, whitespace-only, and symbol-only inputs', () => {
      expect(validateChatQuery('').valid).toBe(false)
      expect(validateChatQuery('   \n\t  ').valid).toBe(false)
      expect(validateChatQuery('??? --- !!!').valid).toBe(false)
    })

    it('enforces max length of 4000 characters', () => {
      const validMax = 'ab12 '.repeat(MAX_QUERY_LENGTH / 5)
      expect(validMax.length).toBe(MAX_QUERY_LENGTH)
      expect(validateChatQuery(validMax).valid).toBe(true)

      const tooLong = `${validMax}x`
      expect(validateChatQuery(tooLong).valid).toBe(false)
    })

    it('enforces fewer than 30 consecutive identical characters', () => {
      expect(validateChatQuery('a'.repeat(29)).valid).toBe(true)
      const thirty = 'a'.repeat(30)
      const result = validateChatQuery(`Help ${thirty}`)
      expect(result.valid).toBe(false)
      expect(result.error).toContain('30')
    })

    it('accepts normal IT support questions', () => {
      const res = validateChatQuery('How do I enroll a new MFA authenticator?')
      expect(res.valid).toBe(true)
      expect(res.error).toBeNull()
    })
  })

  describe('validateIngestFile', () => {
    it('accepts supported extensions within 20 MB', () => {
      for (const ext of ['.pdf', '.docx', '.md', '.markdown', '.txt', '.PDF']) {
        const result = validateIngestFile({ name: `guide${ext}`, size: 1024 })
        expect(result.valid).toBe(true)
      }
    })

    it('rejects unsupported extensions', () => {
      const result = validateIngestFile({ name: 'script.exe', size: 1024 })
      expect(result.valid).toBe(false)
      expect(result.error).toContain('Unsupported file type')
    })

    it('rejects 0-byte empty files', () => {
      const result = validateIngestFile({ name: 'empty.md', size: 0 })
      expect(result.valid).toBe(false)
      expect(result.error).toContain('empty')
    })

    it('rejects files larger than 20 MB', () => {
      const atLimit = validateIngestFile({
        name: 'exact.pdf',
        size: MAX_INGEST_FILE_BYTES,
      })
      expect(atLimit.valid).toBe(true)

      const overLimit = validateIngestFile({
        name: 'oversized.pdf',
        size: MAX_INGEST_FILE_BYTES + 1,
      })
      expect(overLimit.valid).toBe(false)
      expect(overLimit.error).toContain('20 MB')
    })
  })

  describe('trace and PII redaction parsing', () => {
    it('detects guardrail:redacted:* entries and parses categories', () => {
      const trace = [
        'guardrail:redacted:email',
        'guardrail:redacted:api_token',
        'router:kb',
        'retrieve_kb:4',
        'grade_kb:good',
        'generate_kb',
      ]

      expect(hasPiiRedaction(trace)).toBe(true)
      expect(getRedactedCategories(trace)).toEqual(['email', 'api_token'])

      const parsed = parseTraceSteps(trace)
      expect(parsed).toHaveLength(6)
      expect(parsed[0].status).toBe('warning')
      expect(parsed[2].label).toBe('Routed query')
    })

    it('returns false when no PII redaction occurred', () => {
      expect(hasPiiRedaction(['router:kb', 'generate_kb'])).toBe(false)
    })
  })
})
