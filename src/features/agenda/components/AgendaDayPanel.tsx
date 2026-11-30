import { useMemo } from 'react'
import { Skeleton } from '@/components/ui/skeleton'
import { useHolidaysQuery } from '@/features/settings/queries'
import { groupEventsByDay, monthStartIso } from '../agendaMonth'
import { useAgendaItemsQuery } from '../queries'
import type { AgendaSuggestions } from '../useAgendaSuggestions'
import { AgendaDayContent } from './AgendaDayContent'
import { AgendaDayPicker } from './AgendaDayPicker'

interface AgendaDayPanelProps {
  /** Día mostrado (`YYYY-MM-DD`). */
  date: string
  /** Hoy (`YYYY-MM-DD`). */
  today: string
  onDateChange: (date: string) => void
  suggestions: AgendaSuggestions
}

/**
 * Contenido del panel «Detalle de jornada» (P38, AH-05, AH-06): el selector de
 * fechas y lo mismo que el popup del día. Es independiente del mes del
 * calendario: si su día cae en otro mes, carga los eventos y los feriados de
 * ese mes y de ese año.
 */
function AgendaDayPanel({
  date,
  today,
  onDateChange,
  suggestions,
}: AgendaDayPanelProps) {
  const month = monthStartIso(
    Number(date.slice(0, 4)),
    Number(date.slice(5, 7)),
  )
  const itemsQuery = useAgendaItemsQuery(month)
  const holidaysQuery = useHolidaysQuery(Number(date.slice(0, 4)))

  const events = useMemo(
    () => groupEventsByDay(itemsQuery.data ?? []).get(date) ?? [],
    [itemsQuery.data, date],
  )
  const holidayName = useMemo(() => {
    const holiday = (holidaysQuery.data ?? []).find(
      (row) => row.holidayDate === date && !row.deletedAt,
    )
    return holiday ? (holiday.name ?? 'Feriado') : null
  }, [holidaysQuery.data, date])

  return (
    <div className="flex flex-col gap-3">
      <AgendaDayPicker
        date={date}
        today={today}
        onChange={onDateChange}
        showLabel={false}
      />
      {itemsQuery.isError ? (
        <p role="alert" className="text-[13px] text-danger">
          No pudimos cargar los eventos del día.
        </p>
      ) : itemsQuery.isLoading ? (
        <Skeleton className="h-24" />
      ) : (
        <AgendaDayContent
          key={date}
          variant="panel"
          date={date}
          events={events}
          holidayName={holidayName}
          suggestions={suggestions}
        />
      )}
    </div>
  )
}

export { AgendaDayPanel }
