import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { ChatWorkspace } from '@/components/chat/ChatWorkspace'

describe('ChatWorkspace empty state layout', () => {
  it('centers empty state safely with m-auto inside a scrollable flex-col container', () => {
    render(
      <ChatWorkspace
        sessionId="it-test-session"
        messages={[]}
        isSending={false}
        workingStatus={null}
        isCoolingDown={false}
        cooldownSeconds={0}
        onSendMessage={vi.fn().mockResolvedValue(true)}
        onInspectAudit={vi.fn()}
        onSubmitFeedback={vi.fn().mockResolvedValue(undefined)}
      />
    )

    const heading = screen.getByText(/Enterprise IT Support Assistant/i)
    expect(heading).toBeInTheDocument()
    expect(
      screen.getByText(/Ask questions about MFA recovery, VPN troubleshooting/i)
    ).toBeInTheDocument()

    const emptyCard = heading.closest('[data-slot="empty"]')
    expect(emptyCard).not.toBeNull()
    const scrollContainer = emptyCard?.parentElement?.parentElement
    expect(scrollContainer).not.toBeNull()
    expect(scrollContainer).toHaveClass('overflow-y-auto', 'flex-col', 'min-h-0')
    expect(scrollContainer).not.toHaveClass('items-center')
    expect(emptyCard?.parentElement).toHaveClass('m-auto')
  })
})
