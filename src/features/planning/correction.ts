import { addDays, format } from 'date-fns'
import { tz } from '@date-fns/tz'
import type {
  CorrectionPreview,
  CorrectionPreviewTarget,
  CorrectionTarget,
} from '@/api/corrections'
import type { ShiftListRow } from '@/api/shifts'
import { formatTime, BUENOS_AIRES_TIME_ZONE } from '@/lib/format'

/**
 * P45.2 (OT-01): lógica pura de «Corregir asignación» y de «Cancelar turno»
 * con pases. Sin React: el borrador del destino, sus validaciones, las horas
 * en hora de Argentina y los textos de los avisos se prueban aparte.
 */

// -------------------------------------------------------------------------
// Destino
// -------------------------------------------------------------------------

/** Lo que va armando quien corrige. Se convierte en `CorrectionTarget` solo si está completo. */
export interface TargetDraft {
  mode: 'existing' | 'new'
  /** Fecha en la que se busca el turno existente. */
  searchDate: string
  /** Buscador por cliente o sede del turno existente. */
  search: string
  shiftId: string | null
  clientId: string
  siteId: string
  date: string
  start: string
  end: string
  openEnded: boolean
}

export function emptyTargetDraft(today: string): TargetDraft {
  return {
    mode: 'existing',
    searchDate: today,
    search: '',
    shiftId: null,
    clientId: '',
    siteId: '',
    date: today,
    start: '',
    end: '',
    openEnded: false,
  }
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/
const TIME_RE = /^\d{2}:\d{2}/

/** ¿Alcanza el borrador para pedir la vista previa y confirmar? */
export function isTargetComplete(draft: TargetDraft): boolean {
  if (draft.mode === 'existing') {
    return draft.shiftId != null
  }
  return (
    draft.clientId !== '' &&
    draft.siteId !== '' &&
    DATE_RE.test(draft.date) &&
    TIME_RE.test(draft.start) &&
    (draft.openEnded || TIME_RE.test(draft.end))
  )
}

/** El borrador como destino del servidor, o `null` si está incompleto. */
export function draftToTarget(draft: TargetDraft): CorrectionTarget | null {
  if (!isTargetComplete(draft)) {
    return null
  }
  if (draft.mode === 'existing') {
    return { kind: 'existing', shiftId: draft.shiftId as string }
  }
  return {
    kind: 'new',
    shift: {
      clientId: draft.clientId,
      siteId: draft.siteId,
      date: draft.date,
      start: draft.start.slice(0, 5),
      end: draft.openEnded ? '23:59' : draft.end.slice(0, 5),
      openEnded: draft.openEnded,
    },
  }
}

/** Texto estable del destino para la clave de la consulta de vista previa. */
export function targetKey(target: CorrectionTarget | null): string {
  return target ? JSON.stringify(target) : 'none'
}

/**
 * Turnos que se ofrecen como destino: los de esa fecha que no están
 * cancelados ni son el turno de origen, filtrados por cliente o sede.
 */
export function filterShiftOptions(
  shifts: readonly ShiftListRow[],
  query: string,
  excludeShiftId: string,
): ShiftListRow[] {
  const needle = query.trim().toLowerCase()
  return shifts.filter((shift) => {
    if (shift.id === excludeShiftId || shift.status === 'cancelled') {
      return false
    }
    if (!needle) {
      return true
    }
    return `${shift.clientName} ${shift.siteName}`
      .toLowerCase()
      .includes(needle)
  })
}

// -------------------------------------------------------------------------
// Horas (siempre en hora de Argentina, no la del dispositivo)
// -------------------------------------------------------------------------

const buenosAires = tz(BUENOS_AIRES_TIME_ZONE)

/** `HH:mm` de un instante ISO, en hora de Argentina. */
export function isoToTimeInput(iso: string | null): string {
  return iso ? formatTime(iso) : ''
}

/** Fecha (`YYYY-MM-DD`) de un instante ISO, en hora de Argentina. */
export function isoToArgentinaDate(iso: string): string {
  return format(iso, 'yyyy-MM-dd', { in: buenosAires })
}

/**
 * Instante ISO de una hora de pared de Argentina (`UTC-03:00`, sin horario de
 * verano) en una fecha. Es lo que manda el diálogo al servidor.
 */
export function argentinaToIso(date: string, time: string): string {
  return `${date}T${time.slice(0, 5)}:00-03:00`
}

/**
 * Horas que se mandan al servidor: `null` si quien corrige no cambió lo que
 * propuso el servidor (así el servidor usa su propuesta). Con cambios, la
 * entrada es la fecha del destino y la salida cae el día siguiente si su hora
 * no es posterior a la de la entrada (franjas que cruzan la medianoche).
 */
export function timesToSend(input: {
  targetDate: string
  proposedIn: string | null
  proposedOut: string | null
  inTime: string
  outTime: string
  /** El destino ya pasó: se piden las dos horas; en curso, solo la entrada. */
  needsOut: boolean
}): { checkInAt: string | null; checkOutAt: string | null } {
  const sameIn = input.inTime === isoToTimeInput(input.proposedIn)
  const sameOut =
    !input.needsOut || input.outTime === isoToTimeInput(input.proposedOut)
  if (sameIn && sameOut) {
    return { checkInAt: null, checkOutAt: null }
  }
  const checkInAt = argentinaToIso(input.targetDate, input.inTime)
  if (!input.needsOut) {
    return { checkInAt, checkOutAt: null }
  }
  const outDate =
    input.outTime.slice(0, 5) <= input.inTime.slice(0, 5)
      ? format(
          addDays(new Date(`${input.targetDate}T12:00:00`), 1),
          'yyyy-MM-dd',
        )
      : input.targetDate
  return { checkInAt, checkOutAt: argentinaToIso(outDate, input.outTime) }
}

/** ¿Están las horas editadas completas y con sentido? */
export function timesAreValid(
  inTime: string,
  outTime: string,
  needsOut: boolean,
): boolean {
  if (!TIME_RE.test(inTime)) {
    return false
  }
  if (!needsOut) {
    return true
  }
  return TIME_RE.test(outTime) && outTime.slice(0, 5) !== inTime.slice(0, 5)
}

// -------------------------------------------------------------------------
// Avisos de la vista previa
// -------------------------------------------------------------------------

export interface TargetIssues {
  /** Impiden confirmar (el servidor también lo rechaza). */
  blockers: string[]
  /** Avisan y no impiden. */
  warnings: string[]
  /** El destino está completo: se puede ofrecer «Aumentar la dotación en uno». */
  offerRaise: boolean
}

/** Qué decirle a quien corrige antes de confirmar, según la vista previa del destino. */
export function targetIssues(
  target: CorrectionPreviewTarget | null,
  raiseStaff: boolean,
): TargetIssues {
  const issues: TargetIssues = { blockers: [], warnings: [], offerRaise: false }
  if (!target) {
    return issues
  }
  if (target.alreadyAssigned) {
    issues.blockers.push('Esta persona ya está asignada a ese turno.')
  }
  if (target.status === 'cancelled') {
    issues.blockers.push('Ese turno está cancelado.')
  }
  if (target.overlapMessage) {
    issues.blockers.push(`Choque de horario: ${target.overlapMessage}`)
  }
  if (target.leaveMessage) {
    if (target.leaveBlocks) {
      issues.blockers.push(`No se puede asignar: ${target.leaveMessage}`)
    } else {
      issues.warnings.push(
        `${target.leaveMessage} Se carga igual, porque el turno ya pasó.`,
      )
    }
  }
  if (target.isFull && !target.alreadyAssigned) {
    issues.offerRaise = true
    if (!raiseStaff) {
      issues.blockers.push(
        `La dotación de ese turno está completa (${target.assignedCount} de ${target.requiredStaff}). Aumentala en uno para poder pasar a la persona.`,
      )
    }
  }
  return issues
}

/** Cuántas cosas se quedan en el turno original, en una frase (D-10), o `null` si no hay. */
export function historyKeptText(preview: CorrectionPreview): string | null {
  if (!preview.hasHistoryKept) {
    return null
  }
  const kept = preview.historyKept
  const parts: string[] = []
  const add = (count: number, one: string, many: string) => {
    if (count > 0) {
      parts.push(`${count} ${count === 1 ? one : many}`)
    }
  }
  add(kept.media, 'foto o video', 'fotos o videos')
  add(kept.tasksDone, 'tarea hecha', 'tareas hechas')
  add(kept.stock, 'movimiento de insumos', 'movimientos de insumos')
  add(kept.shortages, 'faltante de insumos', 'faltantes de insumos')
  add(kept.supervisions, 'supervisión', 'supervisiones')
  add(kept.ratings, 'calificación', 'calificaciones')
  return `Se quedan en el turno original: ${parts.join(', ')}. No se mueven con la persona.`
}

/** Qué hacer con el turno original si queda sin nadie (D-05). */
export type OriginalChoice = 'cancel' | 'keep'

/** ¿Hay que preguntar qué hacer con el turno original? */
export function shouldAskAboutOriginal(preview: CorrectionPreview): boolean {
  return preview.willBeEmpty && preview.shift.status !== 'cancelled'
}

/**
 * Valor inicial de la pregunta del turno original: «cancelarlo» (sugerido)
 * solo si quien corrige puede cancelar turnos; si no, dejarlo sin cubrir.
 */
export function defaultOriginalChoice(
  preview: CorrectionPreview,
): OriginalChoice {
  return preview.canCancelOriginal ? 'cancel' : 'keep'
}

/** Etiqueta del botón de confirmar: dice lo que va a pasar. */
export function confirmLabelFor(input: {
  action: 'remove' | 'move'
  employeeName: string
  cancelOriginal: boolean
  targetText: string | null
}): string {
  const base =
    input.action === 'remove'
      ? `Quitar a ${input.employeeName} del turno`
      : `Pasar a ${input.employeeName}${input.targetText ? ` a ${input.targetText}` : ' a otro turno'}`
  return input.cancelOriginal ? `${base} y cancelar el turno` : base
}
