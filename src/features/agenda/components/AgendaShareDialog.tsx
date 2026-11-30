import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AgendaItem } from '@/api/agenda'
import { isApiError } from '@/api/errors'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  AGENDA_FORBIDDEN_UNSHARE_TEXT,
  agendaForbiddenText,
  isAgendaAuthor,
} from '../agendaShare'
import {
  useAgendaRecipientsQuery,
  useShareAgendaItemMutation,
  useUnshareAgendaItemMutation,
} from '../queries'

/**
 * «Compartir con…» (AP-10, AP-13): lista de dueños y administradores activos,
 * sin uno mismo. Los que ya lo tienen aparecen tildados. El autor puede
 * destildarlos para sacarlos; un destinatario solo suma (los ya compartidos
 * quedan deshabilitados). Es el mismo elemento, no una copia (AP-11).
 */
function AgendaShareDialog({
  item,
  open,
  onOpenChange,
}: {
  item: AgendaItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const { userId } = useAuth()
  const isAuthor = isAgendaAuthor(item, userId)
  const recipients = useAgendaRecipientsQuery(open)
  const share = useShareAgendaItemMutation()
  const unshare = useUnshareAgendaItemMutation()
  const initial = new Set(item.sharedWith.map((person) => person.id))
  const [checked, setChecked] = useState<Set<string> | null>(null)
  const current = checked ?? initial

  // Quien mira no se ofrece a sí mismo; un destinatario tampoco al autor, que ya lo tiene.
  const options = (recipients.data ?? []).filter(
    (person) => person.id !== userId && person.id !== item.ownerId,
  )
  const toAdd = [...current].filter((id) => !initial.has(id))
  const toRemove = isAuthor ? [...initial].filter((id) => !current.has(id)) : []
  const pending = share.isPending || unshare.isPending

  function toggle(id: string, value: boolean) {
    const next = new Set(current)
    if (value) {
      next.add(id)
    } else {
      next.delete(id)
    }
    setChecked(next)
  }

  function close(nextOpen: boolean) {
    if (!nextOpen) {
      setChecked(null)
    }
    onOpenChange(nextOpen)
  }

  async function save() {
    try {
      if (toAdd.length > 0) {
        await share.mutateAsync({ id: item.id, profileIds: toAdd })
      }
      for (const profileId of toRemove) {
        await unshare.mutateAsync({ id: item.id, profileId })
      }
      toast.success('Actualizamos con quiénes lo compartís.')
      close(false)
    } catch (error) {
      toast.error(
        agendaForbiddenText(error, AGENDA_FORBIDDEN_UNSHARE_TEXT) ??
          (isApiError(error) ? error.message : 'No pudimos compartirlo.'),
      )
    }
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Compartir con la agenda de…</DialogTitle>
          <DialogDescription>
            Es el mismo elemento, no una copia: lo que cambie cualquiera lo ven
            todos. Quien lo recibe puede editarlo y marcarlo como resuelto, pero
            solo vos podés eliminarlo del todo.
          </DialogDescription>
        </DialogHeader>
        {recipients.isLoading && (
          <p className="text-[13px] text-text-2">Cargando personas…</p>
        )}
        {recipients.isError && (
          <p role="alert" className="text-[13px] text-danger">
            No pudimos cargar la lista de personas.
          </p>
        )}
        {recipients.data && options.length === 0 && (
          <p className="text-[13px] text-text-2">
            No hay otros dueños o administradores activos.
          </p>
        )}
        <ul className="flex flex-col gap-2">
          {options.map((person) => {
            const id = `agenda-share-${item.id}-${person.id}`
            const already = initial.has(person.id)
            return (
              <li key={person.id} className="flex items-center gap-2">
                <Checkbox
                  id={id}
                  checked={current.has(person.id)}
                  disabled={!isAuthor && already}
                  onCheckedChange={(value) => toggle(person.id, value === true)}
                />
                <label htmlFor={id} className="text-[13px] text-text">
                  {person.name}
                </label>
              </li>
            )
          })}
        </ul>
        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => close(false)}>
            Cancelar
          </Button>
          <Button
            type="button"
            loading={pending}
            disabled={toAdd.length === 0 && toRemove.length === 0}
            onClick={() => void save()}
          >
            Guardar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { AgendaShareDialog }
