import { useCallback, useEffect, useState } from 'react'
import {
  AlertCircleIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  FileSearchIcon,
  LockIcon,
  RefreshCwIcon,
  SearchIcon,
  XIcon,
} from 'lucide-react'
import { getAuditRecord, listAuditLogs } from '@/api/auditApi'
import { AuditDetailPanel } from '@/components/admin/AuditDetailPanel'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from '@/components/ui/empty'
import { Field, FieldLabel } from '@/components/ui/field'
import {
  InputGroup,
  InputGroupAddon,
  InputGroupButton,
  InputGroupInput,
} from '@/components/ui/input-group'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { ApiError, type AuditRecord } from '@/types/api'

interface AuditLogViewProps {
  apiKey: string
  isUnlocked: boolean
  activeChatSessionId: string
  selectedAuditId: number | null
  onSelectAuditId: (recordId: number | null) => void
  onRequestUnlock: (reason?: string) => void
  onUnauthorized: (message?: string) => void
}

export function AuditLogView({
  apiKey,
  isUnlocked,
  activeChatSessionId,
  selectedAuditId,
  onSelectAuditId,
  onRequestUnlock,
  onUnauthorized,
}: AuditLogViewProps) {
  const [items, setItems] = useState<AuditRecord[]>([])
  const [limit, setLimit] = useState(50)
  const [offset, setOffset] = useState(0)
  const [sessionFilter, setSessionFilter] = useState('')
  const [appliedSessionFilter, setAppliedSessionFilter] = useState('')
  const [refreshToken, setRefreshToken] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [listError, setListError] = useState<string | null>(null)

  const [detailState, setDetailState] = useState<{
    recordId: number | null
    record: AuditRecord | null
    isLoading: boolean
    error: string | null
  }>({
    recordId: null,
    record: null,
    isLoading: false,
    error: null,
  })

  const refreshLogs = useCallback(() => {
    setRefreshToken((prev) => prev + 1)
  }, [])

  useEffect(() => {
    if (!isUnlocked || !apiKey || selectedAuditId !== null) {
      return
    }

    const controller = new AbortController()
    let active = true

    const run = async () => {
      setIsLoading(true)
      setListError(null)
      try {
        const response = await listAuditLogs(
          {
            limit,
            offset,
            session_id: appliedSessionFilter || undefined,
          },
          apiKey,
          controller.signal
        )
        if (active) {
          setItems(response.items)
        }
      } catch (error) {
        if (!active || (error instanceof ApiError && error.code === 'ABORTED')) {
          return
        }
        if (error instanceof ApiError && error.status === 401) {
          onUnauthorized(error.message)
        }
        setListError(
          error instanceof ApiError
            ? error.message
            : 'Failed to load audit records.'
        )
      } finally {
        if (active) {
          setIsLoading(false)
        }
      }
    }

    void run()

    return () => {
      active = false
      controller.abort()
    }
  }, [
    apiKey,
    appliedSessionFilter,
    isUnlocked,
    limit,
    offset,
    onUnauthorized,
    refreshToken,
    selectedAuditId,
  ])

  useEffect(() => {
    if (!isUnlocked || !apiKey || selectedAuditId === null) {
      return
    }

    const controller = new AbortController()
    let active = true

    const loadDetail = async () => {
      setDetailState({
        recordId: selectedAuditId,
        record: null,
        isLoading: true,
        error: null,
      })

      try {
        const record = await getAuditRecord(selectedAuditId, apiKey, controller.signal)
        if (active) {
          setDetailState({
            recordId: selectedAuditId,
            record,
            isLoading: false,
            error: null,
          })
        }
      } catch (error) {
        if (!active || (error instanceof ApiError && error.code === 'ABORTED')) {
          return
        }
        if (error instanceof ApiError && error.status === 401) {
          onUnauthorized(error.message)
        }
        setDetailState({
          recordId: selectedAuditId,
          record: null,
          isLoading: false,
          error:
            error instanceof ApiError
              ? error.status === 404
                ? `Audit record #${selectedAuditId} was not found (404).`
                : error.status === 400
                  ? `Invalid audit record ID (400): ${error.message}`
                  : error.message
              : 'Unable to load audit record details.',
        })
      }
    }

    void loadDetail()

    return () => {
      active = false
      controller.abort()
    }
  }, [apiKey, isUnlocked, onUnauthorized, selectedAuditId])

  if (!isUnlocked) {
    return (
      <Alert>
        <LockIcon />
        <AlertTitle>Admin key required</AlertTitle>
        <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
          <span>
            Unlock Admin Access with your X-API-Key to inspect audit logs and trace
            records.
          </span>
          <Button
            type="button"
            size="xs"
            variant="outline"
            onClick={() => onRequestUnlock()}
          >
            Unlock Key
          </Button>
        </AlertDescription>
      </Alert>
    )
  }

  if (selectedAuditId !== null) {
    const activeDetail =
      detailState.recordId === selectedAuditId ? detailState : null
    return (
      <AuditDetailPanel
        record={activeDetail?.record ?? null}
        isLoading={activeDetail?.isLoading ?? true}
        error={activeDetail?.error ?? null}
        onBack={() => onSelectAuditId(null)}
      />
    )
  }

  const handleApplyFilter = (event: React.FormEvent) => {
    event.preventDefault()
    setOffset(0)
    setAppliedSessionFilter(sessionFilter.trim())
  }

  const handleClearFilter = () => {
    setSessionFilter('')
    setAppliedSessionFilter('')
    setOffset(0)
  }

  const handleFilterCurrentSession = () => {
    setSessionFilter(activeChatSessionId)
    setAppliedSessionFilter(activeChatSessionId)
    setOffset(0)
  }

  return (
    <div className="flex flex-col gap-4">
      <form
        onSubmit={handleApplyFilter}
        className="flex flex-wrap items-end justify-between gap-3"
      >
        <Field className="min-w-60 flex-1">
          <FieldLabel htmlFor="audit-session-filter">Filter by Session ID</FieldLabel>
          <InputGroup>
            <InputGroupInput
              id="audit-session-filter"
              placeholder="e.g. it-..."
              value={sessionFilter}
              onChange={(e) => setSessionFilter(e.target.value)}
            />
            {sessionFilter && (
              <InputGroupAddon align="inline-end">
                <InputGroupButton
                  type="button"
                  size="icon-xs"
                  aria-label="Clear session filter"
                  onClick={handleClearFilter}
                >
                  <XIcon />
                </InputGroupButton>
              </InputGroupAddon>
            )}
            <InputGroupAddon align="inline-end">
              <InputGroupButton type="submit" size="xs">
                <SearchIcon data-icon="inline-start" />
                <span>Filter</span>
              </InputGroupButton>
            </InputGroupAddon>
          </InputGroup>
        </Field>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleFilterCurrentSession}
          >
            Current Chat
          </Button>

          <Select
            value={String(limit)}
            onValueChange={(value) => {
              setLimit(Number(value))
              setOffset(0)
            }}
          >
            <SelectTrigger aria-label="Rows per page" size="sm">
              <SelectValue />
            </SelectTrigger>
            <SelectContent position="popper">
              <SelectGroup>
                <SelectItem value="25">25 / page</SelectItem>
                <SelectItem value="50">50 / page</SelectItem>
                <SelectItem value="100">100 / page</SelectItem>
              </SelectGroup>
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="outline"
            size="sm"
            disabled={isLoading}
            onClick={refreshLogs}
          >
            {isLoading ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <RefreshCwIcon data-icon="inline-start" />
            )}
            <span>Refresh</span>
          </Button>
        </div>
      </form>

      {listError && (
        <Alert variant="destructive">
          <AlertCircleIcon />
          <AlertTitle>Failed to load audit logs</AlertTitle>
          <AlertDescription>{listError}</AlertDescription>
        </Alert>
      )}

      {isLoading ? (
        <div className="flex flex-col gap-2">
          {Array.from({ length: 6 }).map((_, idx) => (
            <Skeleton key={idx} className="h-10 w-full" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <Empty className="border">
          <EmptyHeader>
            <EmptyMedia variant="icon">
              <FileSearchIcon />
            </EmptyMedia>
            <EmptyTitle>No audit records found</EmptyTitle>
            <EmptyDescription>
              {appliedSessionFilter
                ? `No audit logs matched session ID "${appliedSessionFilter}".`
                : 'No chat interactions have been recorded yet.'}
            </EmptyDescription>
          </EmptyHeader>
        </Empty>
      ) : (
        <div className="rounded-lg border">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>ID</TableHead>
                <TableHead>Created</TableHead>
                <TableHead>Question</TableHead>
                <TableHead>Route</TableHead>
                <TableHead>Source</TableHead>
                <TableHead>Confidence</TableHead>
                <TableHead>Retries</TableHead>
                <TableHead>Latency</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {items.map((row) => (
                <TableRow
                  key={row.id}
                  onClick={() => onSelectAuditId(row.id)}
                  className="cursor-pointer"
                >
                  <TableCell className="font-mono text-xs">#{row.id}</TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {new Date(row.created_at).toLocaleString()}
                  </TableCell>
                  <TableCell className="max-w-52 truncate font-medium">
                    {row.question}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {row.route ?? '—'}
                  </TableCell>
                  <TableCell className="font-mono text-xs">
                    {row.answer_source ?? '—'}
                  </TableCell>
                  <TableCell className="capitalize">
                    {row.confidence ?? '—'}
                  </TableCell>
                  <TableCell className="tabular-nums">{row.retries}</TableCell>
                  <TableCell className="tabular-nums">
                    {typeof row.latency_ms === 'number'
                      ? `${row.latency_ms} ms`
                      : '—'}
                  </TableCell>
                  <TableCell>
                    <Badge
                      variant={
                        row.status === 'error' ? 'destructive' : 'secondary'
                      }
                    >
                      {row.status}
                    </Badge>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <span className="tabular-nums">
          Showing offset {offset} · {items.length} items
        </span>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={offset === 0 || isLoading}
            onClick={() => setOffset((prev) => Math.max(0, prev - limit))}
          >
            <ChevronLeftIcon data-icon="inline-start" />
            <span>Previous</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="xs"
            disabled={items.length < limit || isLoading}
            onClick={() => setOffset((prev) => prev + limit)}
          >
            <span>Next</span>
            <ChevronRightIcon data-icon="inline-end" />
          </Button>
        </div>
      </div>
    </div>
  )
}
