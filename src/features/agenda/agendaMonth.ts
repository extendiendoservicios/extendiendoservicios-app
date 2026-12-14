import type { AgendaItem } from '@/api/agenda'
import { buildMonthGridDays } from '@/features/planning/planningDates'

/**
 * Armado de la pizarra del mes (AG-04, AG-08, AG-10, AG-20), sin React: la
 * grilla lunes a domingo con los eventos de cada día, las siete columnas de
 * «Nuevos» y las notas. Pura, para probarla sin renderizar nada.
 */

/** Cuántos eventos se ven por celda antes del «+N». */
export const MAX_EVENTS_PER_CELL = 3

/** Cantidad de columnas de «Nuevos» (slot 0 a 6). */
export const NEW_SLOTS = 7

/** Nombre de cada columna de «Nuevos» (AG-29): el slot 0 es Lunes y el 6, Domingo. */
export const NEW_SLOT_NAMES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const

/** Primer día del mes como `YYYY-MM-01`. */
export function monthStartIso(year: number, month: number): string {
  return `${year}-${String(month).padStart(2, '0')}-01`
}

export interface AgendaGridDay {
  date: string
  /** Número de día (1–31), automático. */
  dayNumber: number
  isCurrentMonth: boolean
  isHoliday: boolean
  holidayName: string | null
  events: AgendaItem[]
  /** Los que entran en la celda. */
  shownEvents: AgendaItem[]
  /** Cuántos quedan afuera («+N»). */
  hiddenCount: number
}

export type AgendaGridWeek = AgendaGridDay[]

/**
 * Hora de inicio de un evento (D-05), en minutos desde la medianoche, si su
 * campo Hora empieza con una hora reconocible: `9`, `9:30`, `09:30 h`, `9.30`,
 * `9 a 12`. Devuelve `null` si no (texto libre, `2026`, hora fuera de rango).
 */
export function leadingTimeMinutes(
  text: string | null | undefined,
): number | null {
  const match = /^\s*(\d{1,2})(?:[:.](\d{2}))?(?!\d)/.exec(text ?? '')
  if (!match) {
    return null
  }
  const hours = Number(match[1])
  const minutes = match[2] ? Number(match[2]) : 0
  if (hours > 23 || minutes > 59) {
    return null
  }
  return hours * 60 + minutes
}

/**
 * Orden de los eventos dentro de una celda (D-05): primero los que tienen una
 * hora reconocible, por hora; después los demás, en el orden en que vienen.
 * Estable y sin tocar la lista original.
 */
export function sortEventsByTime(events: AgendaItem[]): AgendaItem[] {
  const keyed = events.map((item, index) => ({
    item,
    index,
    minutes: leadingTimeMinutes(item.timeText),
  }))
  keyed.sort((a, b) => {
    if (a.minutes !== null && b.minutes !== null) {
      return a.minutes - b.minutes || a.index - b.index
    }
    if (a.minutes !== null) {
      return -1
    }
    if (b.minutes !== null) {
      return 1
    }
    return a.index - b.index
  })
  return keyed.map((entry) => entry.item)
}

/** Eventos por fecha: por hora si la tienen, y si no en el orden en que vienen (posición y carga). */
export function groupEventsByDay(
  items: AgendaItem[],
): Map<string, AgendaItem[]> {
  const byDay = new Map<string, AgendaItem[]>()
  for (const item of items) {
    if (item.kind !== 'evento' || !item.day) {
      continue
    }
    const list = byDay.get(item.day)
    if (list) {
      list.push(item)
    } else {
      byDay.set(item.day, [item])
    }
  }
  for (const [date, list] of byDay) {
    byDay.set(date, sortEventsByTime(list))
  }
  return byDay
}

/**
 * Semanas del mes (lunes a domingo). Los días de los meses vecinos van
 * atenuados y sin eventos: la pizarra se lee de a un mes.
 *
 * `holidays`: fecha (`YYYY-MM-DD`) a nombre del feriado.
 */
