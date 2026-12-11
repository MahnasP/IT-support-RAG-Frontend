import { useEffect, useState } from 'react'
import type { AgentStatusStep } from '@/types/chat'

const DEFAULT_WORKING_STEPS: AgentStatusStep[] = [
  { node: 'understand', label: 'Understanding your question...' },
  { node: 'retrieve_kb', label: 'Searching IT knowledge base...' },
  { node: 'guardrail', label: 'Checking policy & safety rules...' },
  { node: 'generate', label: 'Drafting answer...' },
]

export function useAgentStatusAdapter(
  isWorking: boolean,
  liveStreamStatus: AgentStatusStep | null
): AgentStatusStep | null {
  const [tick, setTick] = useState(0)

  useEffect(() => {
    if (!isWorking || liveStreamStatus) {
      return
    }

    const startTime = Date.now()
    const intervalId = window.setInterval(() => {
      const elapsedSteps = Math.floor((Date.now() - startTime) / 1700)
      setTick(Math.min(elapsedSteps, DEFAULT_WORKING_STEPS.length - 1))
    }, 500)

    return () => {
      window.clearInterval(intervalId)
    }
  }, [isWorking, liveStreamStatus])

  if (!isWorking) {
    return null
  }

  if (liveStreamStatus) {
    return liveStreamStatus
  }

  return DEFAULT_WORKING_STEPS[tick] ?? DEFAULT_WORKING_STEPS[0]
}
