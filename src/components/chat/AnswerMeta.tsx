import { useState } from 'react'
import {
  AlertTriangleIcon,
  BookOpenCheckIcon,
  CheckIcon,
  CopyIcon,
  ExternalLinkIcon,
  GlobeIcon,
  LifeBuoyIcon,
  MessageCircleIcon,
  ShieldAlertIcon,
  ShieldCheckIcon,
} from 'lucide-react'

import { Alert, AlertAction, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { env } from '@/config/env'
import { getRedactedCategories, hasPiiRedaction } from '@/lib/validation'
import type { AnswerSource, ConfidenceLevel } from '@/types/api'

interface AnswerSourceBadgesProps {
  answerSource?: AnswerSource | null
  confidence?: ConfidenceLevel | null
}

const SOURCE_META: Record<
  AnswerSource,
  {
    label: string
    variant: 'default' | 'secondary' | 'outline' | 'destructive'
    icon: typeof BookOpenCheckIcon
  }
> = {
  kb: {
    label: 'Internal Knowledge Base',
    variant: 'default',
    icon: BookOpenCheckIcon,
  },
  web: {
    label: 'External Web Search',
    variant: 'secondary',
    icon: GlobeIcon,
  },
  direct: {
    label: 'General Conversation',
    variant: 'outline',
    icon: MessageCircleIcon,
  },
  fallback: {
    label: 'Low-evidence Fallback',
    variant: 'outline',
    icon: LifeBuoyIcon,
  },
  blocked: {
    label: 'Policy / Guardrail Refusal',
    variant: 'destructive',
    icon: ShieldAlertIcon,
  },
}

const CONFIDENCE_LABELS: Record<ConfidenceLevel, string> = {
  high: 'High confidence',
  medium: 'Medium confidence',
  low: 'Low confidence',
}

export function AnswerSourceBadges({
  answerSource,
  confidence,
}: AnswerSourceBadgesProps) {
  if (!answerSource && !confidence) {
    return null
  }

  const meta = answerSource ? SOURCE_META[answerSource] : null
  const SourceIcon = meta?.icon

  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {meta && SourceIcon && (
        <Badge variant={meta.variant}>
          <SourceIcon data-icon="inline-start" />
          <span>{meta.label}</span>
        </Badge>
      )}
      {confidence && (
        <Badge variant="outline">
          <span>{CONFIDENCE_LABELS[confidence]}</span>
        </Badge>
      )}
    </div>
  )
}

interface PiiRedactionNoticeProps {
  trace: string[]
}

export function PiiRedactionNotice({ trace }: PiiRedactionNoticeProps) {
  if (!hasPiiRedaction(trace)) {
    return null
  }

  const categories = getRedactedCategories(trace)

  return (
    <Alert>
      <ShieldCheckIcon />
      <AlertTitle>Sensitive data masked</AlertTitle>
      <AlertDescription>
        Sensitive credentials or PII were automatically masked before processing
        {categories.length > 0 ? ` (${categories.join(', ')})` : ''}.
      </AlertDescription>
    </Alert>
  )
}

interface AnswerGuidanceCalloutProps {
  answerSource?: AnswerSource | null
  questionText?: string
  answerText: string
  sessionId: string
  auditId?: number | null
}

export function AnswerGuidanceCallout({
  answerSource,
  questionText,
  answerText,
  sessionId,
  auditId,
}: AnswerGuidanceCalloutProps) {
  const [copiedSummary, setCopiedSummary] = useState(false)

  if (answerSource === 'web') {
    return (
      <Alert>
        <AlertTriangleIcon />
        <AlertTitle>External web guidance</AlertTitle>
        <AlertDescription>
          This response was generated using external web search rather than internal
          IT policy documents. Verify steps against company standards before applying.
        </AlertDescription>
      </Alert>
    )
  }

  if (answerSource === 'blocked') {
    return (
      <Alert variant="destructive">
        <ShieldAlertIcon />
        <AlertTitle>Policy / Guardrail Refusal</AlertTitle>
        <AlertDescription>
          This request was blocked by enterprise IT safety or acceptable-use
          guardrails. Never share passwords, MFA codes, or restricted credentials.
        </AlertDescription>
      </Alert>
    )
  }

  if (answerSource === 'fallback') {
    const handleCopyTicketSummary = () => {
      const lines = [
        'IT Service Desk Escalation Summary',
        `Session ID: ${sessionId}`,
        auditId ? `Audit ID: #${auditId}` : null,
        `Timestamp: ${new Date().toISOString()}`,
        questionText ? `User Question: ${questionText}` : null,
        `Assistant Fallback Note: ${answerText}`,
      ].filter(Boolean)

      navigator.clipboard
        ?.writeText(lines.join('\n'))
        .then(() => {
          setCopiedSummary(true)
          window.setTimeout(() => setCopiedSummary(false), 2000)
        })
        .catch(() => {})
    }

    return (
      <Alert>
        <LifeBuoyIcon />
        <AlertTitle>Service Desk escalation recommended</AlertTitle>
        <AlertDescription>
          Available internal knowledge base and web evidence were insufficient for a
          verified resolution. Escalate to the IT Service Desk with sanitized context.
        </AlertDescription>
        <AlertAction className="flex items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="xs"
            onClick={handleCopyTicketSummary}
          >
            {copiedSummary ? (
              <CheckIcon data-icon="inline-start" />
            ) : (
              <CopyIcon data-icon="inline-start" />
            )}
            <span>{copiedSummary ? 'Copied' : 'Copy Ticket Summary'}</span>
          </Button>
          {env.serviceDeskUrl && (
            <Button variant="outline" size="xs" asChild>
              <a
                href={env.serviceDeskUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <span>Open Service Desk</span>
                <ExternalLinkIcon data-icon="inline-end" />
              </a>
            </Button>
          )}
        </AlertAction>
      </Alert>
    )
  }

  return null
}
