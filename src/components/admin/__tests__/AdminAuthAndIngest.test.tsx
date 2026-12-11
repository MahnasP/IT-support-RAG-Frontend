import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import * as auditApi from '@/api/auditApi'
import * as ingestApi from '@/api/ingestApi'
import { AdminUnlockDialog } from '@/components/admin/AdminUnlockDialog'
import { AuditLogView } from '@/components/admin/AuditLogView'
import { IngestView } from '@/components/admin/IngestView'
import { useAdminAuth } from '@/hooks/useAdminAuth'
import { MAX_INGEST_FILE_BYTES } from '@/lib/validation'
import { ApiError } from '@/types/api'

describe('Admin key auth & document ingestion validation', () => {
  afterEach(() => {
    window.sessionStorage.clear()
    vi.restoreAllMocks()
  })

  it('stores admin key in sessionStorage, clears on lock, and prompts on 401', () => {
    const { result } = renderHook(() => useAdminAuth())

    expect(result.current.isUnlocked).toBe(false)

    act(() => {
      result.current.unlock('secret-admin-key')
    })

    expect(result.current.isUnlocked).toBe(true)
    expect(window.sessionStorage.getItem('it_rag_admin_api_key')).toBe(
      'secret-admin-key'
    )

    act(() => {
      result.current.handleUnauthorized('Invalid X-API-Key')
    })

    expect(result.current.isUnlocked).toBe(false)
    expect(result.current.isPromptOpen).toBe(true)
    expect(result.current.promptReason).toBe('Invalid X-API-Key')
    expect(window.sessionStorage.getItem('it_rag_admin_api_key')).toBeNull()

    act(() => {
      result.current.unlock('fresh-key')
      result.current.lock()
    })

    expect(result.current.isUnlocked).toBe(false)
    expect(window.sessionStorage.getItem('it_rag_admin_api_key')).toBeNull()
  })

  it('submits unlock dialog with non-empty key and validates blank submission', async () => {
    const user = userEvent.setup()
    const onUnlock = vi.fn()

    render(
      <AdminUnlockDialog
        open
        reason="Unauthorized (401)"
        onClose={vi.fn()}
        onUnlock={onUnlock}
      />
    )

    expect(screen.getByText('Unauthorized (401)')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /^Unlock$/i }))
    expect(
      screen.getByText(/Enter your admin X-API-Key/i)
    ).toBeInTheDocument()
    expect(onUnlock).not.toHaveBeenCalled()

    await user.type(screen.getByLabelText(/Admin API Key/i), '  my-key-123  ')
    await user.click(screen.getByRole('button', { name: /^Unlock$/i }))
    expect(onUnlock).toHaveBeenCalledWith('my-key-123')
  })

  it('validates file extension, empty file, and 20 MB limit before upload', async () => {
    const ingestSpy = vi.spyOn(ingestApi, 'ingestDocument')

    const { container } = render(
      <IngestView
        apiKey="admin-secret"
        isUnlocked
        onRequestUnlock={vi.fn()}
        onUnauthorized={vi.fn()}
      />
    )

    const fileInput = container.querySelector('#ingest-file-input') as HTMLInputElement

    // Unsupported extension
    const exeFile = new File(['abc'], 'malware.exe', { type: 'application/octet-stream' })
    fireEvent.change(fileInput, { target: { files: [exeFile] } })
    expect(screen.getByText(/Unsupported file type/i)).toBeInTheDocument()

    // 0-byte file
    const emptyFile = new File([], 'empty.md', { type: 'text/markdown' })
    fireEvent.change(fileInput, { target: { files: [emptyFile] } })
    expect(screen.getByText(/File is empty \(0 bytes\)/i)).toBeInTheDocument()

    // Oversized (> 20 MB)
    const bigFile = new File(['x'], 'huge.pdf', { type: 'application/pdf' })
    Object.defineProperty(bigFile, 'size', { value: MAX_INGEST_FILE_BYTES + 1 })
    fireEvent.change(fileInput, { target: { files: [bigFile] } })
    expect(screen.getByText(/exceeds the 20 MB/i)).toBeInTheDocument()

    expect(ingestSpy).not.toHaveBeenCalled()
  })

  it('uploads valid document and triggers onUnauthorized on 401', async () => {
    const user = userEvent.setup()
    const onUnauthorized = vi.fn()

    const ingestSpy = vi
      .spyOn(ingestApi, 'ingestDocument')
      .mockResolvedValueOnce({
        filename: 'vpn-guide.md',
        document_type: 'technical',
        chunks_indexed: 14,
        status: 'indexed',
      })
      .mockRejectedValueOnce(
        new ApiError({
          status: 401,
          code: 'UNAUTHORIZED',
          message: 'Invalid API key',
        })
      )

    const { container } = render(
      <IngestView
        apiKey="admin-secret"
        isUnlocked
        onRequestUnlock={vi.fn()}
        onUnauthorized={onUnauthorized}
      />
    )

    const fileInput = container.querySelector('#ingest-file-input') as HTMLInputElement
    const validMd = new File(['# VPN Troubleshooting'], 'vpn-guide.md', {
      type: 'text/markdown',
    })

    fireEvent.change(fileInput, { target: { files: [validMd] } })
    expect(screen.getByText('vpn-guide.md')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Ingest Document/i }))

    await waitFor(() => {
      expect(screen.getByText('Ingestion Complete')).toBeInTheDocument()
    })
    expect(screen.getAllByText('14').length).toBeGreaterThanOrEqual(2)
    expect(ingestSpy).toHaveBeenCalledTimes(1)

    // Second upload gets 401 -> triggers onUnauthorized
    fireEvent.change(fileInput, { target: { files: [validMd] } })
    await user.click(screen.getByRole('button', { name: /Ingest Document/i }))

    await waitFor(() => {
      expect(onUnauthorized).toHaveBeenCalledWith('Invalid API key')
    })
  })

  it('supports v1.1 ingestion deduplication statuses and audit log inspection', async () => {
    const user = userEvent.setup()

    vi.spyOn(ingestApi, 'ingestDocument').mockResolvedValueOnce({
      filename: 'policy.md',
      document_type: 'policy',
      chunks_indexed: 0,
      status: 'skipped_unchanged',
    })

    const { container, unmount } = render(
      <IngestView
        apiKey="admin-secret"
        isUnlocked
        onRequestUnlock={vi.fn()}
        onUnauthorized={vi.fn()}
      />
    )

    const fileInput = container.querySelector('#ingest-file-input') as HTMLInputElement
    fireEvent.change(fileInput, {
      target: { files: [new File(['# Policy'], 'policy.md', { type: 'text/markdown' })] },
    })
    await user.click(screen.getByRole('button', { name: /Ingest Document/i }))

    await waitFor(() => {
      expect(screen.getAllByText('Skipped (Unchanged)').length).toBeGreaterThanOrEqual(1)
    })

    unmount()

    vi.spyOn(auditApi, 'listAuditLogs').mockResolvedValueOnce({
      items: [
        {
          id: 77,
          created_at: '2026-12-10T10:00:00.000Z',
          session_id: 'it-session-1',
          question: 'How to reset VPN?',
          route: 'kb',
          retries: 0,
          kb_doc_count: 3,
          web_result_count: 0,
          answer_source: 'kb',
          confidence: 'high',
          answer: 'Restart client',
          citations: [],
          trace: ['router:kb'],
          latency_ms: 412,
          status: 'success',
        },
      ],
      limit: 50,
      offset: 0,
    })

    vi.spyOn(auditApi, 'getAuditRecord').mockResolvedValueOnce({
      id: 77,
      created_at: '2026-12-10T10:00:00.000Z',
      session_id: 'it-session-1',
      question: 'How to reset VPN?',
      rewritten_query: 'corporate VPN reset troubleshooting',
      route: 'kb',
      kb_grade: 'good',
      web_grade: null,
      retries: 0,
      kb_doc_count: 3,
      web_result_count: 0,
      answer_source: 'kb',
      confidence: 'high',
      answer: 'Use the corporate VPN client.',
      citations: [{ source: 'vpn.pdf', page_label: '2' }],
      trace: ['router:kb', 'retrieve_kb:3'],
      latency_ms: 412,
      status: 'error',
      error_message: 'Synthetic warning test',
    })

    const onSelectAuditId = vi.fn()
    const { rerender } = render(
      <AuditLogView
        apiKey="admin-secret"
        isUnlocked
        activeChatSessionId="it-session-1"
        selectedAuditId={null}
        onSelectAuditId={onSelectAuditId}
        onRequestUnlock={vi.fn()}
        onUnauthorized={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('How to reset VPN?')).toBeInTheDocument()
    })

    await user.click(screen.getByText('How to reset VPN?'))
    expect(onSelectAuditId).toHaveBeenCalledWith(77)

    rerender(
      <AuditLogView
        apiKey="admin-secret"
        isUnlocked
        activeChatSessionId="it-session-1"
        selectedAuditId={77}
        onSelectAuditId={onSelectAuditId}
        onRequestUnlock={vi.fn()}
        onUnauthorized={vi.fn()}
      />
    )

    await waitFor(() => {
      expect(screen.getByText('Audit Record #77')).toBeInTheDocument()
    })
    expect(screen.getByText('Synthetic warning test')).toBeInTheDocument()
    expect(
      screen.getByText('corporate VPN reset troubleshooting')
    ).toBeInTheDocument()
  })
})
