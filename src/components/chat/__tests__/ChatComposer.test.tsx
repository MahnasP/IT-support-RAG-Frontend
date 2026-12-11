import { act, render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { ChatTransport } from '@/api/chatApi'
import { ChatComposer } from '@/components/chat/ChatComposer'
import { useChatSession } from '@/hooks/useChatSession'
import { ApiError } from '@/types/api'

function CooldownHarness({ transport }: { transport: ChatTransport }) {
  const chat = useChatSession({ transport, enableStreaming: false })

  return (
    <div>
      <div data-testid="message-count">{chat.messages.length}</div>
      {chat.messages.map((m) => (
        <div key={m.id}>{m.errorMessage ?? m.content}</div>
      ))}
      <ChatComposer
        isSending={chat.isSending}
        isCoolingDown={chat.isCoolingDown}
        cooldownSeconds={chat.cooldownSeconds}
        onSubmitQuery={chat.sendMessage}
      />
    </div>
  )
}

describe('ChatComposer & 429 cooldown handling', () => {
  afterEach(() => {
    window.localStorage.clear()
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('enforces client-side query validation and character counter', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(true)

    render(
      <ChatComposer
        isSending={false}
        isCoolingDown={false}
        cooldownSeconds={0}
        onSubmitQuery={onSubmit}
      />
    )

    const textarea = screen.getByLabelText(/ask an it support question/i)
    const sendButton = screen.getByRole('button', { name: /send message/i })

    expect(
      screen.getByText(/Stateless chat — no conversation memory/i)
    ).toBeInTheDocument()
    expect(sendButton).toBeDisabled()
    expect(screen.getByText(/0 \/ 4,000/i)).toBeInTheDocument()

    // Symbol-only input rejected
    await user.type(textarea, '???---')
    expect(sendButton).toBeDisabled()
    expect(
      screen.getByText(/must include at least one letter or number/i)
    ).toBeInTheDocument()

    // 30 consecutive identical chars rejected
    await user.clear(textarea)
    await user.type(textarea, 'a'.repeat(30))
    expect(sendButton).toBeDisabled()
    expect(
      screen.getByText(/30 or more identical consecutive characters/i)
    ).toBeInTheDocument()

    // Valid input enables submit and clears on resolve
    await user.clear(textarea)
    await user.type(textarea, 'How do I reset MFA?')
    expect(sendButton).toBeEnabled()
    expect(screen.getByText(/19 \/ 4,000/i)).toBeInTheDocument()

    await user.click(sendButton)
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith('How do I reset MFA?')
    })
  })

  it('starts a live cooldown countdown on 429 and re-enables at 0s', async () => {
    vi.useFakeTimers()

    const sendMock = vi.fn().mockRejectedValue(
      new ApiError({
        status: 429,
        code: 'RATE_LIMITED',
        message: 'Rate limit exceeded',
        retryAfterSeconds: 3,
      })
    )

    const transport: ChatTransport = {
      sendMessage: sendMock,
      streamMessage: vi.fn(),
      clearSession: vi.fn(),
      submitFeedback: vi.fn(),
    }

    render(<CooldownHarness transport={transport} />)

    const textarea = screen.getByLabelText(/ask an it support question/i)
    const sendButton = screen.getByRole('button', { name: /send message/i })

    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        HTMLTextAreaElement.prototype,
        'value'
      )?.set
      setter?.call(textarea, 'My VPN fails to connect')
      textarea.dispatchEvent(new Event('input', { bubbles: true }))
    })

    // Trigger submit via form submit
    await act(async () => {
      sendButton.click()
      await Promise.resolve()
    })

    expect(sendMock).toHaveBeenCalledTimes(1)
    expect(
      screen.getByText(/Rate limit reached — ready in 3s/i)
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Rate limit reached — ready in 3s/i })
    ).toBeDisabled()

    await act(async () => {
      vi.advanceTimersByTime(1100)
    })
    expect(
      screen.getByText(/Rate limit reached — ready in 2s/i)
    ).toBeInTheDocument()

    await act(async () => {
      vi.advanceTimersByTime(2200)
    })

    expect(
      screen.queryByText(/Rate limit reached — ready in/i)
    ).not.toBeInTheDocument()
  })

  it('allows closing the stateless chat warning and shows it again on remount', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(true)

    const { unmount } = render(
      <ChatComposer
        isSending={false}
        isCoolingDown={false}
        cooldownSeconds={0}
        onSubmitQuery={onSubmit}
      />
    )

    expect(
      screen.getByText(/Stateless chat — no conversation memory/i)
    ).toBeInTheDocument()

    const closeButton = screen.getByRole('button', {
      name: /close stateless chat warning/i,
    })
    await user.click(closeButton)

    expect(
      screen.queryByText(/Stateless chat — no conversation memory/i)
    ).not.toBeInTheDocument()
    expect(onSubmit).not.toHaveBeenCalled()

    unmount()

    render(
      <ChatComposer
        isSending={false}
        isCoolingDown={false}
        cooldownSeconds={0}
        onSubmitQuery={onSubmit}
      />
    )

    expect(
      screen.getByText(/Stateless chat — no conversation memory/i)
    ).toBeInTheDocument()
  })
})
