import { ArrowUpRightIcon, BookTextIcon, FileTextIcon, GlobeIcon } from 'lucide-react'

import {
  Trace,
  TraceCollapsible,
  TraceCollapsibleContent,
  TraceCollapsibleTrigger,
  TraceDescription,
  TraceIcon,
  TraceLine,
  TraceTitle,
} from '@/components/ui/trace'
import type { AnswerSource, SourceDocument } from '@/types/api'

interface MessageSourcesProps {
  sources: SourceDocument[]
  answerSource?: AnswerSource | null
}

function isSafeHttpUrl(candidate: string | null | undefined): candidate is string {
  if (!candidate) {
    return false
  }
  try {
    const parsed = new URL(candidate)
    return parsed.protocol === 'http:' || parsed.protocol === 'https:'
  } catch {
    return false
  }
}

function formatScore(score: number | null | undefined): string | null {
  if (typeof score !== 'number' || !Number.isFinite(score)) {
    return null
  }
  if (score >= 0 && score <= 1) {
    return `${Math.round(score * 100)}%`
  }
  return score.toFixed(2)
}

export function MessageSources({ sources, answerSource }: MessageSourcesProps) {
  if (answerSource === 'blocked' || sources.length === 0) {
    return null
  }

  return (
    <Trace>
      <TraceCollapsible>
        <TraceCollapsibleTrigger>
          <TraceLine>
            <TraceIcon>
              <BookTextIcon />
            </TraceIcon>
            <TraceTitle>
              Citations &amp; Sources ({sources.length})
            </TraceTitle>
          </TraceLine>
        </TraceCollapsibleTrigger>

        <TraceCollapsibleContent>
          <Trace>
            {sources.map((doc, index) => {
              const isWeb = doc.type === 'web' || isSafeHttpUrl(doc.source)
              const displayTitle =
                doc.title?.trim() || doc.source?.trim() || `Source ${index + 1}`
              const scoreLabel = formatScore(doc.score)

              if (isWeb && isSafeHttpUrl(doc.source)) {
                return (
                  <a
                    key={`${doc.source}-${index}`}
                    href={doc.source}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <TraceLine>
                      <TraceIcon>
                        <GlobeIcon />
                      </TraceIcon>
                      <TraceTitle>
                        {displayTitle}
                        <span className="sr-only"> (opens in a new tab)</span>
                      </TraceTitle>
                      {scoreLabel && (
                        <TraceDescription>relevance {scoreLabel}</TraceDescription>
                      )}
                      <TraceIcon>
                        <ArrowUpRightIcon />
                      </TraceIcon>
                    </TraceLine>
                  </a>
                )
              }

              const metaParts = [
                doc.source && doc.source !== displayTitle ? doc.source : null,
                doc.page_label ? `p. ${doc.page_label}` : null,
                doc.section_path ? doc.section_path : null,
                scoreLabel ? `score ${scoreLabel}` : null,
              ].filter(Boolean)

              return (
                <TraceLine key={`${displayTitle}-${index}`}>
                  <TraceIcon>
                    <FileTextIcon />
                  </TraceIcon>
                  <TraceTitle>{displayTitle}</TraceTitle>
                  {metaParts.length > 0 && (
                    <TraceDescription>{metaParts.join(' · ')}</TraceDescription>
                  )}
                </TraceLine>
              )
            })}
          </Trace>
        </TraceCollapsibleContent>
      </TraceCollapsible>
    </Trace>
  )
}
