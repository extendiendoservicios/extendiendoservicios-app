import { Repeat } from 'lucide-react'
import type { AgendaItem } from '@/api/agenda'
import { seriesSummaryText } from '../agendaSeries'
import { useAgendaSeriesQuery } from '../queries'

/**
 * Indicador discreto de que el evento se repite (P45, D-15), con el resumen de
 * la regla: «Se repite los lunes y jueves, sin fecha de fin». Se muestra solo si
 * el evento pertenece a una serie; mientras llega el resumen dice «Se repite».
 */
function AgendaSeriesInfo({ item }: { item: Pick<AgendaItem, 'seriesId'> }) {
  return item.seriesId ? <SeriesInfoText seriesId={item.seriesId} /> : null
}

function SeriesInfoText({ seriesId }: { seriesId: string }) {
  const series = useAgendaSeriesQuery(seriesId)
  return (
    <p
      data-testid="agenda-series-info"
      className="flex items-center gap-1 text-[12px] text-text-3"
    >
      <Repeat aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{series.data ? seriesSummaryText(series.data) : 'Se repite'}</span>
    </p>
  )
}

export { AgendaSeriesInfo }
