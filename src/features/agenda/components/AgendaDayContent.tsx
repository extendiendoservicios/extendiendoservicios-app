import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AgendaItem } from '@/api/agenda'
import { formatDateOnly } from '@/features/settings/dateOnly'
import type { AgendaSuggestions } from '../useAgendaSuggestions'
import { AgendaEventEditor } from './AgendaEventEditor'
import { AgendaEventReadCard } from './AgendaEventReadCard'

/**
 * Contenido de un día de la Agenda (AG-04, P38 AH-05): los eventos en
 * lectura con su menú ⋮, el formulario al editar y «Agregar evento». Lo usan
 * el popup del día y el panel «Detalle de jornada».
 */
function AgendaDayContent({
  date,
  events,
  holidayName,
  suggestions,
  variant = 'dialog',
}: {
  date: string
  events: AgendaItem[]
  holidayName?: string | null
  suggestions: AgendaSuggestions
  /** `dialog` dentro del popup (título de diálogo) o `panel` en el Detalle de jornada. */
  variant?: 'dialog' | 'panel'
}) {
  // En el popup, sin eventos el formulario de alta ya viene abierto; en el
  // panel no se abre solo (AH-10c). Los eventos se ven en lectura y solo uno a
  // la vez pasa al formulario (AG-30).
  const [editing, setEditing] = useState<string | null>(
    events.length === 0 && variant === 'dialog' ? 'new' : null,
  )

  const summary = `${holidayName ? `Feriado: ${holidayName}. ` : ''}${
    events.length === 0
      ? 'No hay eventos este día.'
      : `${events.length} ${events.length === 1 ? 'evento' : 'eventos'}.`
  }`

  return (
    <>
      {variant === 'dialog' ? (
        <DialogHeader>
          <DialogTitle className="capitalize">
            {formatDateOnly(date)}
          </DialogTitle>
          <DialogDescription>{summary}</DialogDescription>
        </DialogHeader>
      ) : (
        <header className="flex flex-col gap-1">
          <h3 className="text-[15px] font-semibold text-text capitalize">
            {formatDateOnly(date)}
          </h3>
          <p className="text-[13px] text-text-2">{summary}</p>
        </header>
      )}
      <div className="flex flex-col gap-3">
        {events.length === 0 && editing !== 'new' && (
          <p className="text-[13px] text-text-3">No hay eventos este día</p>
        )}
        {events.map((event) =>
          editing === event.id ? (
            <AgendaEventEditor
              key={event.id}
              item={event}
              defaultDay={date}
              suggestions={suggestions}
              onSaved={() => setEditing(null)}
              onCancelEdit={() => setEditing(null)}
            />
          ) : (
            <AgendaEventReadCard
              key={event.id}
              item={event}
              onEdit={() => setEditing(event.id)}
            />
          ),
        )}
        {editing === 'new' ? (
          <AgendaEventEditor
            item={null}
            defaultDay={date}
            suggestions={suggestions}
            onSaved={() => setEditing(null)}
            onCancelNew={() => setEditing(null)}
          />
        ) : (
          <Button
            type="button"
            variant="ghost"
            icon={Plus}
            className="self-start"
            onClick={() => setEditing('new')}
          >
            Agregar evento
          </Button>
        )}
      </div>
    </>
  )
}

export { AgendaDayContent }
