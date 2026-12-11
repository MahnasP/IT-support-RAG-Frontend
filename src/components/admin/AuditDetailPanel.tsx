import { code } from '@streamdown/code'
import { AlertCircleIcon, ArrowLeftIcon } from 'lucide-react'
import { Streamdown } from 'streamdown'

import { ExecutionTrace } from '@/components/chat/ExecutionTrace'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  CodeBlock,
  CodeBlockActions,
  CodeBlockContent,
  CodeBlockCopyButton,
  CodeBlockHeader,
  CodeBlockTitle,
} from '@/components/ui/code-block'
import { Skeleton } from '@/components/ui/skeleton'
import type { AuditRecord } from '@/types/api'

interface AuditDetailPanelProps {
  record: AuditRecord | null
  isLoading: boolean
  error: string | null
  onBack: () => void
}

export function AuditDetailPanel({
  record,
  isLoading,
  error,
  onBack,
}: AuditDetailPanelProps) {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <Button type="button" variant="outline" size="sm" onClick={onBack}>
          <ArrowLeftIcon data-icon="inline-start" />
          <span>Back to Audit Logs</span>
        </Button>

        {record && (
          <div className="flex items-center gap-2">
            <Badge variant={record.status === 'error' ? 'destructive' : 'secondary'}>
              {record.status}
            </Badge>
            <Badge variant="outline" className="font-mono">
              #{record.id}
            </Badge>
          </div>
        )}
      </div>

      {isLoading && (
        <Card>
          <CardHeader>
            <Skeleton className="h-5 w-48" />
            <Skeleton className="h-4 w-72" />
          </CardHeader>
          <CardContent className="flex flex-col gap-3">
            <Skeleton className="h-16 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-32 w-full" />
          </CardContent>
        </Card>
      )}

      {!isLoading && error && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Unable to load audit record</AlertTitle>
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {!isLoading && record && (
        <div className="flex flex-col gap-4">
          {record.status === 'error' && record.error_message && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Execution Error</AlertTitle>
              <AlertDescription>{record.error_message}</AlertDescription>
            </Alert>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Audit Record #{record.id}</CardTitle>
              <CardDescription>
                {new Date(record.created_at).toLocaleString()}
                {record.session_id ? ` · Session: ${record.session_id}` : ''}
              </CardDescription>
            </CardHeader>
            <CardContent className="flex flex-col gap-4">
              <div className="flex flex-col gap-1">
                <span className="text-xs font-medium text-muted-foreground">
                  Question
                </span>
                <p className="text-sm font-medium">{record.question}</p>
              </div>

              {record.rewritten_query && (
                <div className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-muted-foreground">
                    Rewritten Query
                  </span>
                  <p className="text-sm text-muted-foreground">
                    {record.rewritten_query}
                  </p>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Route</span>
                  <span className="font-mono text-xs">{record.route ?? '—'}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Answer Source</span>
                  <span className="font-mono text-xs">
                    {record.answer_source ?? '—'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Confidence</span>
                  <span className="capitalize">{record.confidence ?? '—'}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Latency</span>
                  <span className="tabular-nums">
                    {typeof record.latency_ms === 'number'
                      ? `${record.latency_ms} ms`
                      : '—'}
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">KB Grade</span>
                  <span className="font-mono text-xs">{record.kb_grade ?? '—'}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Web Grade</span>
                  <span className="font-mono text-xs">{record.web_grade ?? '—'}</span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">KB / Web Docs</span>
                  <span className="tabular-nums">
                    {record.kb_doc_count} KB / {record.web_result_count} Web
                  </span>
                </div>
                <div className="flex flex-col gap-0.5">
                  <span className="text-xs text-muted-foreground">Retries</span>
                  <span className="tabular-nums">{record.retries}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Assistant Answer</CardTitle>
            </CardHeader>
            <CardContent>
              {record.answer ? (
                <Streamdown plugins={{ code }} mode="static" className="text-sm">
                  {record.answer}
                </Streamdown>
              ) : (
                <span className="text-sm text-muted-foreground">
                  No answer body recorded.
                </span>
              )}
            </CardContent>
          </Card>

          {record.trace.length > 0 && (
            <Card>
              <CardHeader>
                <CardTitle>Trace Pipeline</CardTitle>
              </CardHeader>
              <CardContent>
                <ExecutionTrace trace={record.trace} />
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader>
              <CardTitle>Recorded Citations ({record.citations.length})</CardTitle>
            </CardHeader>
            <CardContent>
              {record.citations.length === 0 ? (
                <span className="text-sm text-muted-foreground">
                  No citations recorded for this request.
                </span>
              ) : (
                <CodeBlock size="sm">
                  <CodeBlockHeader>
                    <CodeBlockTitle>citations.json</CodeBlockTitle>
                    <CodeBlockActions>
                      <CodeBlockCopyButton
                        value={JSON.stringify(record.citations, null, 2)}
                      />
                    </CodeBlockActions>
                  </CodeBlockHeader>
                  <CodeBlockContent wrap className="max-h-64">
                    {JSON.stringify(record.citations, null, 2)}
                  </CodeBlockContent>
                </CodeBlock>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  )
}
