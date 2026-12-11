import { requestJson } from './client'
import type { HealthResponse, ReadyResponse } from '@/types/api'

export function checkHealth(signal?: AbortSignal): Promise<HealthResponse> {
  return requestJson<HealthResponse>('/api/v1/health', {
    method: 'GET',
    timeoutMs: 8_000,
    signal,
  })
}

export function checkReadiness(signal?: AbortSignal): Promise<ReadyResponse> {
  return requestJson<ReadyResponse>('/api/v1/ready', {
    method: 'GET',
    timeoutMs: 8_000,
    signal,
  })
}
