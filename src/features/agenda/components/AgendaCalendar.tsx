import { Users } from 'lucide-react'
import { cn } from 'cn'
import type { AgendaItem } from '@/api/agenda'
import { useAuth } from '@/features/auth/AuthProvider'
import { agendaBlockStyle } from '../agendaColors'
import { agendaStatusTextClass } from '../agendaStatus'
import { AgendaStatusIcon } from './AgendaStatus'
import { sharedIndicatorText } from '../agendaShare'
import { eventSummary, type AgendaGridWeek } from '../agendaMonth'

export const WEEKDAY_LABELS = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const

interface AgendaCalendarProps {
  weeks: AgendaGridWeek[]
  /** Hoy (`YYYY-MM-DD`), para resaltar el número. */
  today: string
  onOpenDay: (date: string) => void
  /** Día mostrado en el panel «Detalle de jornada» (P38): queda marcado. */
  selectedDate?: string | null
}

/** Un evento como bloquecito de la celda, con su borde y relleno (AG-04). */
function EventBlock({ item }: { item: AgendaItem }) {
  const { userId } = useAuth()
  const shared = sharedIndicatorText(item, userId)
  const summary = eventSummary(item)
  return (
    <span
      className={cn(
        'block truncate rounded-sm border border-border bg-bg px-1.5 py-0.5 text-[11px] leading-snug',
        agendaStatusTextClass(item.status),
      )}
      style={agendaBlockStyle(item.borderColor, item.fillColor)}
      title={shared ? `${summary} (${shared})` : summary}
    >
      <AgendaStatusIcon
        status={item.status}
        className="mr-1 inline size-3 align-[-1px]"
      />
      {shared && (
        <Users
          aria-label={shared}
          role="img"
          className="mr-1 inline size-3 align-[-1px] text-text-2"
        />
      )}
      {summary || 'Evento'}
    </span>
  )
}

/**
 * Calendario mensual de lunes a domingo (AG-04). El número de día es
 * automático, los feriados van en rojo, los días de otros meses atenuados y
 * cada celda muestra sus eventos como bloques con «+N» si no entran. Tocar
 * una celda abre el popup del día.
 */
function AgendaCalendar({
  weeks,
  today,
  onOpenDay,
  selectedDate = null,
}: AgendaCalendarProps) {
  return (
    <div
      role="grid"
      aria-label="Calendario del mes"
      className="overflow-hidden rounded-lg border border-border bg-surface"
    >
      <div role="row" className="grid grid-cols-7 border-b border-border bg-bg">
        {WEEKDAY_LABELS.map((label) => (
          <div
            key={label}
            role="columnheader"
            className="px-2 py-1.5 text-center text-[11px] font-semibold text-text-2"
          >
            {label}
          </div>
        ))}
      </div>
      {weeks.map((week) => (
        <div
          key={week[0]?.date}
          role="row"
          className="grid grid-cols-7 border-b border-border last:border-b-0"
        >
          {week.map((day) => (
            <button
              key={day.date}
              type="button"
              role="gridcell"
              aria-selected={day.date === selectedDate}
              onClick={() => onOpenDay(day.date)}
              aria-label={`${day.dayNumber}${day.holidayName ? `, feriado: ${day.holidayName}` : ''}, ${day.events.length} ${day.events.length === 1 ? 'evento' : 'eventos'}`}
              className={cn(
                'flex min-h-24 flex-col items-stretch gap-1 border-r border-border p-1.5 text-left outline-none last:border-r-0 hover:bg-bg focus-visible:ring-3 focus-visible:ring-ring',
                !day.isCurrentMonth && 'bg-bg/60 opacity-50',
                day.date === selectedDate && 'ring-2 ring-primary ring-inset',
              )}
            >
              <span
                className={cn(
                  'text-[12px] font-semibold',
                  day.isHoliday ? 'text-danger' : 'text-text',
                  day.date === today &&
                    'inline-flex size-5 items-center justify-center self-start rounded-full bg-primary text-white',
                )}
                title={day.holidayName ?? undefined}
              >
                {day.dayNumber}
              </span>
              {day.shownEvents.map((event) => (
                <EventBlock key={event.id} item={event} />
              ))}
              {day.hiddenCount > 0 && (
                <span className="text-[11px] font-semibold text-text-2">
                  +{day.hiddenCount}
                </span>
              )}
            </button>
          ))}
        </div>
      ))}
    </div>
  )
}

export { AgendaCalendar, EventBlock }
