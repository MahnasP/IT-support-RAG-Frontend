import {
  ActivityIcon,
  AlertCircleIcon,
  CheckCircle2Icon,
  FileSearchIcon,
  ShieldAlertIcon,
} from 'lucide-react'

import { Button } from '@/components/ui/button'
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
import { parseTraceSteps } from '@/lib/validation'

interface ExecutionTraceProps {
  trace: string[]
  auditId?: number | null
  onInspectAudit?: (auditId: number) => void
}

export function ExecutionTrace({
  trace,
  auditId,
  onInspectAudit,
}: ExecutionTraceProps) {
  if (trace.length === 0 && !auditId) {
    return null
  }

  const steps = parseTraceSteps(trace)

  return (
    <div className="flex flex-col gap-1.5">
      {steps.length > 0 && (
        <Trace>
          <TraceCollapsible>
            <TraceCollapsibleTrigger>
              <TraceLine>
                <TraceIcon>
                  <ActivityIcon />
                </TraceIcon>
                <TraceTitle>
                  Agent execution trace ({steps.length}{' '}
                  {steps.length === 1 ? 'step' : 'steps'})
                </TraceTitle>
              </TraceLine>
            </TraceCollapsibleTrigger>

            <TraceCollapsibleContent>
              <Trace>
                {steps.map((step, index) => {
                  const StepIcon =
                    step.status === 'error'
                      ? AlertCircleIcon
                      : step.status === 'warning'
                        ? ShieldAlertIcon
                        : CheckCircle2Icon

                  return (
                    <TraceLine
                      key={`${step.raw}-${index}`}
                      status={step.status === 'error' ? 'error' : undefined}
                    >
                      <TraceIcon>
                        <StepIcon />
                      </TraceIcon>
                      <TraceTitle>{step.label}</TraceTitle>
                      <TraceDescription>{step.raw}</TraceDescription>
                    </TraceLine>
                  )
                })}
              </Trace>
            </TraceCollapsibleContent>
          </TraceCollapsible>
        </Trace>
      )}

      {typeof auditId === 'number' && auditId > 0 && (
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="ghost"
            size="xs"
            onClick={() => onInspectAudit?.(auditId)}
          >
            <FileSearchIcon data-icon="inline-start" />
            <span>Audit #{auditId}</span>
          </Button>
        </div>
      )}
    </div>
  )
}
