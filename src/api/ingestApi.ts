import { uploadFormDataWithProgress } from './client'
import type { DocumentType, IngestResponse } from '@/types/api'

export interface IngestDocumentParams {
  file: File
  documentType?: DocumentType | 'auto'
  apiKey: string
  onProgress?: (percent: number) => void
  signal?: AbortSignal
}

export function ingestDocument({
  file,
  documentType,
  apiKey,
  onProgress,
  signal,
}: IngestDocumentParams): Promise<IngestResponse> {
  const formData = new FormData()
  formData.append('file', file)

  if (documentType && documentType !== 'auto') {
    formData.append('document_type', documentType)
  }

  return uploadFormDataWithProgress<IngestResponse>('/api/v1/ingest', formData, {
    headers: {
      'X-API-Key': apiKey,
    },
    onProgress,
    signal,
  })
}
