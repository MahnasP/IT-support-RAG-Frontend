import { BotIcon, SparklesIcon } from 'lucide-react'

import { ChatComposer } from '@/components/chat/ChatComposer'
import { ChatMessageItem } from '@/components/chat/ChatMessageItem'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import {
  MessageScroller,
  MessageScrollerButton,
  MessageScrollerContent,
  MessageScrollerItem,
  MessageScrollerProvider,
  MessageScrollerViewport,
} from '@/components/ui/message-scroller'
import { STARTER_PROMPTS } from '@/config/starterPrompts'
import type { AgentStatusStep, ChatMessage } from '@/types/chat'

interface ChatWorkspaceProps {
  sessionId: string
  messages: ChatMessage[]
  isSending: boolean
  workingStatus: AgentStatusStep | null
  isCoolingDown: boolean
  cooldownSeconds: number
  onSendMessage: (query: string) => Promise<boolean>
  onInspectAudit: (auditId: number) => void
  onSubmitFeedback: (messageId: string, score: 1 | -1, comment?: string) => Promise<void>
}

export function ChatWorkspace({
  sessionId,
  messages,
  isSending,
  workingStatus,
  isCoolingDown,
  cooldownSeconds,
  onSendMessage,
  onInspectAudit,
  onSubmitFeedback,
}: ChatWorkspaceProps) {
  const latestAssistantIndex = (() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === 'assistant') {
        return i
      }
    }
    return -1
  })()

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {messages.length === 0 ? (
        <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 sm:px-6">
          <div className="m-auto w-full max-w-3xl py-4 sm:py-6">
            <Empty className="flex-none border p-4 sm:p-6">
              <EmptyHeader className="max-w-lg">
                <EmptyMedia variant="icon">
                  <BotIcon />
                </EmptyMedia>
                <EmptyTitle>Enterprise IT Support Assistant</EmptyTitle>
                <EmptyDescription>
                  Ask questions about MFA recovery, VPN troubleshooting, M365 sync,
                  Windows endpoint security, or service catalog workflows.
                </EmptyDescription>
              </EmptyHeader>
              <EmptyContent className="max-w-2xl">
                <div className="grid w-full gap-2 sm:grid-cols-2">
                  {STARTER_PROMPTS.map((starter) => (
                    <Button
                      key={starter.id}
                      type="button"
                      variant="outline"
                      disabled={isSending || isCoolingDown}
                      onClick={() => void onSendMessage(starter.prompt)}
                      className="h-auto flex-col items-start gap-1 p-3 text-left whitespace-normal"
                    >
                      <span className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
                        <SparklesIcon />
                        <span>{starter.category}</span>
                      </span>
                      <span className="text-sm font-medium">{starter.label}</span>
                      <span className="line-clamp-2 text-xs font-normal text-muted-foreground">
                        {starter.prompt}
                      </span>
                    </Button>
                  ))}
                </div>
              </EmptyContent>
            </Empty>
          </div>
        </div>
      ) : (
        <MessageScrollerProvider autoScroll>
          <MessageScroller className="flex-1">
            <MessageScrollerViewport className="px-4 py-6">
              <MessageScrollerContent className="mx-auto max-w-4xl">
                {messages.map((message, index) => {
                  const previousUserQuery =
                    message.role === 'assistant'
                      ? messages
                          .slice(0, index)
                          .reverse()
                          .find((m) => m.role === 'user')?.content
                      : undefined

                  return (
                    <MessageScrollerItem
                      key={message.id}
                      messageId={message.id}
                      scrollAnchor={message.role === 'user'}
                    >
                      <ChatMessageItem
                        message={message}
                        sessionId={sessionId}
                        previousUserQuery={previousUserQuery}
                        workingStatus={workingStatus}
                        isLatestAssistant={index === latestAssistantIndex}
                        canRetry={!isSending && !isCoolingDown}
                        onRetryQuery={(query) => {
                          void onSendMessage(query)
                        }}
                        onInspectAudit={onInspectAudit}
                        onSubmitFeedback={onSubmitFeedback}
                      />
                    </MessageScrollerItem>
                  )
                })}
              </MessageScrollerContent>
            </MessageScrollerViewport>
            <MessageScrollerButton />
          </MessageScroller>
        </MessageScrollerProvider>
      )}

      <div className="mx-auto w-full max-w-4xl">
        <ChatComposer
          isSending={isSending}
          isCoolingDown={isCoolingDown}
          cooldownSeconds={cooldownSeconds}
          onSubmitQuery={onSendMessage}
        />
      </div>
    </div>
  )
}
