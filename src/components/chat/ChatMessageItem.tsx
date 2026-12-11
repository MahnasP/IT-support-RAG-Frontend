import { code } from '@streamdown/code'
import { AlertCircleIcon, BotIcon, RotateCcwIcon, SparklesIcon, UserIcon } from 'lucide-react'
import { Streamdown } from 'streamdown'

import {
  AnswerGuidanceCallout,
  AnswerSourceBadges,
  PiiRedactionNotice,
} from '@/components/chat/AnswerMeta'
import { ExecutionTrace } from '@/components/chat/ExecutionTrace'
import { MessageFeedback } from '@/components/chat/MessageFeedback'
import { MessageSources } from '@/components/chat/MessageSources'
import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Avatar, AvatarFallback } from '@/components/ui/avatar'
import { Bubble, BubbleContent } from '@/components/ui/bubble'
import { Button } from '@/components/ui/button'
import {
  Message,
  MessageAvatar,
  MessageContent,
  MessageFooter,
  MessageHeader,
} from '@/components/ui/message'
import { Trace, TraceIcon, TraceLine, TraceTitle } from '@/components/ui/trace'
import type { AgentStatusStep, ChatMessage } from '@/types/chat'

interface ChatMessageItemProps {
  message: ChatMessage
  sessionId: string
  previousUserQuery?: string
  workingStatus: AgentStatusStep | null
  isLatestAssistant: boolean
  canRetry: boolean
  onRetryQuery: (query: string) => void
  onInspectAudit: (auditId: number) => void
  onSubmitFeedback: (messageId: string, score: 1 | -1, comment?: string) => Promise<void>
}

export function ChatMessageItem({
  message,
  sessionId,
  previousUserQuery,
  workingStatus,
  isLatestAssistant,
  canRetry,
  onRetryQuery,
  onInspectAudit,
  onSubmitFeedback,
}: ChatMessageItemProps) {
  const isUser = message.role === 'user'
  const isStreaming = message.status === 'streaming'
  const isPending = message.status === 'pending'
  const isError = message.status === 'error'
  const isBlocked = message.answerSource === 'blocked'

  const formattedTime = new Date(message.createdAt).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  if (isUser) {
    return (
      <Message align="end">
        <MessageAvatar>
          <Avatar className="size-8">
            <AvatarFallback>
              <UserIcon />
            </AvatarFallback>
          </Avatar>
        </MessageAvatar>
        <MessageContent>
          <MessageHeader>You</MessageHeader>
          <Bubble variant="default" align="end">
            <BubbleContent className="whitespace-pre-wrap">{message.content}</BubbleContent>
          </Bubble>
          <MessageFooter>{formattedTime}</MessageFooter>
        </MessageContent>
      </Message>
    )
  }

  return (
    <Message align="start">
      <MessageAvatar>
        <Avatar className="size-8">
          <AvatarFallback>
            <BotIcon />
          </AvatarFallback>
        </Avatar>
      </MessageAvatar>

      <MessageContent>
        <MessageHeader className="flex flex-wrap items-center gap-2">
          <span>IT Support Assistant</span>
          <AnswerSourceBadges
            answerSource={message.answerSource}
            confidence={message.confidence}
          />
        </MessageHeader>

        {(isPending || (isStreaming && !message.content)) && isLatestAssistant && workingStatus && (
          <Trace>
            <TraceLine status="running">
              <TraceIcon>
                <SparklesIcon />
              </TraceIcon>
              <TraceTitle>{workingStatus.label}</TraceTitle>
            </TraceLine>
          </Trace>
        )}

        {message.trace.length > 0 && <PiiRedactionNotice trace={message.trace} />}

        {message.content && (
          <Bubble variant={isBlocked ? 'destructive' : 'outline'} align="start">
            <BubbleContent>
              <Streamdown
                plugins={{ code }}
                mode={isStreaming ? 'streaming' : 'static'}
                isAnimating={isStreaming}
                className="text-sm leading-relaxed"
              >
                {message.content}
              </Streamdown>
            </BubbleContent>
          </Bubble>
        )}

        {isError && message.errorMessage && (
          <Alert variant="destructive">
            <AlertCircleIcon />
            <AlertTitle>
              {message.errorCode ? `Request failed (${message.errorCode})` : 'Request failed'}
            </AlertTitle>
            <AlertDescription>{message.errorMessage}</AlertDescription>
            {previousUserQuery && (
              <AlertAction>
                <Button
                  type="button"
                  variant="outline"
                  size="xs"
                  disabled={!canRetry}
                  onClick={() => onRetryQuery(previousUserQuery)}
                >
                  <RotateCcwIcon data-icon="inline-start" />
                  <span>Retry</span>
                </Button>
              </AlertAction>
            )}
          </Alert>
        )}

        {message.status === 'complete' && (
          <AnswerGuidanceCallout
            answerSource={message.answerSource}
            questionText={previousUserQuery}
            answerText={message.content}
            sessionId={sessionId}
            auditId={message.auditId}
          />
        )}

        <MessageSources
          sources={message.sources}
          answerSource={message.answerSource}
        />

        <ExecutionTrace
          trace={message.trace}
          auditId={message.auditId}
          onInspectAudit={onInspectAudit}
        />

        <MessageFeedback
          messageId={message.id}
          auditId={message.auditId}
          feedback={message.feedback}
          onSubmitFeedback={onSubmitFeedback}
        />

        <MessageFooter>{formattedTime}</MessageFooter>
      </MessageContent>
    </Message>
  )
}
