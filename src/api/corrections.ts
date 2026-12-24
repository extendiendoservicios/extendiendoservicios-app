import { supabase } from '@/lib/supabase'
import { fromPostgrestError } from './errors'

/**
 * `src/api/corrections.ts` (P45.2, OT-01): corregir una asignación y cancelar
 * un turno decidiendo qué pasa con cada persona. Envuelve las tres RPC de la
 * migración 0100: `correct_assignment_preview` (vista previa, no escribe),
 * `correct_assignment` y `cancel_shift_with_moves`. Los errores traen el
 * `message` en español y el `hint` estable; `fromPostgrestError` los deja pasar.
 */

/** Turno nuevo a crear en el mismo paso (`p_new_shift`; ojo con las claves). */
export interface NewShiftInput {
  clientId: string
  siteId: string
  /** `YYYY-MM-DD`. */
  date: string
  /** `HH:mm`. */
  start: string
  /** `HH:mm`; en un turno «A terminar» el servidor usa 23:59. */
  end: string
  openEnded?: boolean
  requiredStaff?: number
}

/** A dónde pasa la persona: un turno existente o uno nuevo. */
export type CorrectionTarget =
  { kind: 'existing'; shiftId: string } | { kind: 'new'; shift: NewShiftInput }

/** Serializa el turno nuevo con las claves del servidor. */
export function newShiftToJson(shift: NewShiftInput): Record<string, unknown> {
  return {
    client_id: shift.clientId,
    site_id: shift.siteId,
    date: shift.date,
    start: shift.start,
    end: shift.openEnded ? '23:59' : shift.end,
    open_ended: shift.openEnded === true,
    ...(shift.requiredStaff != null
      ? { required_staff: shift.requiredStaff }
      : {}),
  }
}

/** Cuántas cosas se quedan en el turno original (D-10). */
export interface HistoryKept {
  media: number
  tasksDone: number
  stock: number
  shortages: number
  supervisions: number
  ratings: number
}

export interface CorrectionPreviewTarget {
  /** `null` si el turno de destino es nuevo. */
  shiftId: string | null
  exists: boolean
  status: string | null
  kind: 'past' | 'in_progress' | 'future'
  shiftDate: string
  startTime: string
  endTime: string
  requiredStaff: number | null
  assignedCount: number
  isFull: boolean
  alreadyAssigned: boolean
  /** Mensaje del servidor del choque de horario, o `null`. */
  overlapMessage: string | null
  overlapShiftId: string | null
  /** Mensaje del servidor de la licencia, o `null`. */
  leaveMessage: string | null
  leaveBlocks: boolean
  registersAttendance: boolean
  proposedCheckInAt: string | null
  proposedCheckOutAt: string | null
  proposedFromPunches: boolean
}

export interface CorrectionPreview {
  assignment: {
    id: string
    employeeId: string
    employeeName: string
    released: boolean
  }
  shift: {
    id: string
    status: string
    shiftDate: string
    startTime: string
    endTime: string
    openEnded: boolean
    clientId: string
    siteId: string
  }
  punches: { checkInAt: string | null; checkOutAt: string | null } | null
  hasAttendance: boolean
  /** Cuántas personas quedan vigentes en el turno original. */
  remaining: number
  others: { assignmentId: string; employeeName: string }[]
  willBeEmpty: boolean
  historyKept: HistoryKept
  hasHistoryKept: boolean
  canCancelOriginal: boolean
  target: CorrectionPreviewTarget | null
}

type Json = Record<string, unknown>

function asNumber(value: unknown): number {
  return typeof value === 'number' ? value : 0
}

function asText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function asTextOrNull(value: unknown): string | null {
  return typeof value === 'string' && value !== '' ? value : null
}

function mapHistoryKept(raw: unknown): HistoryKept {
  const source = (raw ?? {}) as Json
  return {
    media: asNumber(source.media),
    tasksDone: asNumber(source.tasks_done),
    stock: asNumber(source.stock),
    shortages: asNumber(source.shortages),
    supervisions: asNumber(source.supervisions),
    ratings: asNumber(source.ratings),
  }
}

