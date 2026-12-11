import type { AnswerSource, ConfidenceLevel, IngestStatus, SourceDocument } from './api'

export type ChatRole = 'user' | 'assistant'

export type MessageDeliveryStatus = 'pending' | 'streaming' | 'complete' | 'error'

export interface MessageFeedbackState {
  score: 1 | -1
  comment?: string
  submittedAt: string
}

export interface ChatMessage {
  id: string
  role: ChatRole
  content: string
  createdAt: string
  status: MessageDeliveryStatus
  answerSource?: AnswerSource | null
  confidence?: ConfidenceLevel | null
  sources: SourceDocument[]
  trace: string[]
  auditId?: number | null
  errorMessage?: string
  errorCode?: string
  feedback?: MessageFeedbackState
}

export interface ChatSession {
  sessionId: string
  title: string
  createdAt: string
  updatedAt: string
  messages: ChatMessage[]
}

export interface AgentStatusStep {
  node: string
  label: string
}

export interface ParsedTraceStep {
  raw: string
  stage: string
  label: string
  detail?: string
  status: 'complete' | 'warning' | 'error'
}

export interface SessionUploadRecord {
  id: string
  filename: string
  documentType: string
  chunksIndexed: number
  status: IngestStatus
  uploadedAt: string
}
