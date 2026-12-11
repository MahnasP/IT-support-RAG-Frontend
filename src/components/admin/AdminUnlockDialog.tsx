import { useState } from 'react'
import { KeyRoundIcon, ShieldAlertIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

interface AdminUnlockDialogProps {
  open: boolean
  reason: string | null
  onClose: () => void
  onUnlock: (apiKey: string) => void
}

function AdminUnlockForm({
  reason,
  onClose,
  onUnlock,
}: Omit<AdminUnlockDialogProps, 'open'>) {
  const [keyInput, setKeyInput] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault()
    const trimmed = keyInput.trim()
    if (!trimmed) {
      setError('Enter your admin X-API-Key to unlock admin actions.')
      return
    }
    onUnlock(trimmed)
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-4">
      {reason && (
        <Alert variant="destructive">
          <ShieldAlertIcon />
          <AlertTitle>Authentication required</AlertTitle>
          <AlertDescription>{reason}</AlertDescription>
        </Alert>
      )}

      <FieldGroup>
        <Field data-invalid={error ? true : undefined}>
          <FieldLabel htmlFor="admin-api-key-input">Admin API Key</FieldLabel>
          <Input
            id="admin-api-key-input"
            type="password"
            autoComplete="off"
            placeholder="Paste X-API-Key..."
            value={keyInput}
            onChange={(e) => {
              setKeyInput(e.target.value)
              if (error) {
                setError(null)
              }
            }}
            aria-invalid={error ? true : undefined}
            autoFocus
          />
          <FieldDescription>
            Required for document ingestion and audit log inspection.
          </FieldDescription>
          {error && <FieldError>{error}</FieldError>}
        </Field>
      </FieldGroup>

      <DialogFooter>
        <Button type="button" variant="outline" onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit">
          <KeyRoundIcon data-icon="inline-start" />
          <span>Unlock</span>
        </Button>
      </DialogFooter>
    </form>
  )
}

export function AdminUnlockDialog({
  open,
  reason,
  onClose,
  onUnlock,
}: AdminUnlockDialogProps) {
  return (
    <Dialog
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) {
          onClose()
        }
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Unlock Admin Access</DialogTitle>
          <DialogDescription>
            Enter the server admin API key (X-API-Key). It is stored only in your
            browser tab&apos;s sessionStorage and cleared when locked or closed.
          </DialogDescription>
        </DialogHeader>

        {open && (
          <AdminUnlockForm
            reason={reason}
            onClose={onClose}
            onUnlock={onUnlock}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}
