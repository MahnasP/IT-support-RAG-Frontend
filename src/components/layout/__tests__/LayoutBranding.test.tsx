import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { AppSidebar } from '@/components/layout/AppSidebar'
import { HeaderBar } from '@/components/layout/HeaderBar'
import { ThemeProvider } from '@/components/layout/ThemeProvider'
import { SidebarProvider } from '@/components/ui/sidebar'
import { TooltipProvider } from '@/components/ui/tooltip'

describe('Layout branding & mobile header', () => {
  it('hides header title and divider on mobile screens', () => {
    render(
      <ThemeProvider>
        <TooltipProvider>
          <SidebarProvider>
            <HeaderBar
              healthStatus="ready"
              healthDetail={null}
              lastCheckedAt={null}
              onRetryHealth={vi.fn()}
              isAdminUnlocked={false}
              onOpenAdmin={vi.fn()}
            />
          </SidebarProvider>
        </TooltipProvider>
      </ThemeProvider>
    )

    const heading = screen.getByRole('heading', {
      name: /Enterprise IT Support Assistant/i,
    })
    const titleContainer = heading.parentElement
    expect(titleContainer).toHaveClass('hidden', 'sm:flex')

    const divider = titleContainer?.previousElementSibling
    expect(divider).toHaveClass('hidden', 'sm:block')
  })

  it('renders sidebar branding without RAG', () => {
    render(
      <TooltipProvider>
        <SidebarProvider>
          <AppSidebar
            sessions={[
              {
                sessionId: 'it-test-1',
                title: 'New Chat',
                createdAt: '2026-12-11T10:00:00.000Z',
                updatedAt: '2026-12-11T10:00:00.000Z',
                messages: [],
              },
            ]}
            activeSessionId="it-test-1"
            onNewChat={vi.fn()}
            onSelectSession={vi.fn()}
            onRenameSession={vi.fn()}
            onDeleteSession={vi.fn()}
          />
        </SidebarProvider>
      </TooltipProvider>
    )

    expect(screen.getByText('IT Support')).toBeInTheDocument()
    expect(screen.getByText('Agentic Assistant')).toBeInTheDocument()
    expect(screen.queryByText(/\bRAG\b/i)).not.toBeInTheDocument()
  })
})
