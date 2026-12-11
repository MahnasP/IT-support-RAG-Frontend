import { useState, useSyncExternalStore } from 'react'
import { ClockIcon, InfoIcon, SendHorizontalIcon, XIcon } from 'lucide-react'

import {
  Alert,
  AlertAction,
  AlertDescription,
  AlertTitle,
} from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupText,
  InputGroupTextarea,
} from '@/components/ui/input-group'
import { Spinner } from '@/components/ui/spinner'
import { env } from '@/config/env'
import { useIsMobile } from '@/hooks/use-mobile'
import { MAX_QUERY_LENGTH, validateChatQuery } from '@/lib/validation'

const COARSE_POINTER_QUERY = '(pointer: coarse)'

function subscribeCoarsePointer(callback: () => void) {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return () => {}
  }
  const mql = window.matchMedia(COARSE_POINTER_QUERY)
  mql.addEventListener('change', callback)
  return () => mql.removeEventListener('change', callback)
}

function getCoarsePointerSnapshot() {
  if (typeof window === 'undefined' || !window.matchMedia) {
    return false
  }
  return window.matchMedia(COARSE_POINTER_QUERY).matches
}

interface ChatComposerProps {
  isSending: boolean
  isCoolingDown: boolean
  cooldownSeconds: number
  onSubmitQuery: (query: string) => Promise<boolean>
}

export function ChatComposer({
  isSending,
  isCoolingDown,
  cooldownSeconds,
  onSubmitQuery,
}: ChatComposerProps) {
  const isMobileViewport = useIsMobile()
  const isCoarsePointer = useSyncExternalStore(
    subscribeCoarsePointer,
    getCoarsePointerSnapshot,
    () => false
  )
  const isMobileInput = isMobileViewport || isCoarsePointer

  const [draft, setDraft] = useState('')
  const [hasAttemptedSubmit, setHasAttemptedSubmit] = useState(false)
  const [isStatelessWarningDismissed, setIsStatelessWarningDismissed] =
    useState(false)

  const validation = validateChatQuery(draft)
  const shouldShowValidationError =
    !validation.valid && (draft.length > 0 || hasAttemptedSubmit)

  const isSubmitDisabled = isSending || isCoolingDown || !validation.valid

  const handleSubmit = async (event?: React.FormEvent) => {
    event?.preventDefault()
    setHasAttemptedSubmit(true)

    if (isSubmitDisabled) {
      return
    }

    const accepted = await onSubmitQuery(draft)
    if (accepted) {
      setDraft('')
      setHasAttemptedSubmit(false)
    }
  }

  const handleKeyDown = (event: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      !isMobileInput &&
      event.key === 'Enter' &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault()
      void handleSubmit()
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="flex flex-col gap-2 border-t bg-background px-4 py-3"
    >
      {!env.enableMemory && !isStatelessWarningDismissed && (
        <Alert>
          <InfoIcon />
          <AlertTitle>Stateless chat — no conversation memory</AlertTitle>
          <AlertDescription>
            Each question is processed independently. Include full context rather
            than referring to earlier messages in this chat.
          </AlertDescription>
          <AlertAction>
            <Button
              type="button"
              variant="ghost"
              size="icon-xs"
              aria-label="Close stateless chat warning"
              onClick={() => setIsStatelessWarningDismissed(true)}
            >
              <XIcon />
            </Button>
          </AlertAction>
        </Alert>
      )}

      {isCoolingDown && (
        <Alert>
          <ClockIcon />
          <AlertTitle>Rate limit reached</AlertTitle>
          <AlertDescription>
            Rate limit reached — ready in {cooldownSeconds}s
          </AlertDescription>
        </Alert>
      )}

      <Field data-invalid={shouldShowValidationError || undefined}>
        <FieldLabel htmlFor="chat-query-input" className="sr-only">
          Ask an IT support question
        </FieldLabel>
        <InputGroup>
          <InputGroupTextarea
            id="chat-query-input"
            rows={2}
            placeholder="Describe your IT issue (e.g., MFA setup, VPN compliance, Outlook prompts)..."
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value)
              if (hasAttemptedSubmit) {
                setHasAttemptedSubmit(false)
              }
            }}
            onKeyDown={handleKeyDown}
            enterKeyHint={isMobileInput ? 'enter' : 'send'}
            disabled={isSending}
            aria-invalid={shouldShowValidationError || undefined}
            aria-describedby="chat-composer-help chat-composer-error"
            className="max-h-40 min-h-14"
          />

          <InputGroupAddon align="block-end" className="justify-between border-t">
            <InputGroupText id="chat-composer-help" className="text-xs tabular-nums">
              <span>
                {draft.length.toLocaleString()} / {MAX_QUERY_LENGTH.toLocaleString()}
              </span>
              <span className="hidden sm:inline">
                · Never paste passwords or MFA codes
              </span>
            </InputGroupText>

            <InputGroupButton
              type="submit"
              variant="default"
              size="sm"
              disabled={isSubmitDisabled}
              aria-label={
                isCoolingDown
                  ? `Rate limit reached — ready in ${cooldownSeconds}s`
                  : 'Send message'
              }
            >
              {isSending ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <SendHorizontalIcon data-icon="inline-start" />
              )}
              <span>
                {isCoolingDown
                  ? `Ready in ${cooldownSeconds}s`
                  : isSending
                    ? 'Sending...'
                    : 'Send'}
              </span>
            </InputGroupButton>
          </InputGroupAddon>
        </InputGroup>

        {shouldShowValidationError ? (
          <FieldError id="chat-composer-error">{validation.error}</FieldError>
        ) : !isMobileInput ? (
          <FieldDescription className="hidden text-xs md:block">
            Press Enter to send, Shift+Enter for a new line.
          </FieldDescription>
        ) : null}
      </Field>
    </form>
  )
}
