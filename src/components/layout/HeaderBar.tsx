import { ShieldIcon } from 'lucide-react'

import { HealthStatusBadge } from '@/components/layout/HealthStatusBadge'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Separator } from '@/components/ui/separator'
import { SidebarTrigger } from '@/components/ui/sidebar'
import type { BackendHealthStatus } from '@/hooks/useHealthCheck'

interface HeaderBarProps {
  healthStatus: BackendHealthStatus
  healthDetail: string | null
  lastCheckedAt: string | null
  onRetryHealth: () => void
  isAdminUnlocked: boolean
  onOpenAdmin: () => void
}

export function HeaderBar({
  healthStatus,
  healthDetail,
  lastCheckedAt,
  onRetryHealth,
  isAdminUnlocked,
  onOpenAdmin,
}: HeaderBarProps) {
  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-2 border-b px-4">
      <div className="flex min-w-0 items-center gap-2">
        <SidebarTrigger />
        <Separator orientation="vertical" className="hidden h-4 sm:block" />
        <div className="hidden min-w-0 flex-col sm:flex">
          <h1 className="truncate text-sm font-semibold">
            Enterprise IT Support Assistant
          </h1>
          <span className="truncate text-xs text-muted-foreground">
            Grounded internal IT knowledge, web fallback & policy guardrails
          </span>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <HealthStatusBadge
          status={healthStatus}
          detail={healthDetail}
          lastCheckedAt={lastCheckedAt}
          onRetry={onRetryHealth}
        />

        <ThemeToggle />

        <Button
          variant="outline"
          size="sm"
          onClick={onOpenAdmin}
          aria-label="Open Admin Panel"
        >
          <ShieldIcon data-icon="inline-start" />
          <span className="hidden sm:inline">Admin</span>
          <Badge variant={isAdminUnlocked ? 'secondary' : 'outline'}>
            {isAdminUnlocked ? 'Unlocked' : 'Locked'}
          </Badge>
        </Button>
      </div>
    </header>
  )
}
