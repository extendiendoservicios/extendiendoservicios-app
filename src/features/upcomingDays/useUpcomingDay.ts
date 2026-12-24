import { useState } from 'react'
import { useSearchParamState } from '@/hooks/useSearchParamState'
import { isSelectable, monthOf, monthRange, upcomingBounds } from './dates'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * Estado del minicalendario de «Próximos días» (P32, D-05): el día elegido
 * (abre en mañana), el mes que se ve y el rango del mes que se le pide al
 * servidor (el servidor recorta a mañana..hoy + 60). «Mañana» sale de la hora
 * de Buenos Aires, no de la del dispositivo para decidir nada del negocio.
 *
 * P45.4 (D-19): el día elegido vive en la dirección (`?dia=2026-12-26`), así
 * «Volver» desde el detalle de un turno regresa al mismo día. Una fecha
 * inválida o fuera de mañana..hoy + 60 se ignora y abre en mañana.
 */
export function useUpcomingDay() {
  const [bounds] = useState(() => upcomingBounds())
  const [selected, setSelectedParam] = useSearchParamState('dia', bounds.min, {
    parse: (raw) =>
      ISO_DATE.test(raw) && isSelectable(raw, bounds.min, bounds.max)
        ? raw
        : undefined,
  })
  const [month, setMonthState] = useState(() => monthOf(selected))
  const { from, to } = monthRange(month)

  /** Al cambiar de mes el día elegido pasa al primero elegible de ese mes: el detalle siempre es del mes que se ve. */
  function changeMonth(next: string) {
    setMonthState(next)
    const first = monthRange(next).from
    setSelectedParam(first < bounds.min ? bounds.min : first)
  }

  return {
    min: bounds.min,
    max: bounds.max,
    selected,
    setSelected: (date: string) => setSelectedParam(date),
    month,
    setMonth: changeMonth,
    from,
    to,
  }
}
