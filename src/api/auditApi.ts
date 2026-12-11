import { requestJson } from './client'
import type { AuditListParams, AuditListResponse, AuditRecord } from '@/types/api'

export function listAuditLogs(
  params: AuditListParams,
  apiKey: string,
  signal?: AbortSignal
): Promise<AuditListResponse> {
  return requestJson<AuditListResponse>('/api/v1/audit', {
    method: 'GET',
    query: {
      limit: params.limit ?? 50,
      offset: params.offset ?? 0,
      session_id: params.session_id?.trim() || undefined,
    },
    headers: {
      'X-API-Key': apiKey,
    },
    timeoutMs: 20_000,
    signal,
  })
}

export function getAuditRecord(
  recordId: number,
  apiKey: string,
  signal?: AbortSignal
): Promise<AuditRecord> {
  return requestJson<AuditRecord>(`/api/v1/audit/${recordId}`, {
    method: 'GET',
    headers: {
      'X-API-Key': apiKey,
    },
    timeoutMs: 20_000,
    signal,
  })
}
