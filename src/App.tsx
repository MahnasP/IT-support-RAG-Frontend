import { useState } from 'react'

import { AdminSheet, type AdminTab } from '@/components/admin/AdminSheet'
import { AdminUnlockDialog } from '@/components/admin/AdminUnlockDialog'
import { ChatWorkspace } from '@/components/chat/ChatWorkspace'
import { AppSidebar } from '@/components/layout/AppSidebar'
import { HeaderBar } from '@/components/layout/HeaderBar'
import { ThemeProvider } from '@/components/layout/ThemeProvider'
import { SidebarInset, SidebarProvider } from '@/components/ui/sidebar'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
import { useAdminAuth } from '@/hooks/useAdminAuth'
import { useChatSession } from '@/hooks/useChatSession'
import { useHealthCheck } from '@/hooks/useHealthCheck'

export function AppShell() {
  const health = useHealthCheck()
  const adminAuth = useAdminAuth()
  const chat = useChatSession()

  const [isAdminOpen, setIsAdminOpen] = useState(false)
  const [adminTab, setAdminTab] = useState<AdminTab>('ingest')
  const [selectedAuditId, setSelectedAuditId] = useState<number | null>(null)

  const handleOpenAdmin = () => {
    setIsAdminOpen(true)
  }

  const handleInspectAudit = (auditId: number) => {
    setSelectedAuditId(auditId)
    setAdminTab('audit')
    setIsAdminOpen(true)
    if (!adminAuth.isUnlocked) {
      adminAuth.openPrompt(
        `Enter your Admin API key to inspect Audit Record #${auditId}.`
      )
    }
  }

  return (
    <SidebarProvider>
      <AppSidebar
        sessions={chat.sessions}
        activeSessionId={chat.activeSession.sessionId}
        onNewChat={chat.createNewChat}
        onSelectSession={chat.selectSession}
        onRenameSession={chat.renameSession}
        onDeleteSession={(sessionId) => {
          void chat.deleteSession(sessionId)
        }}
      />

      <SidebarInset className="flex h-svh flex-col overflow-hidden">
        <HeaderBar
          healthStatus={health.status}
          healthDetail={health.detail}
          lastCheckedAt={health.lastCheckedAt}
          onRetryHealth={() => {
            void health.retry()
          }}
          isAdminUnlocked={adminAuth.isUnlocked}
          onOpenAdmin={handleOpenAdmin}
        />

        <ChatWorkspace
          sessionId={chat.activeSession.sessionId}
          messages={chat.messages}
          isSending={chat.isSending}
          workingStatus={chat.workingStatus}
          isCoolingDown={chat.isCoolingDown}
          cooldownSeconds={chat.cooldownSeconds}
          onSendMessage={chat.sendMessage}
          onInspectAudit={handleInspectAudit}
          onSubmitFeedback={chat.submitMessageFeedback}
        />
      </SidebarInset>

      <AdminSheet
        open={isAdminOpen}
        activeTab={adminTab}
        selectedAuditId={selectedAuditId}
        activeChatSessionId={chat.activeSession.sessionId}
        apiKey={adminAuth.apiKey}
        isUnlocked={adminAuth.isUnlocked}
        onOpenChange={setIsAdminOpen}
        onTabChange={setAdminTab}
        onSelectAuditId={setSelectedAuditId}
        onRequestUnlock={adminAuth.openPrompt}
        onLock={adminAuth.lock}
        onUnauthorized={adminAuth.handleUnauthorized}
      />

      <AdminUnlockDialog
        open={adminAuth.isPromptOpen}
        reason={adminAuth.promptReason}
        onClose={adminAuth.closePrompt}
        onUnlock={adminAuth.unlock}
      />
    </SidebarProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <TooltipProvider>
        <AppShell />
        <Toaster />
      </TooltipProvider>
    </ThemeProvider>
  )
}
