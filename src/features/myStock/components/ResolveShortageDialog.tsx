import { useState } from 'react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Textarea } from '@/components/ui/textarea'
import { RESOLVE_NOTE_MAX, RESOLVE_NOTE_SUGGESTIONS } from '../logic'

/**
 * Resolver un aviso de faltante (D-20): nota obligatoria, con sugerencias
 * rápidas que la completan. No llama a la API: `onConfirm` recibe la nota ya
 * recortada y quien lo usa decide cuándo cerrar (si falla, queda abierto con
 * el error). Cada vez que se abre arranca en blanco.
 */
export function ResolveShortageDialog({
  open,
  onOpenChange,
  title,
  isLoading = false,
  online = true,
  error,
  onConfirm,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Qué se está resolviendo: «Lavandina · 1 L» o el texto libre. */
  title: string
  isLoading?: boolean
  online?: boolean
  error?: string | null
  onConfirm: (note: string) => void
}) {
  const [note, setNote] = useState('')
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setNote('')
  }

  const trimmed = note.trim()
  const disabled = trimmed === '' || isLoading || !online

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Resolver aviso</DialogTitle>
          <DialogDescription>{title}</DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap gap-2">
            {RESOLVE_NOTE_SUGGESTIONS.map((suggestion) => (
              <Button
                key={suggestion}
                type="button"
                size="md"
                variant="ghost"
                className="min-h-11"
                disabled={isLoading}
                onClick={() => setNote(suggestion)}
              >
                {suggestion}
              </Button>
            ))}
          </div>
          <Textarea
            mobile
            rows={3}
            value={note}
            onChange={(event) => setNote(event.target.value)}
            placeholder="Nota obligatoria: qué se hizo con el aviso"
            aria-label="Nota de resolución"
            maxLength={RESOLVE_NOTE_MAX}
            disabled={isLoading}
          />
          {error && (
            <Alert variant="crit">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}
        </div>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            className="min-h-11"
            disabled={isLoading}
            onClick={() => onOpenChange(false)}
          >
            Cancelar
          </Button>
          <Button
            type="button"
            className="min-h-11"
            loading={isLoading}
            disabled={disabled}
            onClick={() => onConfirm(trimmed)}
          >
            Resolver
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
