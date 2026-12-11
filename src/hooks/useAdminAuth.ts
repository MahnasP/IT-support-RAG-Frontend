import { useCallback, useState } from 'react'

const ADMIN_KEY_STORAGE_KEY = 'it_rag_admin_api_key'

function readStoredKey(): string {
  try {
    return window.sessionStorage.getItem(ADMIN_KEY_STORAGE_KEY) ?? ''
  } catch {
    return ''
  }
}

function writeStoredKey(key: string): void {
  try {
    if (key) {
      window.sessionStorage.setItem(ADMIN_KEY_STORAGE_KEY, key)
    } else {
      window.sessionStorage.removeItem(ADMIN_KEY_STORAGE_KEY)
    }
  } catch {
    // Ignore storage errors in restricted environments
  }
}

export interface UseAdminAuthResult {
  apiKey: string
  isUnlocked: boolean
  isPromptOpen: boolean
  promptReason: string | null
  unlock: (nextKey: string) => void
  lock: () => void
  openPrompt: (reason?: string) => void
  closePrompt: () => void
  handleUnauthorized: (message?: string) => void
}

export function useAdminAuth(): UseAdminAuthResult {
  const [apiKey, setApiKey] = useState<string>(() => readStoredKey())
  const [isPromptOpen, setIsPromptOpen] = useState(false)
  const [promptReason, setPromptReason] = useState<string | null>(null)

  const unlock = useCallback((nextKey: string) => {
    const trimmed = nextKey.trim()
    if (!trimmed) {
      return
    }
    writeStoredKey(trimmed)
    setApiKey(trimmed)
    setPromptReason(null)
    setIsPromptOpen(false)
  }, [])

  const lock = useCallback(() => {
    writeStoredKey('')
    setApiKey('')
    setPromptReason(null)
  }, [])

  const openPrompt = useCallback((reason?: string) => {
    setPromptReason(reason ?? null)
    setIsPromptOpen(true)
  }, [])

  const closePrompt = useCallback(() => {
    setIsPromptOpen(false)
    setPromptReason(null)
  }, [])

  const handleUnauthorized = useCallback((message?: string) => {
    writeStoredKey('')
    setApiKey('')
    setPromptReason(
      message ??
        'Admin API key is missing, expired, or rejected (401). Please enter a valid X-API-Key.'
    )
    setIsPromptOpen(true)
  }, [])

  return {
    apiKey,
    isUnlocked: apiKey.length > 0,
    isPromptOpen,
    promptReason,
    unlock,
    lock,
    openPrompt,
    closePrompt,
    handleUnauthorized,
  }
}
