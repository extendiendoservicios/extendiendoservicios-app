import { addMonths } from 'date-fns'
import {
  AGENDA_SERIES_MAX_CUSTOM_DATES,
  type AgendaItem,
  type AgendaSeriesMode,
  type CreatedAgendaSeries,
  type AgendaSeriesPreview,
  type AgendaSeriesRule,
  type AgendaSeriesSummary,
} from '@/api/agenda'
import {
  formatDateOnlyWithYear,
  localDateToIsoDate,
  weekdayOfIsoDate,
} from '@/features/settings/dateOnly'
import { isAgendaAuthor } from './agendaShare'

/**
 * Repetir eventos de la Agenda (P45, D-12 a D-17): estado del formulario,
 * validaciones del front (repiten las del servidor sin reemplazarlas) y los
 * textos del resumen. Funciones puras, sin red.
 */

/** Estado del formulario «Repetir» (los días y las semanas van como texto, como `RepeatFields`). */
export interface RepeatFormState {
  mode: AgendaSeriesMode
  /** `'0'` (domingo) a `'6'`. */
  weekdays: string[]
  weeksMode: 'all' | 'some'
  /** `'1'` a `'5'` (5 = la última). */
  weeksOfMonth: string[]
  /** «Hasta» (`YYYY-MM-DD`) o `''`. */
  end: string
  openEnded: boolean
  /** Días sueltos (`YYYY-MM-DD`). */
  dates: string[]
  includeHolidays: boolean
}

/** Estado inicial: el día de la semana de `startDay`, todas las semanas, feriados incluidos (D-16). */
export function defaultRepeatState(startDay: string): RepeatFormState {
  return {
    mode: 'weekly',
    weekdays: startDay ? [String(weekdayOfIsoDate(startDay))] : [],
    weeksMode: 'all',
    weeksOfMonth: [],
    end: '',
    openEnded: false,
    dates: [],
    includeHolidays: true,
  }
}

/** Última fecha elegible en «Hasta»: 24 meses desde la primera (como el servidor). */
export function maxSeriesEndDate(startDay: string): string {
  const date = isoToDate(startDay)
  return date ? localDateToIsoDate(addMonths(date, 24)) : startDay
}

/** `YYYY-MM-DD` a `Date` local (sin pasar por UTC), o `undefined` si no es una fecha completa. */
export function isoToDate(iso: string): Date | undefined {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!match) {
    return undefined
  }
  return new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]))
}

/** Regla lista para el servidor. En «Por semana», `start` es la primera fecha. */
export function repeatStateToRule(
  state: RepeatFormState,
  startDay: string,
): AgendaSeriesRule {
  if (state.mode === 'days') {
    return {
      mode: 'days',
      start: null,
      end: null,
      weekdays: [],
      weeksOfMonth: null,
      dates: [...new Set(state.dates)].sort(),
      includeHolidays: state.includeHolidays,
    }
  }
  return {
    mode: 'weekly',
    start: startDay,
    end: state.openEnded ? null : state.end || null,
    weekdays: state.weekdays.map(Number),
    weeksOfMonth:
      state.weeksMode === 'some' ? state.weeksOfMonth.map(Number) : null,
    dates: [],
    includeHolidays: state.includeHolidays,
  }
}

/**
 * Motivo por el que todavía no se puede guardar (o ver la vista previa), o
 * `null` si la regla está completa. El botón queda deshabilitado con este texto.
 */
export function repeatStateError(
  state: RepeatFormState,
  startDay: string,
): string | null {
  if (state.mode === 'days') {
    if (state.dates.length === 0) {
      return 'Marcá al menos un día en el calendario.'
    }
    if (state.dates.length > AGENDA_SERIES_MAX_CUSTOM_DATES) {
      return `Podés marcar hasta ${AGENDA_SERIES_MAX_CUSTOM_DATES} días sueltos.`
    }
    return null
  }
  if (!startDay) {
    return 'Elegí la fecha del evento.'
  }
  if (state.weekdays.length === 0) {
    return 'Elegí al menos un día de la semana.'
  }
  if (state.weeksMode === 'some' && state.weeksOfMonth.length === 0) {
    return 'Elegí al menos una semana del mes.'
  }
  if (!state.openEnded) {
    if (!state.end) {
      return 'Elegí hasta qué fecha se repite o tildá «Sin fecha de fin».'
    }
    if (state.end < startDay) {
      return 'La fecha «Hasta» no puede ser anterior a la del evento.'
    }
    if (state.end > maxSeriesEndDate(startDay)) {
      return 'La repetición puede abarcar como máximo 24 meses. Si no tiene fin, elegí «Sin fecha de fin».'
    }
  }
  return null
}

/** Clave estable de una regla para la caché de la vista previa. */
export function ruleKey(rule: AgendaSeriesRule): string {
  return JSON.stringify([
    rule.mode,
    rule.start,
    rule.end,
    [...rule.weekdays].sort(),
    rule.weeksOfMonth ? [...rule.weeksOfMonth].sort() : null,
    [...rule.dates].sort(),
    rule.includeHolidays,
  ])
}

