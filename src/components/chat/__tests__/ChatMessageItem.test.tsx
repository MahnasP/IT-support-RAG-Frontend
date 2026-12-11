import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'

import { ChatMessageItem } from '@/components/chat/ChatMessageItem'
import type { ChatMessage } from '@/types/chat'

function buildAssistantMessage(overrides: Partial<ChatMessage>): ChatMessage {
  return {
    id: 'msg-1',
    role: 'assistant',
    content: 'Default answer',
    createdAt: '2026-12-10T10:00:00.000Z',
    status: 'complete',
    sources: [],
    trace: [],
    ...overrides,
  }
}

describe('ChatMessageItem rendering', () => {
  it('renders blocked guardrail refusal without citations', () => {
    const msg = buildAssistantMessage({
      content: 'I cannot help bypass endpoint security controls.',
      answerSource: 'blocked',
      confidence: null,
      sources: [
        {
          type: 'kb',
          title: 'Should Not Render',
          source: 'policy.pdf',
        },
      ],
      trace: ['guardrail:blocked:policy_violation'],
    })

    render(
      <ChatMessageItem
        message={msg}
        sessionId="it-test-session"
        workingStatus={null}
        isLatestAssistant
        canRetry
        onRetryQuery={vi.fn()}
        onInspectAudit={vi.fn()}
        onSubmitFeedback={vi.fn()}
      />
    )

    expect(screen.getAllByText(/Policy \/ Guardrail Refusal/i).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Citations & Sources/i)).not.toBeInTheDocument()
  })

  it('displays PII redaction notice when trace contains guardrail:redacted:*', () => {
    const msg = buildAssistantMessage({
      content: 'Use the official identity portal for recovery.',
      answerSource: 'kb',
      confidence: 'high',
      trace: ['guardrail:redacted:password', 'router:kb', 'generate_kb'],
    })

    render(
      <ChatMessageItem
        message={msg}
        sessionId="it-test-session"
        workingStatus={null}
        isLatestAssistant
        canRetry
        onRetryQuery={vi.fn()}
        onInspectAudit={vi.fn()}
        onSubmitFeedback={vi.fn()}
      />
    )

    expect(screen.getByText(/Sensitive data masked/i)).toBeInTheDocument()
    expect(
      screen.getByText(/automatically masked before processing \(password\)/i)
    ).toBeInTheDocument()
  })

  it('renders KB citations, execution trace, and audit link', async () => {
    const user = userEvent.setup()
    const onInspectAudit = vi.fn()

    const msg = buildAssistantMessage({
      content: 'Enroll your new phone before retiring the old authenticator.',
      answerSource: 'kb',
      confidence: 'high',
      auditId: 42,
      sources: [
        {
          type: 'kb',
          title: 'MFA & Account Recovery Guide',
          source: 'mfa-guide.pdf',
          page_label: '1-2',
          section_path: '4. Enroll or replace MFA',
          score: 0.91,
        },
      ],
      trace: ['router:kb', 'retrieve_kb:4', 'grade_kb:good', 'generate_kb'],
    })

    render(
      <ChatMessageItem
        message={msg}
        sessionId="it-test-session"
        workingStatus={null}
        isLatestAssistant
        canRetry
        onRetryQuery={vi.fn()}
        onInspectAudit={onInspectAudit}
        onSubmitFeedback={vi.fn()}
      />
    )

    expect(screen.getByText('Internal Knowledge Base')).toBeInTheDocument()
    expect(screen.getByText('High confidence')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Citations & Sources \(1\)/i }))
    expect(screen.getByText('MFA & Account Recovery Guide')).toBeInTheDocument()
    expect(screen.getByText(/p\. 1-2/)).toBeInTheDocument()
    expect(screen.getByText(/4\. Enroll or replace MFA/)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: /Audit #42/i }))
    expect(onInspectAudit).toHaveBeenCalledWith(42)
  })

  it('renders web warning and safe external links, and fallback Service Desk callout', () => {
    const webMsg = buildAssistantMessage({
      content: 'Check vendor status page.',
      answerSource: 'web',
      confidence: 'medium',
      sources: [
        {
          type: 'web',
          title: 'Vendor Status Docs',
          source: 'https://status.example.com/m365',
          score: 0.78,
        },
      ],
    })

    const { rerender } = render(
      <ChatMessageItem
        message={webMsg}
        sessionId="it-test-session"
        workingStatus={null}
        isLatestAssistant
        canRetry
        onRetryQuery={vi.fn()}
        onInspectAudit={vi.fn()}
        onSubmitFeedback={vi.fn()}
      />
    )

    expect(screen.getByText('External web guidance')).toBeInTheDocument()

    const fallbackMsg = buildAssistantMessage({
      content: 'Unable to confirm root cause from available sources.',
      answerSource: 'fallback',
      confidence: 'low',
    })

    rerender(
      <ChatMessageItem
        message={fallbackMsg}
        sessionId="it-test-session"
        previousUserQuery="My laptop fails BitLocker boot"
        workingStatus={null}
        isLatestAssistant
        canRetry
        onRetryQuery={vi.fn()}
        onInspectAudit={vi.fn()}
        onSubmitFeedback={vi.fn()}
      />
    )

    expect(
      screen.getByText('Service Desk escalation recommended')
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Copy Ticket Summary/i })
    ).toBeInTheDocument()
  })
})
