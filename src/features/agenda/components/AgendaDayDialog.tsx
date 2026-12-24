import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { AgendaItem } from '@/api/agenda'
import type { AgendaSuggestions } from '../useAgendaSuggestions'
import { AgendaDayContent } from './AgendaDayContent'

interface AgendaDayDialogProps {
  /** Día abierto (`YYYY-MM-DD`) o `null` si está cerrado. */
  date: string | null
  /** Eventos de ese día. */
  events: AgendaItem[]
  holidayName?: string | null
  suggestions: AgendaSuggestions
  onOpenChange: (open: boolean) => void
}

/**
 * Popup de un día (AG-04): los eventos del día, cada uno en lectura (con
 * menú ⋮ y edición en formulario), con «Agregar evento». En celular ocupa casi toda la pantalla.
 */
function AgendaDayDialog({
  date,
  events,
  holidayName,
  suggestions,
  onOpenChange,
}: AgendaDayDialogProps) {
  return (
    <Dialog open={date !== null} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-2xl">
        {date && (
          <AgendaDayContent
            key={date}
            date={date}
            events={events}
            holidayName={holidayName}
            suggestions={suggestions}
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

export { AgendaDayDialog }
