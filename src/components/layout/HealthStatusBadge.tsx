import {
  AlertTriangleIcon,
  CheckCircle2Icon,
  RefreshCwIcon,
  WifiOffIcon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/ui/spinner'
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import type { BackendHealthStatus } from '@/hooks/useHealthCheck'

interface HealthStatusBadgeProps {
  status: BackendHealthStatus
  detail: string | null
  lastCheckedAt: string | null
  onRetry: () => void
}

export function HealthStatusBadge({
  status,
  detail,
  lastCheckedAt,
  onRetry,
}: HealthStatusBadgeProps) {
  const isChecking = status === 'checking'

  const statusConfig = {
    checking: {
      label: 'Checking backend...',
      variant: 'secondary' as const,
      description: 'Checking /api/v1/health and /api/v1/ready',
    },
    ready: {
      label: 'Backend Ready',
      variant: 'secondary' as const,
      description: 'API and audit database are ready.',
    },
    degraded: {
      label: 'Degraded (503)',
      variant: 'outline' as const,
      description: detail ?? 'Health check passed, but audit database is unavailable.',
    },
    offline: {
      label: 'Backend Offline',
      variant: 'destructive' as const,
      description: detail ?? 'Unable to reach the backend service.',
    },
  }[status]

  const renderIcon = () => {
    if (status === 'checking') {
      return <Spinner data-icon="inline-start" />
    }
    if (status === 'ready') {
      return <CheckCircle2Icon data-icon="inline-start" />
    }
    if (status === 'degraded') {
      return <AlertTriangleIcon data-icon="inline-start" />
    }
    return <WifiOffIcon data-icon="inline-start" />
  }

  return (
    <div className="flex items-center gap-1.5">
      <Tooltip>
        <TooltipTrigger asChild>
          <Badge variant={statusConfig.variant}>
            {renderIcon()}
            <span>{statusConfig.label}</span>
          </Badge>
        </TooltipTrigger>
        <TooltipContent side="bottom" className="max-w-xs">
          <div className="flex flex-col gap-1">
            <span>{statusConfig.description}</span>
            {lastCheckedAt && (
              <span className="text-xs opacity-80">
                Checked {new Date(lastCheckedAt).toLocaleTimeString()}
              </span>
            )}
          </div>
        </TooltipContent>
      </Tooltip>

      {(status === 'offline' || status === 'degraded') && (
        <Button
          variant="outline"
          size="xs"
          onClick={onRetry}
          disabled={isChecking}
          aria-label="Retry backend health check"
        >
          <RefreshCwIcon data-icon="inline-start" />
          Retry
        </Button>
      )}
    </div>
  )
}
