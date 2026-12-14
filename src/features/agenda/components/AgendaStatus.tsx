import { CircleCheck, CircleX, ListChecks } from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import type { AgendaItem, AgendaStatus } from '@/api/agenda'
import { agendaNoteErrorText, NOTE_ERROR_STATUS } from '../agendaNotes'
import { AGENDA_STATUSES, AGENDA_STATUS_LABELS } from '../agendaStatus'
import { useSetAgendaItemStatusMutation } from '../queries'

/**
 * Tilde verde (resuelto) o cruz roja (cancelado) al principio del renglón o del
 * bloque (D-08). Con el elemento pendiente no dibuja nada. Lleva texto
 * accesible.
 */
function AgendaStatusIcon({
  status,
  className,
  decorative = false,
}: {
  status: AgendaStatus
  className?: string
  /** Dentro de un botón que ya tiene su nombre: sin texto accesible propio. */
  decorative?: boolean
}) {
  if (status === 'pending') {
    return null
  }
  const Icon = status === 'done' ? CircleCheck : CircleX
  return (
    <Icon
      {...(decorative
        ? { 'aria-hidden': true }
        : { role: 'img', 'aria-label': AGENDA_STATUS_LABELS[status] })}
      data-testid={`agenda-status-${status}`}
      className={cn(
        'size-4 shrink-0',
        status === 'done' ? 'text-success' : 'text-danger',
        className,
      )}
    />
  )
}

/** Cambia el estado con `set_agenda_item_status`; los errores salen en un toast. */
function useChangeAgendaStatus(item: AgendaItem) {
  const mutation = useSetAgendaItemStatusMutation()
  return {
    pending: mutation.isPending,
    change: (status: AgendaStatus) => {
      if (status === item.status) {
        return
      }
      mutation.mutate(
        { id: item.id, status },
        {
          onError: (error) =>
            toast.error(agendaNoteErrorText(error, NOTE_ERROR_STATUS)),
        },
      )
    },
  }
}

function StatusItems({
  item,
  onChange,
}: {
  item: AgendaItem
  onChange: (status: AgendaStatus) => void
}) {
  return (
    <DropdownMenuRadioGroup
      value={item.status}
      onValueChange={(value) => onChange(value as AgendaStatus)}
    >
      {AGENDA_STATUSES.map((status) => (
        <DropdownMenuRadioItem key={status} value={status}>
          {status === 'done' && (
            <CircleCheck aria-hidden="true" className="text-success" />
          )}
          {status === 'cancelled' && (
            <CircleX aria-hidden="true" className="text-danger" />
          )}
          {AGENDA_STATUS_LABELS[status]}
        </DropdownMenuRadioItem>
      ))}
    </DropdownMenuRadioGroup>
  )
}

/**
 * Menú chico con Pendiente / Resuelto / Cancelado (D-07). Reemplaza al botón
 * «Resuelto»: el botón muestra el estado actual.
 */
function AgendaStatusMenu({
  item,
  compact = false,
}: {
  item: AgendaItem
  /** Sin texto del estado (renglón de notas, donde el lugar es poco). */
  compact?: boolean
}) {
  const { change, pending } = useChangeAgendaStatus(item)
  const label = `Estado: ${AGENDA_STATUS_LABELS[item.status]}`
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label={label}
          disabled={pending}
          className="h-8 gap-1 px-2.5"
        >
          {item.status === 'pending' ? (
            <ListChecks aria-hidden="true" />
          ) : (
            <AgendaStatusIcon status={item.status} decorative />
          )}
          {!compact && AGENDA_STATUS_LABELS[item.status]}
          {compact && <span className="sr-only">{label}</span>}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <StatusItems item={item} onChange={change} />
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

/** Submenú «Estado» para el menú ⋮ de un evento. */
function AgendaStatusSubmenu({ item }: { item: AgendaItem }) {
  const { change } = useChangeAgendaStatus(item)
  return (
    <DropdownMenuSub>
      <DropdownMenuSubTrigger>
        <ListChecks />
        Estado: {AGENDA_STATUS_LABELS[item.status]}
      </DropdownMenuSubTrigger>
      <DropdownMenuSubContent>
        <StatusItems item={item} onChange={change} />
      </DropdownMenuSubContent>
    </DropdownMenuSub>
  )
}

export {
  AgendaStatusIcon,
  AgendaStatusMenu,
  AgendaStatusSubmenu,
  useChangeAgendaStatus,
}
