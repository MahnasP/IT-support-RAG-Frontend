import { useState } from 'react'
import {
  MessageSquareIcon,
  MoreHorizontalIcon,
  PencilIcon,
  PlusIcon,
  ShieldCheckIcon,
  Trash2Icon,
} from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Field, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuAction,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'
import type { ChatSession } from '@/types/chat'

interface AppSidebarProps {
  sessions: ChatSession[]
  activeSessionId: string
  onNewChat: () => void
  onSelectSession: (sessionId: string) => void
  onRenameSession: (sessionId: string, title: string) => void
  onDeleteSession: (sessionId: string) => void
}

export function AppSidebar({
  sessions,
  activeSessionId,
  onNewChat,
  onSelectSession,
  onRenameSession,
  onDeleteSession,
}: AppSidebarProps) {
  const [renamingSession, setRenamingSession] = useState<ChatSession | null>(null)
  const [draftTitle, setDraftTitle] = useState('')

  const handleOpenRename = (session: ChatSession) => {
    setRenamingSession(session)
    setDraftTitle(session.title)
  }

  const handleSaveRename = (event: React.FormEvent) => {
    event.preventDefault()
    if (!renamingSession || !draftTitle.trim()) {
      return
    }
    onRenameSession(renamingSession.sessionId, draftTitle.trim())
    setRenamingSession(null)
  }

  return (
    <>
      <Sidebar collapsible="icon">
        <SidebarHeader>
          <div className="flex items-center gap-2 px-1 py-1 group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:p-0">
            <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
              <ShieldCheckIcon />
            </div>
            <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-sm font-semibold">IT Support RAG</span>
              <span className="truncate text-xs text-muted-foreground">
                Agentic Assistant
              </span>
            </div>
          </div>

          <SidebarMenu>
            <SidebarMenuItem>
              <SidebarMenuButton
                variant="outline"
                tooltip="New Chat"
                onClick={onNewChat}
                className="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
              >
                <PlusIcon />
                <span className="group-data-[collapsible=icon]:hidden">New Chat</span>
              </SidebarMenuButton>
            </SidebarMenuItem>
          </SidebarMenu>
        </SidebarHeader>

        <SidebarContent>
          <SidebarGroup>
            <SidebarGroupLabel>Recent Conversations</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {sessions.map((session) => {
                  const isActive = session.sessionId === activeSessionId
                  return (
                    <SidebarMenuItem key={session.sessionId}>
                      <SidebarMenuButton
                        isActive={isActive}
                        tooltip={session.title}
                        onClick={() => onSelectSession(session.sessionId)}
                        className="group-data-[collapsible=icon]:justify-center group-data-[collapsible=icon]:gap-0"
                      >
                        <MessageSquareIcon />
                        <span className="group-data-[collapsible=icon]:hidden">{session.title}</span>
                      </SidebarMenuButton>

                      <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                          <SidebarMenuAction showOnHover aria-label={`Actions for ${session.title}`}>
                            <MoreHorizontalIcon />
                          </SidebarMenuAction>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent side="right" align="start">
                          <DropdownMenuGroup>
                            <DropdownMenuItem onClick={() => handleOpenRename(session)}>
                              <PencilIcon />
                              <span>Rename</span>
                            </DropdownMenuItem>
                            <DropdownMenuItem
                              variant="destructive"
                              onClick={() => onDeleteSession(session.sessionId)}
                            >
                              <Trash2Icon />
                              <span>Delete</span>
                            </DropdownMenuItem>
                          </DropdownMenuGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    </SidebarMenuItem>
                  )
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        </SidebarContent>

        <SidebarFooter className="group-data-[collapsible=icon]:hidden">
          <div className="flex flex-col gap-1 px-1 py-1">
            <span className="text-xs text-muted-foreground">Active Session ID</span>
            <Badge variant="outline" className="max-w-full justify-start font-mono text-xs">
              <span className="truncate">{activeSessionId}</span>
            </Badge>
          </div>
        </SidebarFooter>

        <SidebarRail />
      </Sidebar>

      <Dialog
        open={renamingSession !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRenamingSession(null)
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rename Conversation</DialogTitle>
            <DialogDescription>
              Update the local title for this support thread.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSaveRename} className="flex flex-col gap-4">
            <Field>
              <FieldLabel htmlFor="rename-thread-title">Title</FieldLabel>
              <Input
                id="rename-thread-title"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                maxLength={100}
                autoFocus
              />
            </Field>
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={() => setRenamingSession(null)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={!draftTitle.trim()}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  )
}