function mapPreviewTarget(raw: Json): CorrectionPreviewTarget {
  const overlap = (raw.overlap ?? null) as Json | null
  const leave = (raw.on_leave ?? null) as Json | null
  return {
    shiftId: asTextOrNull(raw.shift_id),
    exists: raw.exists === true,
    status: asTextOrNull(raw.status),
    kind: raw.kind as CorrectionPreviewTarget['kind'],
    shiftDate: asText(raw.shift_date),
    startTime: asText(raw.start_time),
    endTime: asText(raw.end_time),
    requiredStaff:
      typeof raw.required_staff === 'number' ? raw.required_staff : null,
    assignedCount: asNumber(raw.assigned_count),
    isFull: raw.is_full === true,
    alreadyAssigned: raw.already_assigned === true,
    overlapMessage: overlap ? asTextOrNull(overlap.message) : null,
    overlapShiftId: overlap ? asTextOrNull(overlap.conflict_shift_id) : null,
    leaveMessage: leave ? asTextOrNull(leave.message) : null,
    leaveBlocks: raw.leave_blocks === true,
    registersAttendance: raw.registers_attendance === true,
    proposedCheckInAt: asTextOrNull(raw.proposed_check_in_at),
    proposedCheckOutAt: asTextOrNull(raw.proposed_check_out_at),
    proposedFromPunches: raw.proposed_from_punches === true,
  }
}

/** Convierte la respuesta de `correct_assignment_preview` (puro, se prueba aparte). */
export function mapCorrectionPreview(raw: Json): CorrectionPreview {
  const assignment = (raw.assignment ?? {}) as Json
  const shift = (raw.shift ?? {}) as Json
  const punches = (raw.punches ?? null) as Json | null
  const others = Array.isArray(raw.others) ? (raw.others as Json[]) : []
  return {
    assignment: {
      id: asText(assignment.id),
      employeeId: asText(assignment.employee_id),
      employeeName: asText(assignment.employee_name),
      released: assignment.released === true,
    },
    shift: {
      id: asText(shift.id),
      status: asText(shift.status),
      shiftDate: asText(shift.shift_date),
      startTime: asText(shift.start_time),
      endTime: asText(shift.end_time),
      openEnded: shift.open_ended === true,
      clientId: asText(shift.client_id),
      siteId: asText(shift.site_id),
    },
    punches: punches
      ? {
          checkInAt: asTextOrNull(punches.check_in_at),
          checkOutAt: asTextOrNull(punches.check_out_at),
        }
      : null,
    hasAttendance: raw.has_attendance === true,
    remaining: asNumber(raw.remaining),
    others: others.map((other) => ({
      assignmentId: asText(other.assignment_id),
      employeeName: asText(other.employee_name),
    })),
    willBeEmpty: raw.will_be_empty === true,
    historyKept: mapHistoryKept(raw.history_kept),
    hasHistoryKept: raw.has_history_kept === true,
    canCancelOriginal: raw.can_cancel_original === true,
    target: raw.target ? mapPreviewTarget(raw.target as Json) : null,
  }
}

