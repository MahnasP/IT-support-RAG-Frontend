import { useRef, useState } from 'react'
import {
  AlertCircleIcon,
  CheckCircle2Icon,
  FileTextIcon,
  FileUpIcon,
  LockIcon,
  Trash2Icon,
  UploadCloudIcon,
} from 'lucide-react'

import { ingestDocument } from '@/api/ingestApi'
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment'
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
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from '@/components/ui/field'
import { Progress } from '@/components/ui/progress'
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Spinner } from '@/components/ui/spinner'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  ALLOWED_INGEST_EXTENSIONS,
  formatFileSize,
  validateIngestFile,
} from '@/lib/validation'
import { ApiError, type DocumentType, type IngestResponse, type IngestStatus } from '@/types/api'
import type { SessionUploadRecord } from '@/types/chat'

interface IngestViewProps {
  apiKey: string
  isUnlocked: boolean
  onRequestUnlock: (reason?: string) => void
  onUnauthorized: (message?: string) => void
}

const DOCUMENT_TYPE_OPTIONS: Array<{
  value: DocumentType | 'auto'
  label: string
}> = [
  { value: 'auto', label: 'Auto / General (Default)' },
  { value: 'faq', label: 'FAQ' },
  { value: 'policy', label: 'Policy' },
  { value: 'program', label: 'Program' },
  { value: 'operational', label: 'Operational' },
  { value: 'technical', label: 'Technical' },
  { value: 'general', label: 'General (Explicit)' },
]

function getIngestStatusMeta(status: IngestStatus): {
  label: string
  variant: 'default' | 'secondary' | 'outline'
} {
  switch (status) {
    case 'indexed':
      return { label: 'Indexed', variant: 'default' }
    case 'updated':
      return { label: 'Updated', variant: 'secondary' }
    case 'skipped_unchanged':
      return { label: 'Skipped (Unchanged)', variant: 'outline' }
    default:
      return { label: status, variant: 'outline' }
  }
}

function mapIngestApiError(error: ApiError): string {
  switch (error.status) {
    case 400:
      return `Invalid file or document type (400): ${error.message}`
    case 401:
      return 'Admin API key is missing or invalid (401).'
    case 413:
      return 'File exceeds the server 20 MB limit (413).'
    case 415:
      return 'Unsupported file extension (415). Allowed: .pdf, .docx, .md, .markdown, .txt.'
    case 502:
      return `Vector store indexing failed (502): ${error.message}`
    case 503:
      return 'Admin API key is not configured on the backend server (503).'
    default:
      return error.message
  }
}