/** Cuántas fechas se listan en la vista previa antes de «… y N más». */
export const PREVIEW_VISIBLE_DATES = 8

/** Fechas de la vista previa: las primeras y cuántas quedan sin mostrar. */
export function previewDateList(
  preview: Pick<AgendaSeriesPreview, 'dates'>,
  visible = PREVIEW_VISIBLE_DATES,
): { shown: AgendaSeriesPreview['dates']; more: number } {
  return {
    shown: preview.dates.slice(0, visible),
    more: Math.max(0, preview.dates.length - visible),
  }
}

/** «12 fechas» / «1 fecha». */
export function datesCountText(count: number): string {
  return `${count} ${count === 1 ? 'fecha' : 'fechas'}`
}

const WEEKDAYS_PLURAL = [
  'domingos',
  'lunes',
  'martes',
  'miércoles',
  'jueves',
  'viernes',
  'sábados',
]

/** Lunes primero, como en el resto de la app. */
function weekdayOrder(day: number): number {
  return (day + 6) % 7
}

function joinSpanish(items: string[]): string {
  if (items.length <= 1) {
    return items.join('')
  }
  return `${items.slice(0, -1).join(', ')} y ${items[items.length - 1]}`
}

const WEEK_LABELS: Record<number, string> = {
  1: '1.ª',
  2: '2.ª',
  3: '3.ª',
  4: '4.ª',
  5: 'última',
}

/** «Se repite los lunes y jueves, sin fecha de fin» (D-15). */
export function seriesSummaryText(
  series: Pick<
    AgendaSeriesSummary,
    | 'mode'
    | 'weekdays'
    | 'weeksOfMonth'
    | 'customDates'
    | 'openEnded'
    | 'endsOn'
  >,
): string {
  if (series.mode === 'days') {
    const count = series.customDates.length
    const last = series.customDates[series.customDates.length - 1]
    const base =
      count === 1
        ? 'Se repite en 1 día suelto'
        : `Se repite en ${count} días sueltos`
    return last && count > 1
      ? `${base}, hasta el ${formatDateOnlyWithYear(last)}`
      : base
  }
  const days = [...series.weekdays]
    .sort((a, b) => weekdayOrder(a) - weekdayOrder(b))
    .map((day) => WEEKDAYS_PLURAL[day] ?? '')
  let text = `Se repite los ${joinSpanish(days)}`
  if (series.weeksOfMonth.length > 0) {
    const weeks = [...series.weeksOfMonth]
      .sort((a, b) => a - b)
      .map((week) => WEEK_LABELS[week] ?? '')
    text += `, solo ${series.weeksOfMonth.length === 1 ? 'la semana' : 'las semanas'} ${joinSpanish(weeks)} del mes`
  }
  if (series.openEnded || !series.endsOn) {
    text += ', sin fecha de fin'
  } else {
    text += `, hasta el ${formatDateOnlyWithYear(series.endsOn)}`
  }
  return text
}

/** ¿Puede esta persona repetir el evento? Solo el autor, y no si ya se repite (D-13). */
export function canRepeatItem(
  item: Pick<AgendaItem, 'kind' | 'seriesId' | 'ownerId'>,
  userId: string | null | undefined,
): boolean {
  return (
    item.kind === 'evento' && !item.seriesId && isAgendaAuthor(item, userId)
  )
}

/** ¿El evento pertenece a una serie? (oculta «Duplicar al mes siguiente», D-17) */
export function isInSeries(item: Pick<AgendaItem, 'seriesId'>): boolean {
  return item.seriesId != null
}

/** Texto del resultado de «este y los siguientes» al editar. */
export function seriesUpdateToast(updated: number, skipped: number): string {
  const base = `Cambiamos ${updated} ${updated === 1 ? 'evento' : 'eventos'}.`
  return skipped > 0
    ? `${base} Los resueltos, los cancelados y los que no podés editar (${skipped}) quedaron como estaban.`
    : base
}

/** Texto del resultado de «este y los siguientes» al eliminar. */
export function seriesDeleteToast(deleted: number, kept: number): string {
  const base = `Eliminamos ${deleted} ${deleted === 1 ? 'evento' : 'eventos'}.`
  return kept > 0
    ? `${base} Los resueltos y los cancelados (${kept}) quedaron como estaban.`
    : base
}

/** Texto del aviso al crear la serie. `fromExisting`: el evento ya existía y no cuenta. */
export function createdSeriesToast(
  result: Pick<CreatedAgendaSeries, 'count' | 'openEnded'>,
  fromExisting: boolean,
): string {
  const base = fromExisting
    ? `Listo: sumamos ${result.count} ${result.count === 1 ? 'repetición' : 'repeticiones'}.`
    : `Agregamos ${result.count} ${result.count === 1 ? 'evento' : 'eventos'}.`
  return result.openEnded ? `${base} Los siguientes se agregan solos.` : base
}
