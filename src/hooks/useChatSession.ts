import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { chatApi, type ChatTransport } from '@/api/chatApi'
import { env } from '@/config/env'
import { useAgentStatusAdapter } from '@/hooks/useAgentStatusAdapter'
import { useRateLimitCooldown } from '@/hooks/useRateLimitCooldown'
import { generateSessionId, isValidSessionId, validateChatQuery } from '@/lib/validation'
import { ApiError } from '@/types/api'
import type { AgentStatusStep, ChatMessage, ChatSession } from '@/types/chat'

const SESSIONS_STORAGE_KEY = 'it_rag_chat_sessions_v1'
const ACTIVE_SESSION_STORAGE_KEY = 'it_rag_active_session_id_v1'

function createMessageId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `msg-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`
}

function createEmptySession(): ChatSession {
  const now = new Date().toISOString()
  return {
    sessionId: generateSessionId(),
    title: 'New Chat',
    createdAt: now,
    updatedAt: now,
    messages: [],
  }
}

function deriveSessionTitle(query: string): string {
  const normalized = query.trim().replace(/\s+/g, ' ')
  return normalized.length > 52 ? `${normalized.slice(0, 49)}...` : normalized
}

function loadStoredSessions(): { sessions: ChatSession[]; activeSessionId: string } {
  try {
    const rawSessions = window.localStorage.getItem(SESSIONS_STORAGE_KEY)
    const rawActiveId = window.localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY)

    if (rawSessions) {
      const parsed = JSON.parse(rawSessions) as ChatSession[]
      if (Array.isArray(parsed) && parsed.length > 0) {
        const sanitized = parsed
          .filter((s) => s && typeof s.sessionId === 'string' && isValidSessionId(s.sessionId))
          .map((s) => ({
            ...s,
            messages: Array.isArray(s.messages)
              ? s.messages.map((m) =>
                  m.status === 'pending' || m.status === 'streaming'
                    ? {
                        ...m,
                        status: 'error' as const,
                        errorMessage:
                          m.errorMessage ?? 'Request was interrupted before completing.',
                      }
                    : m
                )
              : [],
          }))

        if (sanitized.length > 0) {
          const activeExists =
            rawActiveId && sanitized.some((session) => session.sessionId === rawActiveId)
          return {
            sessions: sanitized,
            activeSessionId: activeExists ? rawActiveId : sanitized[0].sessionId,
          }
        }
      }
    }
  } catch {
    // Fall back to fresh session on invalid localStorage data
  }

  const initial = createEmptySession()
  return {
    sessions: [initial],
    activeSessionId: initial.sessionId,
  }
}

export interface UseChatSessionOptions {
  transport?: ChatTransport
  enableStreaming?: boolean
}

export interface UseChatSessionResult {
  sessions: ChatSession[]
  activeSession: ChatSession
  messages: ChatMessage[]
  isSending: boolean
  workingStatus: AgentStatusStep | null
  cooldownSeconds: number
  isCoolingDown: boolean
  sendMessage: (query: string) => Promise<boolean>
  retryQuery: (query: string) => Promise<boolean>
  createNewChat: () => void
  selectSession: (sessionId: string) => void
  renameSession: (sessionId: string, title: string) => void
  deleteSession: (sessionId: string) => Promise<void>
  submitMessageFeedback: (
    messageId: string,
    score: 1 | -1,
    comment?: string
  ) => Promise<void>
}

