import { useCallback, useEffect, useRef, useState } from 'react'

export interface UseRateLimitCooldownResult {
  isCoolingDown: boolean
  remainingSeconds: number
  triggerCooldown: (seconds: number) => void
  resetCooldown: () => void
}

export function useRateLimitCooldown(): UseRateLimitCooldownResult {
  const [remainingSeconds, setRemainingSeconds] = useState(0)
  const deadlineMsRef = useRef<number | null>(null)

  const clearTimerState = useCallback(() => {
    deadlineMsRef.current = null
    setRemainingSeconds(0)
  }, [])

  const triggerCooldown = useCallback((seconds: number) => {
    const safeSeconds = Number.isFinite(seconds) && seconds > 0 ? Math.ceil(seconds) : 60
    deadlineMsRef.current = Date.now() + safeSeconds * 1000
    setRemainingSeconds(safeSeconds)
  }, [])

  useEffect(() => {
    if (remainingSeconds <= 0 || deadlineMsRef.current === null) {
      return
    }

    const tick = () => {
      if (deadlineMsRef.current === null) {
        return
      }
      const diffMs = deadlineMsRef.current - Date.now()
      if (diffMs <= 0) {
        clearTimerState()
      } else {
        setRemainingSeconds(Math.ceil(diffMs / 1000))
      }
    }

    const intervalId = window.setInterval(tick, 250)
    return () => window.clearInterval(intervalId)
  }, [remainingSeconds, clearTimerState])

  return {
    isCoolingDown: remainingSeconds > 0,
    remainingSeconds,
    triggerCooldown,
    resetCooldown: clearTimerState,
  }
}