export function IngestView({
  apiKey,
  isUnlocked,
  onRequestUnlock,
  onUnauthorized,
}: IngestViewProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [documentType, setDocumentType] = useState<DocumentType | 'auto'>('auto')
  const [fileError, setFileError] = useState<string | null>(null)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const [isDragging, setIsDragging] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadPercent, setUploadPercent] = useState(0)
  const [lastResult, setLastResult] = useState<IngestResponse | null>(null)
  const [uploadHistory, setUploadHistory] = useState<SessionUploadRecord[]>([])

  const handleSelectFile = (file: File | null) => {
    setUploadError(null)
    setLastResult(null)
    if (!file) {
      setSelectedFile(null)
      setFileError(null)
      return
    }

    const validation = validateIngestFile(file)
    if (!validation.valid) {
      setSelectedFile(null)
      setFileError(validation.error)
      return
    }

    setFileError(null)
    setSelectedFile(file)
  }

  const handleFileInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] ?? null
    handleSelectFile(file)
    event.target.value = ''
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)
    if (isUploading) {
      return
    }
    const file = event.dataTransfer.files?.[0] ?? null
    handleSelectFile(file)
  }

  const handleUpload = async () => {
    if (!selectedFile) {
      setFileError('Please choose a supported document before uploading.')
      return
    }

    if (!isUnlocked || !apiKey) {
      onRequestUnlock('Unlock Admin Access with your X-API-Key before uploading documents.')
      return
    }

    setIsUploading(true)
    setUploadPercent(0)
    setUploadError(null)
    setLastResult(null)

    try {
      const response = await ingestDocument({
        file: selectedFile,
        documentType,
        apiKey,
        onProgress: (percent) => setUploadPercent(percent),
      })

      setLastResult(response)
      setUploadHistory((prev) => [
        {
          id: `${Date.now()}-${response.filename}`,
          filename: response.filename,
          documentType: response.document_type,
          chunksIndexed: response.chunks_indexed,
          status: response.status,
          uploadedAt: new Date().toISOString(),
        },
        ...prev,
      ])
      setSelectedFile(null)
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        onUnauthorized(error.message)
      }
      setUploadError(
        error instanceof ApiError
          ? mapIngestApiError(error)
          : 'Document ingestion failed due to an unexpected error.'
      )
    } finally {
      setIsUploading(false)
    }
  }

  const attachmentState = isUploading
    ? uploadPercent >= 100
      ? 'processing'
      : 'uploading'
    : uploadError
      ? 'error'
      : 'done'

  return (
    <div className="flex flex-col gap-5">
      {!isUnlocked && (
        <Alert>
          <LockIcon />
          <AlertTitle>Admin key required</AlertTitle>
          <AlertDescription className="flex flex-wrap items-center justify-between gap-2">
            <span>
              Unlock Admin Access with your X-API-Key to ingest knowledge base
              documents.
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
      )}

      <Card>
        <CardHeader>
          <CardTitle>Upload Knowledge Base Document</CardTitle>
          <CardDescription>
            Supported formats: {ALLOWED_INGEST_EXTENSIONS.join(', ')} (max 20 MB).
          </CardDescription>
        </CardHeader>

        <CardContent className="flex flex-col gap-4">
          <FieldGroup>
            <Field data-invalid={fileError ? true : undefined}>
              <FieldLabel htmlFor="ingest-file-input">Document File</FieldLabel>
              <input
                ref={fileInputRef}
                id="ingest-file-input"
                type="file"
                accept={ALLOWED_INGEST_EXTENSIONS.join(',')}
                className="sr-only"
                onChange={handleFileInputChange}
                disabled={isUploading}
              />

              <div
                role="button"
                tabIndex={0}
                onClick={() => !isUploading && fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if ((e.key === 'Enter' || e.key === ' ') && !isUploading) {
                    e.preventDefault()
                    fileInputRef.current?.click()
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault()
                  if (!isUploading) {
                    setIsDragging(true)
                  }
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                aria-invalid={fileError ? true : undefined}
                className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed p-6 text-center transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                  isDragging
                    ? 'border-primary bg-muted/60'
                    : 'border-input hover:bg-muted/40'
                }`}
              >
                <UploadCloudIcon className="text-muted-foreground" />
                <div className="flex flex-col gap-0.5">
                  <span className="text-sm font-medium">
                    Drag &amp; drop a document here, or click to browse
                  </span>
                  <span className="text-xs text-muted-foreground">
                    PDF, DOCX, Markdown (.md, .markdown), or plain text (.txt) up to 20 MB
                  </span>
                </div>
              </div>

              {fileError && <FieldError>{fileError}</FieldError>}
            </Field>

            {selectedFile && (
              <Attachment state={attachmentState} className="w-full">
                <AttachmentMedia variant="icon">
                  <FileTextIcon />
                </AttachmentMedia>
                <AttachmentContent>
                  <AttachmentTitle>{selectedFile.name}</AttachmentTitle>
                  <AttachmentDescription>
                    {formatFileSize(selectedFile.size)}
                    {isUploading &&
                      (uploadPercent >= 100
                        ? ' · Indexing chunks on server...'
                        : ` · Uploading ${uploadPercent}%`)}
                  </AttachmentDescription>
                </AttachmentContent>
                {!isUploading && (
                  <AttachmentActions>
                    <AttachmentAction
                      aria-label="Remove selected file"
                      onClick={() => handleSelectFile(null)}
                    >
                      <Trash2Icon />
                    </AttachmentAction>
                  </AttachmentActions>
                )}
              </Attachment>
            )}

            <Field>
              <FieldLabel htmlFor="ingest-doc-type">Document Type</FieldLabel>
              <Select
                value={documentType}
                onValueChange={(value) =>
                  setDocumentType(value as DocumentType | 'auto')
                }
                disabled={isUploading}
              >
                <SelectTrigger id="ingest-doc-type" className="w-full">
                  <SelectValue placeholder="Select document category" />
                </SelectTrigger>
                <SelectContent position="popper">
                  <SelectGroup>
                    {DOCUMENT_TYPE_OPTIONS.map((option) => (
                      <SelectItem key={option.value} value={option.value}>
                        {option.label}
                      </SelectItem>
                    ))}
                  </SelectGroup>
                </SelectContent>
              </Select>
              <FieldDescription>
                Leave on Auto / General to let the backend classify or default.
              </FieldDescription>
            </Field>
          </FieldGroup>

          {isUploading && (
            <div className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  {uploadPercent >= 100
                    ? 'Extracting & indexing chunks...'
                    : 'Uploading document...'}
                </span>
                <span className="tabular-nums">{uploadPercent}%</span>
              </div>
              <Progress value={uploadPercent} />
            </div>
          )}

          {uploadError && (
            <Alert variant="destructive">
              <AlertCircleIcon />
              <AlertTitle>Ingestion failed</AlertTitle>
              <AlertDescription>{uploadError}</AlertDescription>
            </Alert>
          )}

          <div className="flex justify-end">
            <Button
              type="button"
              disabled={!selectedFile || isUploading}
              onClick={() => void handleUpload()}
            >
              {isUploading ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <FileUpIcon data-icon="inline-start" />
              )}
              <span>{isUploading ? 'Ingesting...' : 'Ingest Document'}</span>
            </Button>
          </div>
        </CardContent>
      </Card>

      {lastResult && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2Icon />
                <span>Ingestion Complete</span>
              </CardTitle>
              <Badge variant={getIngestStatusMeta(lastResult.status).variant}>
                {getIngestStatusMeta(lastResult.status).label}
              </Badge>
            </div>
            <CardDescription>{lastResult.filename}</CardDescription>
          </CardHeader>
          <CardContent className="grid grid-cols-3 gap-4 text-sm">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Document Type</span>
              <span className="font-medium capitalize">{lastResult.document_type}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Chunks Indexed</span>
              <span className="font-medium tabular-nums">
                {lastResult.chunks_indexed}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-xs text-muted-foreground">Status</span>
              <span className="font-mono text-xs">{lastResult.status}</span>
            </div>
          </CardContent>
        </Card>
      )}

      {uploadHistory.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>Session Upload History</CardTitle>
            <CardDescription>
              Documents ingested during this browser session.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Filename</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Chunks</TableHead>
                  <TableHead>Status</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {uploadHistory.map((item) => {
                  const statusMeta = getIngestStatusMeta(item.status)
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="max-w-48 truncate font-medium">
                        {item.filename}
                      </TableCell>
                      <TableCell className="capitalize">{item.documentType}</TableCell>
                      <TableCell className="tabular-nums">
                        {item.chunksIndexed}
                      </TableCell>
                      <TableCell>
                        <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                      </TableCell>
                    </TableRow>
                  )
                })}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