/** Vista previa de una corrección: no escribe nada (`correct_assignment_preview`). */
export async function fetchCorrectionPreview(input: {
  assignmentId: string
  target?: CorrectionTarget | null
}): Promise<CorrectionPreview> {
  const target = input.target ?? null
  const newShift = target?.kind === 'new' ? target.shift : null
  const { data, error } = await supabase.rpc('correct_assignment_preview', {
    p_assignment_id: input.assignmentId,
    p_target_shift_id: target?.kind === 'existing' ? target.shiftId : undefined,
    p_new_date: newShift?.date,
    p_new_start: newShift?.start,
    p_new_end: newShift && !newShift.openEnded ? newShift.end : undefined,
    p_new_open_ended: newShift ? newShift.openEnded === true : undefined,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  return mapCorrectionPreview(data as unknown as Json)
}

export interface CorrectAssignmentInput {
  assignmentId: string
  reason: string
  /** `null` = solo quitar a la persona. */
  target?: CorrectionTarget | null
  raiseStaff?: boolean
  /** Instantes ISO (solo para destinos pasados o en curso). */
  checkInAt?: string | null
  checkOutAt?: string | null
  cancelOriginalIfEmpty?: boolean
}

export interface CorrectAssignmentResult {
  action: 'remove' | 'move'
  employeeId: string
  originalCancelled: boolean
  shiftCreated: boolean
  targetShiftId: string | null
  warnings: string[]
}

/** Corrige una asignación: la quita o la pasa a otro turno (`correct_assignment`). */
export async function correctAssignment(
  input: CorrectAssignmentInput,
): Promise<CorrectAssignmentResult> {
  const target = input.target ?? null
  const { data, error } = await supabase.rpc('correct_assignment', {
    p_assignment_id: input.assignmentId,
    p_reason: input.reason,
    p_target_shift_id: target?.kind === 'existing' ? target.shiftId : undefined,
    p_new_shift:
      target?.kind === 'new'
        ? (newShiftToJson(target.shift) as never)
        : undefined,
    p_raise_staff: input.raiseStaff === true,
    p_check_in_at: input.checkInAt ?? undefined,
    p_check_out_at: input.checkOutAt ?? undefined,
    p_cancel_original_if_empty: input.cancelOriginalIfEmpty === true,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = data as unknown as Json
  const targetShift = (raw.target_shift ?? null) as Json | null
  const warnings = Array.isArray(raw.warnings) ? raw.warnings : []
  return {
    action: raw.action === 'move' ? 'move' : 'remove',
    employeeId: asText(raw.employee_id),
    originalCancelled: raw.original_cancelled === true,
    shiftCreated: raw.shift_created === true,
    targetShiftId: targetShift ? asTextOrNull(targetShift.id) : null,
    warnings: warnings.map((warning) =>
      typeof warning === 'string' ? warning : asText((warning as Json).code),
    ),
  }
}

/** Un pase al cancelar: qué pasa con una persona del turno que se cancela. */
export interface CancelMove {
  assignmentId: string
  target: CorrectionTarget
  raiseStaff?: boolean
  checkInAt?: string | null
  checkOutAt?: string | null
}

/** Serializa los pases con las claves del servidor. */
export function movesToJson(moves: CancelMove[]): Json[] {
  return moves.map((move) => ({
    assignment_id: move.assignmentId,
    ...(move.target.kind === 'existing'
      ? { target_shift_id: move.target.shiftId }
      : { new_shift: newShiftToJson(move.target.shift) }),
    ...(move.raiseStaff ? { raise_staff: true } : {}),
    ...(move.checkInAt ? { check_in_at: move.checkInAt } : {}),
    ...(move.checkOutAt ? { check_out_at: move.checkOutAt } : {}),
  }))
}

export interface CancelWithMovesResult {
  movedCount: number
  releasedCount: number
  keptWithAttendanceCount: number
}

/**
 * Cancela un turno decidiendo qué pasa con cada persona (`cancel_shift_with_moves`).
 * Todo o nada: si un pase falla, el servidor no cancela nada y el `message`
 * empieza con el apellido de quien falló.
 */
export async function cancelShiftWithMoves(input: {
  shiftId: string
  reason: string
  moves: CancelMove[]
}): Promise<CancelWithMovesResult> {
  const { data, error } = await supabase.rpc('cancel_shift_with_moves', {
    p_shift_id: input.shiftId,
    p_reason: input.reason,
    p_moves: movesToJson(input.moves) as never,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = data as unknown as Json
  return {
    movedCount: asNumber(raw.moved_count),
    releasedCount: asNumber(raw.released_count),
    keptWithAttendanceCount: asNumber(raw.kept_with_attendance_count),
  }
}