export function useChatSession(options: UseChatSessionOptions = {}): UseChatSessionResult {
  const transport = options.transport ?? chatApi
  const streamingEnabled = options.enableStreaming ?? env.enableStreaming

  const initialRef = useRef<{ sessions: ChatSession[]; activeSessionId: string } | null>(
    null
  )
  if (!initialRef.current) {
    initialRef.current = loadStoredSessions()
  }

  const [sessions, setSessions] = useState<ChatSession[]>(initialRef.current.sessions)
  const [activeSessionId, setActiveSessionId] = useState<string>(
    initialRef.current.activeSessionId
  )
  const [isSending, setIsSending] = useState(false)
  const [liveStreamStatus, setLiveStreamStatus] = useState<AgentStatusStep | null>(null)

  const inFlightRef = useRef(false)
  const abortControllerRef = useRef<AbortController | null>(null)
  const cooldown = useRateLimitCooldown()
  const workingStatus = useAgentStatusAdapter(isSending, liveStreamStatus)

  useEffect(() => {
    try {
      window.localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(sessions))
      window.localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, activeSessionId)
    } catch {
      // Ignore storage quota issues
    }
  }, [sessions, activeSessionId])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  const activeSession = useMemo(() => {
    return (
      sessions.find((session) => session.sessionId === activeSessionId) ??
      sessions[0] ??
      createEmptySession()
    )
  }, [sessions, activeSessionId])

  const updateSessionById = useCallback(
    (targetSessionId: string, updater: (session: ChatSession) => ChatSession) => {
      setSessions((prev) =>
        prev.map((session) =>
          session.sessionId === targetSessionId ? updater(session) : session
        )
      )
    },
    []
  )

  const sendMessage = useCallback(
    async (rawQuery: string): Promise<boolean> => {
      if (inFlightRef.current || cooldown.isCoolingDown) {
        return false
      }

      const validation = validateChatQuery(rawQuery)
      if (!validation.valid) {
        return false
      }

      const trimmedQuery = rawQuery.trim()
      const targetSessionId = activeSession.sessionId
      const userMessageId = createMessageId()
      const assistantMessageId = createMessageId()
      const now = new Date().toISOString()

      const userMessage: ChatMessage = {
        id: userMessageId,
        role: 'user',
        content: trimmedQuery,
        createdAt: now,
        status: 'complete',
        sources: [],
        trace: [],
      }

      const placeholderAssistant: ChatMessage = {
        id: assistantMessageId,
        role: 'assistant',
        content: '',
        createdAt: now,
        status: streamingEnabled ? 'streaming' : 'pending',
        sources: [],
        trace: [],
      }

      inFlightRef.current = true
      setIsSending(true)
      setLiveStreamStatus(null)

      updateSessionById(targetSessionId, (session) => ({
        ...session,
        title:
          session.messages.length === 0 && session.title === 'New Chat'
            ? deriveSessionTitle(trimmedQuery)
            : session.title,
        updatedAt: now,
        messages: [...session.messages, userMessage, placeholderAssistant],
      }))

      const controller = new AbortController()
      abortControllerRef.current = controller

      try {
        if (streamingEnabled) {
          let accumulatedContent = ''
          let receivedDone = false
          let streamFailed = false

          await transport.streamMessage(
            { query: trimmedQuery, session_id: targetSessionId },
            {
              onStatus: (statusPayload) => {
                setLiveStreamStatus(statusPayload)
              },
              onToken: (tokenPayload) => {
                accumulatedContent += tokenPayload.content
                updateSessionById(targetSessionId, (session) => ({
                  ...session,
                  updatedAt: new Date().toISOString(),
                  messages: session.messages.map((msg) =>
                    msg.id === assistantMessageId
                      ? {
                          ...msg,
                          content: accumulatedContent,
                          status: 'streaming',
                        }
                      : msg
                  ),
                }))
              },
              onDone: (donePayload) => {
                receivedDone = true
                updateSessionById(targetSessionId, (session) => ({
                  ...session,
                  updatedAt: new Date().toISOString(),
                  messages: session.messages.map((msg) =>
                    msg.id === assistantMessageId
                      ? {
                          ...msg,
                          content: accumulatedContent,
                          status: 'complete',
                          answerSource: donePayload.answer_source ?? null,
                          confidence: donePayload.confidence ?? null,
                          sources: donePayload.sources ?? [],
                          trace: donePayload.trace ?? [],
                          auditId: donePayload.audit_id ?? null,
                        }
                      : msg
                  ),
                }))
              },
              onError: (errPayload) => {
                streamFailed = true
                updateSessionById(targetSessionId, (session) => ({
                  ...session,
                  updatedAt: new Date().toISOString(),
                  messages: session.messages.map((msg) =>
                    msg.id === assistantMessageId
                      ? {
                          ...msg,
                          content: accumulatedContent,
                          status: 'error',
                          errorMessage:
                            errPayload.detail || 'Streaming request failed.',
                          errorCode: errPayload.status_code
                            ? String(errPayload.status_code)
                            : undefined,
                        }
                      : msg
                  ),
                }))
              },
            },
            controller.signal
          )

          if (!receivedDone && !streamFailed) {
            updateSessionById(targetSessionId, (session) => ({
              ...session,
              updatedAt: new Date().toISOString(),
              messages: session.messages.map((msg) =>
                msg.id === assistantMessageId
                  ? {
                      ...msg,
                      content: accumulatedContent,
                      status: 'complete',
                    }
                  : msg
              ),
            }))
          }
        } else {
          const response = await transport.sendMessage(
            { query: trimmedQuery, session_id: targetSessionId },
            controller.signal
          )

          updateSessionById(targetSessionId, (session) => ({
            ...session,
            updatedAt: new Date().toISOString(),
            messages: session.messages.map((msg) =>
              msg.id === assistantMessageId
                ? {
                    ...msg,
                    content: response.answer,
                    status: 'complete',
                    answerSource: response.answer_source ?? null,
                    confidence: response.confidence ?? null,
                    sources: response.sources ?? [],
                    trace: response.trace ?? [],
                    auditId: response.audit_id ?? null,
                  }
                : msg
            ),
          }))
        }

        return true
      } catch (error) {
        if (error instanceof ApiError && error.code === 'ABORTED') {
          updateSessionById(targetSessionId, (session) => ({
            ...session,
            messages: session.messages.filter((msg) => msg.id !== assistantMessageId),
          }))
          return false
        }

        if (error instanceof ApiError && error.status === 429) {
          cooldown.triggerCooldown(error.retryAfterSeconds ?? 60)
        }

        const friendlyError =
          error instanceof ApiError
            ? error.status === 429
              ? `Rate limit reached. Please wait ${error.retryAfterSeconds ?? 60}s before sending another question.`
              : error.status === 502
                ? `Upstream assistant failure (502): ${error.message}`
                : error.status === 422
                  ? `Validation error (422): ${error.message}`
                  : error.message
            : 'An unexpected error occurred while contacting the assistant.'

        updateSessionById(targetSessionId, (session) => ({
          ...session,
          updatedAt: new Date().toISOString(),
          messages: session.messages.map((msg) =>
            msg.id === assistantMessageId
              ? {
                  ...msg,
                  status: 'error',
                  errorMessage: friendlyError,
                  errorCode:
                    error instanceof ApiError ? String(error.status || error.code) : undefined,
                }
              : msg
          ),
        }))

        return false
      } finally {
        inFlightRef.current = false
        abortControllerRef.current = null
        setIsSending(false)
        setLiveStreamStatus(null)
      }
    },
    [activeSession.sessionId, cooldown, streamingEnabled, transport, updateSessionById]
  )

  const retryQuery = useCallback(
    (query: string) => {
      return sendMessage(query)
    },
    [sendMessage]
  )

  const createNewChat = useCallback(() => {
    if (inFlightRef.current) {
      abortControllerRef.current?.abort()
    }

    // If active session is already completely empty, keep it instead of creating empty clutter
    if (activeSession.messages.length === 0) {
      return
    }

    const fresh = createEmptySession()
    setSessions((prev) => [fresh, ...prev])
    setActiveSessionId(fresh.sessionId)
  }, [activeSession.messages.length])

  const selectSession = useCallback((sessionId: string) => {
    if (inFlightRef.current) {
      abortControllerRef.current?.abort()
    }
    setActiveSessionId(sessionId)
  }, [])

  const renameSession = useCallback(
    (sessionId: string, title: string) => {
      const cleaned = title.trim()
      if (!cleaned) {
        return
      }
      updateSessionById(sessionId, (session) => ({
        ...session,
        title: cleaned,
        updatedAt: new Date().toISOString(),
      }))
    },
    [updateSessionById]
  )

  const deleteSession = useCallback(
    async (sessionId: string) => {
      if (inFlightRef.current && activeSessionId === sessionId) {
        abortControllerRef.current?.abort()
      }

      // Extension hook for v1.1 backend session clearing (DELETE /api/v1/chat/{session_id})
      if (streamingEnabled) {
        try {
          await transport.clearSession(sessionId)
        } catch {
          // Local deletion still proceeds cleanly in v1.0 / offline mode
        }
      }

      setSessions((prev) => {
        const remaining = prev.filter((session) => session.sessionId !== sessionId)
        if (remaining.length === 0) {
          const fresh = createEmptySession()
          setActiveSessionId(fresh.sessionId)
          return [fresh]
        }
        if (activeSessionId === sessionId) {
          setActiveSessionId(remaining[0].sessionId)
        }
        return remaining
      })
    },
    [activeSessionId, streamingEnabled, transport]
  )

  const submitMessageFeedback = useCallback(
    async (messageId: string, score: 1 | -1, comment?: string) => {
      const targetMsg = activeSession.messages.find((m) => m.id === messageId)
      if (!targetMsg || !targetMsg.auditId) {
        return
      }

      await transport.submitFeedback({
        audit_id: targetMsg.auditId,
        session_id: activeSession.sessionId,
        score,
        comment: comment?.trim() || null,
      })

      updateSessionById(activeSession.sessionId, (session) => ({
        ...session,
        messages: session.messages.map((m) =>
          m.id === messageId
            ? {
                ...m,
                feedback: {
                  score,
                  comment: comment?.trim() || undefined,
                  submittedAt: new Date().toISOString(),
                },
              }
            : m
        ),
      }))
    },
    [activeSession.messages, activeSession.sessionId, transport, updateSessionById]
  )

  return {
    sessions,
    activeSession,
    messages: activeSession.messages,
    isSending,
    workingStatus,
    cooldownSeconds: cooldown.remainingSeconds,
    isCoolingDown: cooldown.isCoolingDown,
    sendMessage,
    retryQuery,
    createNewChat,
    selectSession,
    renameSession,
    deleteSession,
    submitMessageFeedback,
  }
}
