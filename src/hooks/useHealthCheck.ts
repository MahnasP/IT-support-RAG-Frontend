import { useCallback, useEffect, useRef, useState } from 'react'
import { checkHealth, checkReadiness } from '@/api/healthApi'
import { ApiError } from '@/types/api'

export type BackendHealthStatus = 'checking' | 'ready' | 'degraded' | 'offline'

export interface UseHealthCheckResult {
  status: BackendHealthStatus
  detail: string | null
  lastCheckedAt: string | null
  retry: () => Promise<void>
}

export function useHealthCheck(): UseHealthCheckResult {
  const [status, setStatus] = useState<BackendHealthStatus>('checking')
  const [detail, setDetail] = useState<string | null>(null)
  const [lastCheckedAt, setLastCheckedAt] = useState<string | null>(null)
  const abortControllerRef = useRef<AbortController | null>(null)

  const executeProbe = useCallback(async (signal: AbortSignal) => {
    try {
      const health = await checkHealth(signal)
      if (health.status !== 'ok') {
        setStatus('offline')
        setDetail(`Unexpected health status: ${health.status}`)
        setLastCheckedAt(new Date().toISOString())
        return
      }

      try {
        const ready = await checkReadiness(signal)
        if (ready.status === 'ready') {
          setStatus('ready')
          setDetail(null)
        } else {
          setStatus('degraded')
          setDetail(`Backend reported status: ${ready.status}`)
        }
      } catch (readyError) {
        if (readyError instanceof ApiError && readyError.code === 'ABORTED') {
          return
        }
        if (readyError instanceof ApiError && readyError.status === 503) {
          setStatus('degraded')
          setDetail(readyError.message || 'Audit database unavailable (503).')
        } else if (readyError instanceof ApiError) {
          setStatus('degraded')
          setDetail(readyError.message)
        } else {
          setStatus('offline')
          setDetail('Readiness probe failed.')
        }
      }
      setLastCheckedAt(new Date().toISOString())
    } catch (healthError) {
      if (healthError instanceof ApiError && healthError.code === 'ABORTED') {
        return
      }
      setStatus('offline')
      setDetail(
        healthError instanceof ApiError
          ? healthError.message
          : 'Unable to connect to the backend service.'
      )
      setLastCheckedAt(new Date().toISOString())
    }
  }, [])

  const retry = useCallback(async () => {
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setStatus('checking')
    setDetail(null)
    await executeProbe(controller.signal)
  }, [executeProbe])

  useEffect(() => {
    const controller = new AbortController()
    abortControllerRef.current = controller
    void executeProbe(controller.signal)
    return () => {
      controller.abort()
    }
  }, [executeProbe])

  return {
    status,
    detail,
    lastCheckedAt,
    retry,
  }
}
