import { KeyRoundIcon, LockIcon } from 'lucide-react'

import { AuditLogView } from '@/components/admin/AuditLogView'
import { IngestView } from '@/components/admin/IngestView'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'

export type AdminTab = 'ingest' | 'audit'

interface AdminSheetProps {
  open: boolean
  activeTab: AdminTab
  selectedAuditId: number | null
  activeChatSessionId: string
  apiKey: string
  isUnlocked: boolean
  onOpenChange: (open: boolean) => void
  onTabChange: (tab: AdminTab) => void
  onSelectAuditId: (recordId: number | null) => void
  onRequestUnlock: (reason?: string) => void
  onLock: () => void
  onUnauthorized: (message?: string) => void
}

export function AdminSheet({
  open,
  activeTab,
  selectedAuditId,
  activeChatSessionId,
  apiKey,
  isUnlocked,
  onOpenChange,
  onTabChange,
  onSelectAuditId,
  onRequestUnlock,
  onLock,
  onUnauthorized,
}: AdminSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="right"
        className="flex w-full flex-col gap-4 overflow-y-auto sm:max-w-3xl lg:max-w-4xl"
      >
        <SheetHeader className="border-b pb-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pr-8">
            <div className="flex flex-col gap-0.5">
              <SheetTitle>Admin Workspace</SheetTitle>
              <SheetDescription>
                Manage knowledge base ingestion and inspect assistant execution audit logs.
              </SheetDescription>
            </div>

            <div className="flex items-center gap-2">
              <Badge variant={isUnlocked ? 'secondary' : 'outline'}>
                {isUnlocked ? 'Key Unlocked' : 'Locked'}
              </Badge>
              {isUnlocked ? (
                <Button type="button" variant="outline" size="xs" onClick={onLock}>
                  <LockIcon data-icon="inline-start" />
                  <span>Lock / Clear Key</span>
                </Button>
              ) : (
                <Button
                  type="button"
                  variant="default"
                  size="xs"
                  onClick={() => onRequestUnlock()}
                >
                  <KeyRoundIcon data-icon="inline-start" />
                  <span>Unlock</span>
                </Button>
              )}
            </div>
          </div>
        </SheetHeader>

        <div className="px-4 pb-6">
          <Tabs
            value={activeTab}
            onValueChange={(value) => {
              onTabChange(value as AdminTab)
              if (value !== 'audit') {
                onSelectAuditId(null)
              }
            }}
            className="flex flex-col gap-4"
          >
            <TabsList>
              <TabsTrigger value="ingest">Knowledge Base Ingestion</TabsTrigger>
              <TabsTrigger value="audit">Audit Logs</TabsTrigger>
            </TabsList>

            <TabsContent value="ingest">
              <IngestView
                apiKey={apiKey}
                isUnlocked={isUnlocked}
                onRequestUnlock={onRequestUnlock}
                onUnauthorized={onUnauthorized}
              />
            </TabsContent>

            <TabsContent value="audit">
              <AuditLogView
                apiKey={apiKey}
                isUnlocked={isUnlocked}
                activeChatSessionId={activeChatSessionId}
                selectedAuditId={selectedAuditId}
                onSelectAuditId={onSelectAuditId}
                onRequestUnlock={onRequestUnlock}
                onUnauthorized={onUnauthorized}
              />
            </TabsContent>
          </Tabs>
        </div>
      </SheetContent>
    </Sheet>
  )
}
