import { useState } from 'react'
import { SendIcon, ThumbsDownIcon, ThumbsUpIcon } from 'lucide-react'

import { Button } from '@/components/ui/button'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import { env } from '@/config/env'
import type { MessageFeedbackState } from '@/types/chat'

interface MessageFeedbackProps {
  messageId: string
  auditId?: number | null
  feedback?: MessageFeedbackState
  onSubmitFeedback: (messageId: string, score: 1 | -1, comment?: string) => Promise<void>
}

export function MessageFeedback({
  messageId,
  auditId,
  feedback,
  onSubmitFeedback,
}: MessageFeedbackProps) {
  const [pendingScore, setPendingScore] = useState<1 | -1 | null>(null)
  const [comment, setComment] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (!env.enableFeedback || !auditId) {
    return null
  }

  const handleSelectScore = async (score: 1 | -1) => {
    if (score === 1) {
      setIsSubmitting(true)
      try {
        await onSubmitFeedback(messageId, score)
        setPendingScore(null)
      } finally {
        setIsSubmitting(false)
      }
      return
    }
    setPendingScore(score)
  }

  const handleSubmitComment = async (event: React.FormEvent) => {
    event.preventDefault()
    if (!pendingScore) {
      return
    }
    setIsSubmitting(true)
    try {
      await onSubmitFeedback(messageId, pendingScore, comment)
      setPendingScore(null)
      setComment('')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant={feedback?.score === 1 ? 'secondary' : 'ghost'}
          size="xs"
          disabled={isSubmitting}
          onClick={() => void handleSelectScore(1)}
          aria-label="Helpful response"
        >
          <ThumbsUpIcon data-icon="inline-start" />
          <span>Helpful</span>
        </Button>
        <Button
          type="button"
          variant={feedback?.score === -1 ? 'secondary' : 'ghost'}
          size="xs"
          disabled={isSubmitting}
          onClick={() => void handleSelectScore(-1)}
          aria-label="Needs improvement"
        >
          <ThumbsDownIcon data-icon="inline-start" />
          <span>Needs work</span>
        </Button>
      </div>

      {pendingScore === -1 && (
        <form onSubmit={(e) => void handleSubmitComment(e)}>
          <Field>
            <FieldLabel htmlFor={`feedback-${messageId}`} className="sr-only">
              Feedback comment
            </FieldLabel>
            <InputGroup>
              <InputGroupInput
                id={`feedback-${messageId}`}
                placeholder="Optional note on what was missing..."
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                disabled={isSubmitting}
              />
              <InputGroupAddon align="inline-end">
                <InputGroupButton type="submit" disabled={isSubmitting}>
                  <SendIcon data-icon="inline-start" />
                  <span>Send</span>
                </InputGroupButton>
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </form>
      )}
    </div>
  )
}
