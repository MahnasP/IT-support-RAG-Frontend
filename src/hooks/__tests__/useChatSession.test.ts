import { act, renderHook } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatTransport } from '@/api/chatApi'
import { useChatSession } from '@/hooks/useChatSession'
import { ApiError } from '@/types/api'

describe('useChatSession hook (v1.0 & v1.1 streaming)', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.restoreAllMocks()
  })

  it('persists session messages in localStorage and supports New Chat', async () => {
    const transport: ChatTransport = {
      sendMessage: vi.fn().mockResolvedValue({
        answer: 'Follow MFA recovery steps.',
        answer_source: 'kb',
        confidence: 'high',
        sources: [],
        trace: ['router:kb', 'generate_kb'],
        audit_id: 12,
        session_id: 'it-1',
      }),
      streamMessage: vi.fn(),
      clearSession: vi.fn(),
      submitFeedback: vi.fn(),
    }

    const { result } = renderHook(() =>
      useChatSession({ transport, enableStreaming: false })
    )

    const initialSessionId = result.current.activeSession.sessionId
    expect(result.current.messages).toHaveLength(0)

    await act(async () => {
      await result.current.sendMessage('How do I reset MFA?')
    })

    expect(result.current.messages).toHaveLength(2)
    expect(result.current.messages[1].content).toBe('Follow MFA recovery steps.')
    expect(result.current.messages[1].auditId).toBe(12)
    expect(window.localStorage.getItem('it_rag_chat_sessions_v1')).toContain(
      'Follow MFA recovery steps.'
    )

    act(() => {
      result.current.createNewChat()
    })

    expect(result.current.activeSession.sessionId).not.toBe(initialSessionId)
    expect(result.current.messages).toHaveLength(0)
    expect(result.current.sessions).toHaveLength(2)
  })

  it('surfaces 502 upstream errors cleanly without losing thread history', async () => {
    const transport: ChatTransport = {
      sendMessage: vi.fn().mockRejectedValue(
        new ApiError({
          status: 502,
          code: 'BAD_GATEWAY',
          message: 'Pinecone index unreachable',
        })
      ),
      streamMessage: vi.fn(),
      clearSession: vi.fn(),
      submitFeedback: vi.fn(),
    }

    const { result } = renderHook(() =>
      useChatSession({ transport, enableStreaming: false })
    )

    await act(async () => {
      await result.current.sendMessage('VPN error 403')
    })

    expect(result.current.messages).toHaveLength(2)
    expect(result.current.messages[1].status).toBe('error')
    expect(result.current.messages[1].errorMessage).toContain('502')
    expect(result.current.messages[1].errorMessage).toContain(
      'Pinecone index unreachable'
    )
  })

  it('supports v1.1 SSE streaming status, tokens, and done metadata', async () => {
    const transport: ChatTransport = {
      sendMessage: vi.fn(),
      streamMessage: vi.fn(async (_req, callbacks) => {
        callbacks.onStatus?.({ node: 'retrieve_kb', label: 'Searching KB...' })
        callbacks.onToken?.({ content: 'Step 1: ' })
        callbacks.onToken?.({ content: 'Check VPN profile.' })
        callbacks.onDone?.({
          answer_source: 'kb',
          confidence: 'high',
          sources: [{ type: 'kb', title: 'VPN Guide', source: 'vpn.pdf' }],
          trace: ['router:kb', 'retrieve_kb:2', 'generate_kb'],
          audit_id: 55,
          session_id: 's1',
        })
      }),
      clearSession: vi.fn(),
      submitFeedback: vi.fn(),
    }

    const { result } = renderHook(() =>
      useChatSession({ transport, enableStreaming: true })
    )

    await act(async () => {
      await result.current.sendMessage('Check my VPN profile')
    })

    expect(transport.streamMessage).toHaveBeenCalledTimes(1)
    expect(result.current.messages).toHaveLength(2)
    expect(result.current.messages[1].status).toBe('complete')
    expect(result.current.messages[1].content).toBe('Step 1: Check VPN profile.')
    expect(result.current.messages[1].auditId).toBe(55)
    expect(result.current.messages[1].sources).toHaveLength(1)
  })
})
