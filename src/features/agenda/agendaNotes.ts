import type { AgendaItem } from '@/api/agenda'
import { isApiError } from '@/api/errors'
import { formatDateOnly } from '@/features/settings/dateOnly'

/**
 * Fechas y horario de las notas (P44, D-01 y D-04), sin React: la línea chica
 * que se ve arriba del texto, la validación del panel y el texto de los
 * errores del servidor.
 */

/** Fecha y horario de una nota, tal cual se editan en el panel. */
export interface NoteWhen {
  remindFrom: string | null
  remindTo: string | null
  timeFrom: string | null
  timeTo: string | null
}

export const NOTE_ERROR_DATE_RANGE =
  'La fecha «hasta» no puede ser anterior a «desde». Corregí las fechas.'
export const NOTE_ERROR_TIME_RANGE =
  'La hora «a» tiene que ser posterior a la hora «de». Corregí el horario.'
export const NOTE_ERROR_STATUS = 'No pudimos cambiar el estado.'

/** Texto de un error de la Agenda: traduce los códigos de fechas y horario de las notas. */
export function agendaNoteErrorText(error: unknown, fallback: string): string {
  if (isApiError(error)) {
    if (error.hint === 'INVALID_DATE_RANGE') {
      return NOTE_ERROR_DATE_RANGE
    }
    if (error.hint === 'INVALID_TIME_RANGE') {
      return NOTE_ERROR_TIME_RANGE
    }
    return error.message
  }
  return fallback
}

/** Primer mensaje de validación del panel de fechas, o `null` si está bien. */
export function validateNoteWhen(when: NoteWhen): string | null {
  if (when.remindTo && !when.remindFrom) {
    return 'Para poner «hasta» elegí también «desde».'
  }
  if (when.remindFrom && when.remindTo && when.remindTo < when.remindFrom) {
    return NOTE_ERROR_DATE_RANGE
  }
  if (when.timeTo && !when.timeFrom) {
    return 'Para poner la hora «a» cargá también la hora «de».'
  }
  if (when.timeFrom && when.timeTo && when.timeTo <= when.timeFrom) {
    return NOTE_ERROR_TIME_RANGE
  }
  return null
}

/** `09:00` a `9:00`. */
function shortHour(time: string): string {
  return time.replace(/^0(\d)/, '$1')
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

/** «15 dic», sin el día de la semana. */
function dayAndMonth(iso: string): string {
  return formatDateOnly(iso).split(' ').slice(1).join(' ')
}

/**
 * Línea chica de la nota (D-04): «Lun 15 dic · 9:00–11:00», «15 dic → 20 dic»,
 * «Desde 15 dic». Devuelve `null` si la nota no tiene fecha ni horario.
 */
export function formatNoteWhen(when: NoteWhen): string | null {
  const parts: string[] = []
  const { remindFrom, remindTo } = when
  if (remindFrom && remindTo && remindTo !== remindFrom) {
    parts.push(`${dayAndMonth(remindFrom)} → ${dayAndMonth(remindTo)}`)
  } else if (remindFrom && remindTo) {
    parts.push(capitalize(formatDateOnly(remindFrom)))
  } else if (remindFrom) {
    parts.push(`Desde ${dayAndMonth(remindFrom)}`)
  }
  if (when.timeFrom) {
    parts.push(
      when.timeTo
        ? `${shortHour(when.timeFrom)}–${shortHour(when.timeTo)}`
        : shortHour(when.timeFrom),
    )
  }
  return parts.length > 0 ? parts.join(' · ') : null
}

/** Las cuatro columnas de una nota, para guardar de nuevo sin perderlas. */
export function noteWhenOf(item: AgendaItem): NoteWhen {
  return {
    remindFrom: item.remindFrom,
    remindTo: item.remindTo,
    timeFrom: item.timeFrom,
    timeTo: item.timeTo,
  }
}

/** Una nota con fechas no se duplica al mes siguiente (D-06). */
export function noteHasDates(item: AgendaItem): boolean {
  return item.kind === 'nota' && item.remindFrom !== null
}