export function buildAgendaGrid(
  year: number,
  month: number,
  items: AgendaItem[],
  holidays: ReadonlyMap<string, string> = new Map(),
  maxPerCell: number = MAX_EVENTS_PER_CELL,
): AgendaGridWeek[] {
  const byDay = groupEventsByDay(items)
  const days = buildMonthGridDays(year, month).map<AgendaGridDay>((day) => {
    const events = day.isCurrentMonth ? (byDay.get(day.date) ?? []) : []
    const holidayName = holidays.get(day.date) ?? null
    return {
      date: day.date,
      dayNumber: Number(day.date.slice(8, 10)),
      isCurrentMonth: day.isCurrentMonth,
      isHoliday: holidayName !== null,
      holidayName,
      events,
      shownEvents: events.slice(0, maxPerCell),
      hiddenCount: Math.max(0, events.length - maxPerCell),
    }
  })
  const weeks: AgendaGridWeek[] = []
  for (let index = 0; index < days.length; index += 7) {
    weeks.push(days.slice(index, index + 7))
  }
  return weeks
}

/** Los días del mes que tienen eventos, para la lista del celular (AG-20). */
export function daysWithEvents(
  items: AgendaItem[],
): Array<{ date: string; events: AgendaItem[] }> {
  return [...groupEventsByDay(items).entries()]
    .map(([date, events]) => ({ date, events }))
    .sort((a, b) => a.date.localeCompare(b.date))
}

/** «Nuevos»: las 7 columnas, cada una con sus bloques por orden. */
export function groupNewBySlot(items: AgendaItem[]): AgendaItem[][] {
  const columns: AgendaItem[][] = Array.from({ length: NEW_SLOTS }, () => [])
  for (const item of items) {
    if (item.kind === 'nuevo' && item.slot != null) {
      columns[item.slot]?.push(item)
    }
  }
  return columns
}

/**
 * Notas del mes en el orden del bloque (D-03): primero las que tienen fecha
 * («desde» y después hora de inicio; sin hora antes que con hora ese día),
 * después las que no tienen, en el orden de siempre (posición). En cada grupo,
 * las resueltas y canceladas van al final.
 */
export function notesOf(items: AgendaItem[]): AgendaItem[] {
  const keyed = items
    .filter((item) => item.kind === 'nota')
    .map((item, index) => ({ item, index }))
  const group = (item: AgendaItem) => (item.remindFrom ? 0 : 1)
  const closed = (item: AgendaItem) => (item.status === 'pending' ? 0 : 1)
  keyed.sort((a, b) => {
    const x = a.item
    const y = b.item
    if (group(x) !== group(y)) {
      return group(x) - group(y)
    }
    if (closed(x) !== closed(y)) {
      return closed(x) - closed(y)
    }
    if (x.remindFrom && y.remindFrom) {
      return (
        x.remindFrom.localeCompare(y.remindFrom) ||
        // Sin hora antes que con hora ese día.
        (x.timeFrom ?? '').localeCompare(y.timeFrom ?? '') ||
        x.position - y.position ||
        a.index - b.index
      )
    }
    return x.position - y.position || a.index - b.index
  })
  return keyed.map((entry) => entry.item)
}

/** Resumen de una línea de un evento para el bloquecito de la celda. */
export function eventSummary(item: AgendaItem): string {
  const parts = [
    item.timeText,
    item.workType,
    item.place ?? item.clientPerson,
  ].filter((part): part is string => Boolean(part))
  if (parts.length > 0) {
    return parts.join(' · ')
  }
  return item.people ?? item.observation ?? ''
}

/** Título corto de un bloque de «Nuevos». */
export function newItemTitle(item: AgendaItem): string {
  return (
    item.placeName ??
    item.clientName ??
    item.address ??
    item.daysHours ??
    item.observation ??
    'Sin nombre'
  )
}
