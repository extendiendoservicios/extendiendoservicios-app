import type { AttendanceBoardRow } from '@/api/attendance'
import type { EmployeeLeave } from '@/api/employees'
import type { Role } from '@/api/users'
import { ROLE_LABELS } from '@/features/auth/session'
import {
  absenceReasonText,
  leaveOverlapsPeriod,
} from '@/features/employees/leavesAbsencesSheet'
import { todayInBuenosAires } from '@/features/employees/employeeLeaveStatus'
import { addDaysToIsoDate } from '@/features/settings/dateOnly'
import { formatCalendarDate, formatMinutes, formatTime } from '@/lib/format'
import type {
  PrintCellTone,
  PrintColumn,
  PrintRowData,
  PrintRowSpan,
} from '@/features/print/PrintTable'
import { formatShiftRange } from '@/features/shifts/openEnded'
import { absenceDetail, isAbsence } from '@/features/attendance/absences'
import { joinObservations } from '@/features/shifts/observation'
import { geoPrintText } from '@/features/geo/printText'
import type { AdminWorkday } from '@/api/workdaysAdmin'
import {
  AUTO_CLOSED_NOTE,
  withAutoClosedStar,
} from '@/features/print/autoClosed'

/**
 * Detalle de asistencia de una persona (AJ-06, P24.4): lógica sin React que
 * arma las filas de la pestaña «Asistencia» de la ficha y la hoja imprimible.
 *
 * Las horas de un empleado son las de sus servicios (`v_assignments_board`).
 * Las de un coordinador son las de su jornada (`v_supervisor_workdays_admin`,
 * CJ-13): inicio a fin menos las pausas. El tiempo de cada supervisión está
 * incluido en la jornada y no suma (CJ-14). Una persona con los dos roles tiene dos
 * secciones en la hoja, cada una con su total, y la suma al final (CJ-34).
 */

export interface AttendanceDetailEntry {
  kind: 'service'
  key: string
  date: string
  startTime: string
  row: AttendanceBoardRow
}

/** Ordena los servicios de la fecha más reciente a la más antigua. */
export function buildAttendanceEntries(
  services: AttendanceBoardRow[],
): AttendanceDetailEntry[] {
  const entries = services.map((row): AttendanceDetailEntry => ({
    kind: 'service',
    key: `service-${row.id}`,
    date: row.shiftDate,
    startTime: row.startTime,
    row,
  }))
  return entries.sort(
    (a, b) =>
      b.date.localeCompare(a.date) ||
      b.startTime.localeCompare(a.startTime) ||
      a.key.localeCompare(b.key),
  )
}

/** P45 (D-03): rótulo de una asignación quitada del turno (corrección). */
export const REMOVED_ASSIGNMENT_LABEL = 'Quitado del turno'

/** «Quitado del turno: motivo», o `null` si la asignación sigue vigente. */
export function removedAssignmentText(
  row: Pick<AttendanceBoardRow, 'removedAt' | 'removedReason'>,
): string | null {
  if (row.removedAt == null) {
    return null
  }
  const reason = row.removedReason?.trim()
  return reason
    ? `${REMOVED_ASSIGNMENT_LABEL}: ${reason}`
    : REMOVED_ASSIGNMENT_LABEL
}

export function entryWorkedMinutes(
  entry: AttendanceDetailEntry,
): number | null {
  return entry.row.workedMinutes
}

export function entryCheckIn(entry: AttendanceDetailEntry): string | null {
  return entry.row.checkInAt
}

export function entryCheckOut(entry: AttendanceDetailEntry): string | null {
  return entry.row.checkOutAt
}

/**
 * Total de horas del período, en minutos: suma los minutos trabajados de
 * todas las filas (los turnos sin fin registrado no suman).
 */
export function sumWorkedMinutes(entries: AttendanceDetailEntry[]): number {
  // P45 (D-03): una asignación quitada con fichajes no suma horas.
  return entries.reduce(
    (total, entry) =>
      total +
      (entry.row.removedAt != null ? 0 : (entryWorkedMinutes(entry) ?? 0)),
    0,
  )
}

/** Franja `08:00–12:00` de la fila (`08:00–A terminar` en un turno abierto). */
export function entryFranja(entry: AttendanceDetailEntry): string {
  return formatShiftRange(
    entry.row.startTime,
    entry.row.endTime,
    entry.row.openEnded,
  )
}

/** Total de horas de las jornadas del período, en minutos (CJ-13, CJ-18). */
export function sumWorkdayMinutes(workdays: AdminWorkday[]): number {
  return workdays.reduce((total, workday) => total + workday.workedMinutes, 0)
}

// -------------------------------------------------------------------------
// Hoja imprimible
// -------------------------------------------------------------------------

export interface AttendanceSheetPerson {
  name: string
  /** DNI de la persona (AJ2-16); si no viene, la hoja lo muestra como «—». */
  dni?: string | null
  employeeNumber: number
  /** Etiquetas de rol en español: «Empleado», «Supervisor». */
  roleLabels: string[]
  /** Etiqueta de quien firma por la persona. */
  signerLabel: string
}

/** Una tabla de la hoja: los turnos como empleado o las jornadas como coordinador. */
export interface AttendanceSheetSection {
  key: 'services' | 'workdays'
  /** Título de la sección; solo cuando la hoja lleva las dos (CJ-34). */
  heading?: string
  columns: PrintColumn[]
  rows: PrintRowData[]
  /** Filas con celda unida (las licencias y las supervisiones). */
  spans: Record<string, PrintRowSpan>
  /** P42.1: filas sombreadas (las jornadas), por `key` de fila. */
  shadedRows?: Record<string, boolean>
  /** P42.1: tono de celdas, por `key` de fila y de columna. */
  cellTones?: Record<string, Partial<Record<string, PrintCellTone>>>
  /** P42.1: la sección tiene al menos una supervisión (lleva la nota al pie). */
  hasSupervisions?: boolean
  /** Renglón final del pie (el total de la sección). */
  footer: { label: string; value: string }
  /**
   * P36 (D-04): todos los renglones del pie cuando hay turnos pendientes
   * («Horas trabajadas», «Asignadas sin trabajar (previstas)» y el total
   * estimado). Sin pendientes no viene y el pie es solo `footer`.
   */
  footerRows?: { label: string; value: string }[]
  emptyText: string
  /** Minutos trabajados / registrados (sin lo previsto). */
  totalMinutes: number
  /** P36 (D-03): minutos previstos de los turnos asignados sin trabajar. */
  pendingMinutes: number
  /** P36 (D-01): cantidad de turnos asignados sin trabajar. */
  pendingCount: number
  /** P36 (D-08): cantidad de días en blanco («Sin registrar») de las jornadas. */
  blankDaysCount: number
}

export interface AttendanceSheetModel {
  title: string
  facts: { label: string; value: string }[]
  sections: AttendanceSheetSection[]
  /** Suma de las secciones, solo cuando hay más de una (CJ-34). */
  grandTotal?: { label: string; value: string }
  /** Solo lo trabajado o registrado (como siempre). */
  totalMinutes: number
  /** P36: lo trabajado más lo previsto de los turnos asignados sin trabajar. */
  estimatedMinutes: number
  signers: string[]
  consentText: string
  /** Notas al pie (OF-22: cierre automático), solo las que corresponden. */
  notes: string[]
  documentTitle: string
}

export const ATTENDANCE_SHEET_TITLE = 'Detalle de asistencia'
export const WORKDAYS_SHEET_TITLE = 'Detalle de jornadas'
export const ATTENDANCE_AND_WORKDAYS_TITLE = 'Detalle de asistencia y jornadas'
// Texto único (con o sin licencias e inasistencias): la hoja las puede incluir.
export const ATTENDANCE_CONSENT_TEXT =
  'Las partes prestan conformidad con el detalle de horas, licencias e inasistencias consignado.'

export const WORKDAYS_CONSENT_TEXT =
  'Las partes prestan conformidad con el detalle de jornadas y horas consignado.'

/** Quién firma por la persona, según sus roles. */
export function personSignerLabel(roleLabels: string[]): string {
  return roleLabels.length > 0
    ? roleLabels
        .join(' y ')
        .toLowerCase()
        .replace(/^./, (c) => c.toUpperCase())
    : 'Persona'
}

/** Etiquetas de rol para el imprimible (solo empleado y supervisor). */
export function printRoleLabels(roles: Role[]): string[] {
  return roles
    .filter((role) => role === 'employee' || role === 'supervisor')
    .map((role) => ROLE_LABELS[role])
}

/**
 * Novedad de una inasistencia. Si fue avisada como ausencia:
 * «Inasistencia — con certificado — Enfermedad». Si no tuvo aviso queda el
 * texto de siempre («Inasistencia: sin fichaje de inicio»).
 */
export function absenceSheetNote(row: AttendanceBoardRow): string {
  if (row.status === 'absence_notified' && row.lastNoticeKind === 'absence') {
    const certificate =
      row.lastNoticeHasCertificate === true
        ? 'con certificado'
        : row.lastNoticeHasCertificate === false
          ? 'sin certificado'
          : 'certificado sin indicar'
    return `Inasistencia — ${certificate} — ${absenceReasonText(row)}`
  }
  return absenceDetail(row)
}

/**
 * OD-19: texto de un día de licencia dentro de la tabla: «Licencia —
 * Vacaciones» (o «Licencia — Sin motivo»). La fila ya lleva la fecha.
 */
export function leaveDayNote(leave: Pick<EmployeeLeave, 'reason'>): string {
  return `Licencia — ${leave.reason?.trim() || 'Sin motivo'}`
}

/**
 * OD-19: cada día corrido de una licencia dentro del período (extremos
 * incluidos). Una licencia abierta llega hasta el fin del período o hasta
 * hoy, lo que ocurra primero (los días futuros no se conocen).
 */
export function leaveDatesInPeriod(
  leave: Pick<EmployeeLeave, 'startsOn' | 'endsOn'>,
  from: string,
  to: string,
  today: string,
): string[] {
  const start = leave.startsOn > from ? leave.startsOn : from
  let end = leave.endsOn ?? (today < to ? today : to)
  if (end > to) {
    end = to
  }
  const dates: string[] = []
  for (let date = start; date <= end; date = addDaysToIsoDate(date, 1)) {
    dates.push(date)
  }
  return dates
}

/**
 * Es una inasistencia (AJ2-14): servicio sin fichaje de inicio, con aviso de
 * ausencia o con la franja ya terminada (ver `isAbsence`). Las supervisiones
 * no se tratan acá.
 */
export function isAbsenceEntry(
  entry: AttendanceDetailEntry,
  now: Date,
): boolean {
  return entry.kind === 'service' && isAbsence(entry.row, now)
}

/**
 * Qué filas entran en la hoja: las que tienen un inicio registrado (trabajo
 * efectivo o en curso) y, desde AJ2-14, las inasistencias (turnos asignados
 * sin inicio cuya franja terminó, o con aviso de ausencia). Quedan afuera los
 * turnos cancelados, las asignaciones quitadas y los turnos que todavía no
 * empezaron.
 */
export function printableEntries(
  entries: AttendanceDetailEntry[],
  now: Date = new Date(),
): AttendanceDetailEntry[] {
  // P45 (D-03): una asignación quitada (aunque conserve fichajes) no va en la planilla.
  return entries.filter(
    (entry) =>
      entry.row.removedAt == null &&
      (entryCheckIn(entry) != null || isAbsenceEntry(entry, now)),
  )
}

// -------------------------------------------------------------------------
// Turnos asignados sin trabajar (P36, D-01 a D-05)
// -------------------------------------------------------------------------

export const PENDING_NOTE_TEXT = 'Asignado, sin trabajar'
export const PENDING_SHEET_NOTE =
  'Los turnos marcados “Asignado, sin trabajar” todavía no se realizaron: sus horas son las previstas en la franja.'
export const BLANK_WORKDAY_TEXT = 'Sin registrar'
export const BLANK_WORKDAYS_SHEET_NOTE =
  'Los días “Sin registrar” de las jornadas todavía no tienen jornada: se completan a mano.'

/**
 * P36 (D-01): turno asignado pendiente. Turno no cancelado, asignación no
 * quitada, sin inicio, sin aviso de ausencia y con la franja sin terminar:
 * justo lo contrario de `isAbsence` sin inicio (mismas exclusiones).
 */
export function isPendingEntry(
  entry: AttendanceDetailEntry,
  now: Date,
): boolean {
  const row = entry.row
  return (
    row.shiftStatus !== 'cancelled' &&
    row.removedAt == null &&
    row.checkInAt == null &&
    row.status !== 'absence_notified' &&
    !isAbsence(row, now)
  )
}

/**
 * P36 (D-03): minutos previstos de la franja. Una franja que cruza la
 * medianoche (fin <= inicio) suma el día siguiente. Un turno abierto no tiene
 * duración prevista (null).
 */
export function plannedMinutes(entry: AttendanceDetailEntry): number | null {
  const { startTime, endTime, openEnded } = entry.row
  if (openEnded || !endTime) {
    return null
  }
  const toMinutes = (time: string) =>
    Number(time.slice(0, 2)) * 60 + Number(time.slice(3, 5))
  const start = toMinutes(startTime)
  let end = toMinutes(endTime)
  if (end <= start) {
    end += 24 * 60
  }
  return end - start
}

function formatPeriodDate(isoDate: string): string {
  return formatCalendarDate(isoDate)
}

// -------------------------------------------------------------------------
// Jornadas del coordinador (P24.4, CJ-19, CJ-34)
// -------------------------------------------------------------------------

export const WORKDAYS_SECTION_HEADING = 'Jornadas como coordinador'
export const SERVICES_SECTION_HEADING = 'Turnos como empleado'
export const AUTO_CLOSED_MARK = 'Cerrada automáticamente'
export const CORRECTED_MARK = 'Corregida'

/** Texto de las pausas de una jornada: «12:00 a 12:35 (35 min) — motivo». */
export function workdayPausesText(workday: AdminWorkday): string {
  if (workday.pauses.length === 0) {
    return '—'
  }
  return workday.pauses
    .map((pause) => {
      const range = pause.endsAt
        ? `${formatTime(pause.startsAt)} a ${formatTime(pause.endsAt)} (${formatMinutes(pause.minutes)})`
        : `desde ${formatTime(pause.startsAt)}`
      return pause.reason ? `${range} — ${pause.reason}` : range
    })
    .join('; ')
}

/** Marcas de la jornada: «Cerrada automáticamente» (CJ-31) y «Corregida» (CJ-32). */
export function workdayMarks(workday: AdminWorkday): string {
  return [
    workday.autoClosed ? AUTO_CLOSED_MARK : '',
    workday.corrected ? CORRECTED_MARK : '',
  ]
    .filter(Boolean)
    .join(' · ')
}

/** Mapa `shiftId → nombres «Nombre Apellido»` de las personas asignadas al turno (P42.1, D-04). */
export type SupervisedNamesByShift = Record<string, string[]>

export const SUPERVISION_LABEL = 'Supervisión'
export const SUPERVISIONS_SHEET_NOTE =
  'La duración de las supervisiones está incluida en la jornada: no se suma al total.'

/** Fila de supervisión: «Cliente · Sede», y debajo «Sin cerrar» si quedó abierta. */
export function workdaySupervisionDetail(
  supervision: AdminWorkday['supervisions'][number],
): string {
  const where = [supervision.clientName, supervision.siteName]
    .filter(Boolean)
    .join(' · ')
  return supervision.unclosed ? `${where}\nSin cerrar` : where
}

/** «2 supervisiones, 1 h 40 min» (suma de las duraciones); vacío si no hay supervisiones. */
export function workdaySupervisionsSummary(
  supervisions: AdminWorkday['supervisions'],
): string {
  if (supervisions.length === 0) {
    return ''
  }
  const minutes = supervisions.reduce(
    (total, item) => total + (item.durationMinutes ?? 0),
    0,
  )
  const count =
    supervisions.length === 1
      ? '1 supervisión'
      : `${supervisions.length} supervisiones`
  return `${count}, ${formatMinutes(minutes)}`
}

/** Duración bruta de la jornada (de inicio a fin); en curso, «—». */
function workdayGrossText(workday: AdminWorkday): string {
  if (!workday.endedAt) {
    return '—'
  }
  const minutes = Math.round(
    (new Date(workday.endedAt).getTime() -
      new Date(workday.startedAt).getTime()) /
      60_000,
  )
  return formatMinutes(Math.max(0, minutes))
}

const WORKDAY_COLUMNS: PrintColumn[] = [
  { key: 'date', header: 'Fecha' },
  { key: 'detail', header: 'Detalle', wrap: true },
  { key: 'supervised', header: 'Personal supervisado', wrap: true },
  { key: 'start', header: 'Inicio' },
  { key: 'end', header: 'Fin' },
  { key: 'pauses', header: 'Pausas', wrap: true },
  { key: 'duration', header: 'Duración', align: 'right' },
  { key: 'hours', header: 'Horas netas', align: 'right' },
]

/**
 * Sección de jornadas: una fila sombreada por día y, debajo, sus supervisiones
 * por hora de inicio (P42.1). P36 (D-08): con `period`, suma una fila en
 * blanco («Sin registrar») por cada día desde hoy (o `from`, si es posterior)
 * hasta `to` sin jornada registrada. El total sigue siendo lo registrado.
 * `supervisedNames` (shiftId → nombres) completa «Personal supervisado».
 */
export function buildWorkdaysSection(
  workdays: AdminWorkday[],
  footerLabel: string,
  heading?: string,
  period?: { from: string; to: string; now?: Date },
  supervisedNames?: SupervisedNamesByShift,
): AttendanceSheetSection {
  const shadedRows: Record<string, boolean> = {}
  const cellTones: AttendanceSheetSection['cellTones'] = {}
  const groups: { date: string; sort: string; rows: PrintRowData[] }[] = []
  for (const workday of workdays) {
    const workdayKey = `workday-${workday.id}`
    const marks = workdayMarks(workday)
    const summary = workdaySupervisionsSummary(workday.supervisions)
    const detail = [marks ? `Jornada · ${marks}` : 'Jornada', summary]
      .filter(Boolean)
      .join('\n')
    shadedRows[workdayKey] = true
    const rows: PrintRowData[] = [
      {
        key: workdayKey,
        date: formatCalendarDate(workday.workDate),
        detail,
        supervised: '—',
        start: formatTime(workday.startedAt),
        end: workday.endedAt ? formatTime(workday.endedAt) : 'En curso',
        pauses: workdayPausesText(workday),
        duration: workdayGrossText(workday),
        hours: formatMinutes(workday.workedMinutes),
      },
    ]
    const ordered = [...workday.supervisions].sort((a, b) =>
      (a.checkInAt ?? '9').localeCompare(b.checkInAt ?? '9'),
    )
    for (const supervision of ordered) {
      const key = `supervision-${supervision.supervisionId}`
      const names = supervisedNames?.[supervision.shiftId] ?? []
      cellTones[key] = {
        date: 'muted',
        ...(supervision.unclosed ? { detail: 'warning' as const } : {}),
      }
      rows.push({
        key,
        date: SUPERVISION_LABEL,
        detail: workdaySupervisionDetail(supervision),
        supervised: names.length > 0 ? names.join(', ') : '—',
        start: supervision.checkInAt ? formatTime(supervision.checkInAt) : '—',
        end: supervision.checkOutAt ? formatTime(supervision.checkOutAt) : '—',
        pauses: '',
        duration:
          supervision.durationMinutes != null
            ? formatMinutes(supervision.durationMinutes)
            : '—',
        hours: '',
      })
    }
    groups.push({ date: workday.workDate, sort: workday.startedAt, rows })
  }
  let blankDaysCount = 0
  if (period) {
    const today = todayInBuenosAires(period.now ?? new Date())
    const registered = new Set(workdays.map((workday) => workday.workDate))
    const first = period.from > today ? period.from : today
    for (
      let date = first;
      date <= period.to;
      date = addDaysToIsoDate(date, 1)
    ) {
      if (registered.has(date)) {
        continue
      }
      blankDaysCount += 1
      groups.push({
        date,
        sort: '',
        rows: [
          {
            key: `workday-blank-${date}`,
            date: formatCalendarDate(date),
            detail: BLANK_WORKDAY_TEXT,
            supervised: '',
            start: '',
            end: '',
            pauses: '',
            duration: '',
            hours: '',
          },
        ],
      })
    }
  }
  groups.sort(
    (a, b) => a.date.localeCompare(b.date) || a.sort.localeCompare(b.sort),
  )
  const totalMinutes = sumWorkdayMinutes(workdays)
  return {
    key: 'workdays',
    heading,
    columns: WORKDAY_COLUMNS,
    rows: groups.flatMap((group) => group.rows),
    spans: {},
    shadedRows,
    cellTones,
    hasSupervisions: workdays.some((item) => item.supervisions.length > 0),
    footer: { label: footerLabel, value: formatMinutes(totalMinutes) },
    emptyText: 'No hay jornadas registradas en este período.',
    totalMinutes,
    pendingMinutes: 0,
    pendingCount: 0,
    blankDaysCount,
  }
}

/**
 * Arma el contenido de la hoja de asistencia: datos de la persona, período,
 * las tablas (turnos como empleado y/o jornadas como coordinador), totales y
 * los dos espacios de firma. Con las dos secciones, cada una lleva su total y
 * al final va la suma (CJ-34).
 */
export function buildAttendanceSheet(input: {
  person: AttendanceSheetPerson
  from: string
  to: string
  entries: AttendanceDetailEntry[]
  /** Licencias de la persona: las del período se intercalan en la tabla, sin horas. */
  leaves?: EmployeeLeave[]
  /**
   * Jornadas del período de un coordinador (CJ-19). Si viene (aunque vacío),
   * la hoja lleva la sección de jornadas.
   */
  workdays?: AdminWorkday[]
  /** Si lleva la sección de turnos como empleado. Por omisión, sí. */
  includeServices?: boolean
  /** P42.1: personas asignadas a cada turno supervisado (shiftId → nombres). */
  supervisedNames?: SupervisedNamesByShift
  /** Inyectable para tests; por defecto el momento de armar la hoja. */
  now?: Date
}): AttendanceSheetModel {
  const includeServices = input.includeServices ?? true
  const hasWorkdays = input.workdays != null
  const both = includeServices && hasWorkdays
  const sections: AttendanceSheetSection[] = []
  const now = input.now ?? new Date()
  let absencesCount = 0
  let leavesCount = 0

  if (includeServices) {
    const services = buildServicesSection(input, both)
    sections.push(services.section)
    absencesCount = services.absencesCount
    leavesCount = services.leavesCount
  }
  if (input.workdays) {
    sections.push(
      buildWorkdaysSection(
        input.workdays,
        both ? 'Total como coordinador' : 'Total del período',
        both ? WORKDAYS_SECTION_HEADING : undefined,
        { from: input.from, to: input.to, now },
        input.supervisedNames,
      ),
    )
  }

  const totalMinutes = sections.reduce(
    (total, section) => total + section.totalMinutes,
    0,
  )
  const pendingCount = sections.reduce(
    (total, section) => total + section.pendingCount,
    0,
  )
  const blankDaysCount = sections.reduce(
    (total, section) => total + section.blankDaysCount,
    0,
  )
  const pendingMinutes = sections.reduce(
    (total, section) => total + section.pendingMinutes,
    0,
  )
  const estimatedMinutes = totalMinutes + pendingMinutes
  const title = both
    ? ATTENDANCE_AND_WORKDAYS_TITLE
    : includeServices
      ? ATTENDANCE_SHEET_TITLE
      : WORKDAYS_SHEET_TITLE
  // OF-22: hay al menos un fin registrado por el cierre automático en la tabla de turnos.
  const hasAutoClosed =
    includeServices &&
    printableEntries(input.entries, now).some(
      (entry) =>
        entryCheckOut(entry) != null && entry.row.checkOutAutoClosed === true,
    )
  const fullPeriod = `${formatPeriodDate(input.from)} al ${formatPeriodDate(input.to)}`
  return {
    title,
    facts: [
      { label: 'Nombre y Apellido', value: input.person.name },
      { label: 'DNI', value: input.person.dni || '—' },
      { label: 'Legajo', value: String(input.person.employeeNumber) },
      { label: 'Rol', value: input.person.roleLabels.join(', ') || '—' },
      { label: 'Período', value: fullPeriod },
      ...(absencesCount > 0
        ? [{ label: 'Inasistencias', value: String(absencesCount) }]
        : []),
      ...(leavesCount > 0
        ? [{ label: 'Licencias', value: String(leavesCount) }]
        : []),
      ...(pendingCount > 0
        ? [
            {
              label: 'Turnos asignados sin trabajar',
              value: String(pendingCount),
            },
          ]
        : []),
      ...(input.workdays
        ? [{ label: 'Jornadas', value: String(input.workdays.length) }]
        : []),
    ],
    sections,
    grandTotal: both
      ? {
          label:
            pendingCount > 0
              ? 'Total general estimado (empleado y coordinador)'
              : 'Total general (empleado y coordinador)',
          value: formatMinutes(estimatedMinutes),
        }
      : undefined,
    totalMinutes,
    estimatedMinutes,
    signers: ['Responsable (administración)', input.person.signerLabel],
    consentText: includeServices
      ? ATTENDANCE_CONSENT_TEXT
      : WORKDAYS_CONSENT_TEXT,
    notes: [
      ...(hasAutoClosed ? [AUTO_CLOSED_NOTE] : []),
      ...(pendingCount > 0 ? [PENDING_SHEET_NOTE] : []),
      ...(blankDaysCount > 0 ? [BLANK_WORKDAYS_SHEET_NOTE] : []),
      ...(sections.some((section) => section.hasSupervisions)
        ? [SUPERVISIONS_SHEET_NOTE]
        : []),
    ],
    documentTitle: `${title} - ${input.person.name} - ${input.from} al ${input.to}`,
  }
}

function buildServicesSection(
  input: {
    from: string
    to: string
    entries: AttendanceDetailEntry[]
    leaves?: EmployeeLeave[]
    now?: Date
  },
  withHeading: boolean,
): {
  section: AttendanceSheetSection
  absencesCount: number
  leavesCount: number
} {
  const now = input.now ?? new Date()
  // P36 (D-01): además de lo trabajado y las inasistencias, los turnos
  // asignados pendientes (sin inicio y con la franja sin terminar).
  const lines = [
    ...printableEntries(input.entries, now),
    ...input.entries.filter((entry) => isPendingEntry(entry, now)),
  ]
  const leaves = (input.leaves ?? []).filter(
    (leave) =>
      leave.deletedAt == null &&
      leaveOverlapsPeriod(leave, input.from, input.to),
  )
  // Cada fila de la tabla (turno o día de licencia) con su clave de orden:
  // fecha y hora de inicio. Cada licencia ocupa una fila por cada día corrido
  // dentro del período (OD-19), antes de los turnos de ese día.
  const today = todayInBuenosAires(now)
  type Line =
    | {
        type: 'entry'
        date: string
        sortTime: string
        entry: AttendanceDetailEntry
      }
    | { type: 'leave'; date: string; sortTime: string; leave: EmployeeLeave }
  const allLines: Line[] = [
    ...lines.map((entry): Line => ({
      type: 'entry',
      date: entry.date,
      sortTime: entry.startTime,
      entry,
    })),
    ...leaves.flatMap((leave) =>
      leaveDatesInPeriod(leave, input.from, input.to, today).map(
        (date): Line => ({ type: 'leave', date, sortTime: '', leave }),
      ),
    ),
  ].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.sortTime.localeCompare(b.sortTime) ||
      (a.type === 'leave' ? a.leave.id : a.entry.key).localeCompare(
        b.type === 'leave' ? b.leave.id : b.entry.key,
      ),
  )
  const pending = lines.filter((entry) => isPendingEntry(entry, now))
  const totalMinutes = sumWorkedMinutes(lines)
  const pendingMinutes = pending.reduce(
    (total, entry) => total + (plannedMinutes(entry) ?? 0),
    0,
  )
  const absencesCount = lines.filter((entry) =>
    isAbsenceEntry(entry, now),
  ).length

  const columns: PrintColumn[] = [
    { key: 'date', header: 'Fecha' },
    { key: 'client', header: 'Cliente', wrap: true },
    { key: 'site', header: 'Sede', wrap: true },
    { key: 'franja', header: 'Franja' },
    { key: 'start', header: 'Inicio' },
    { key: 'end', header: 'Fin' },
    // B1 (B-20): validación por ubicación, solo el resultado, sin coordenadas.
    { key: 'geo', header: 'Validación' },
    { key: 'novelty', header: 'Observaciones', wrap: true },
    { key: 'hours', header: 'Horas', align: 'right' },
  ]

  const spans: Record<string, PrintRowSpan> = {}
  const rows: PrintRowData[] = allLines.map((line) => {
    if (line.type === 'leave') {
      const leaveKey = `leave-${line.leave.id}-${line.date}`
      spans[leaveKey] = { from: 'client', to: 'novelty' }
      return {
        key: leaveKey,
        date: formatPeriodDate(line.date),
        // La observación va en la celda unida que arranca en Cliente y llega hasta Observaciones (`spans`).
        client: leaveDayNote(line.leave),
        site: '',
        franja: '',
        start: '',
        end: '',
        geo: '',
        novelty: '',
        hours: '—',
      }
    }
    const entry = line.entry
    const checkIn = entryCheckIn(entry)
    const checkOut = entryCheckOut(entry)
    const worked = entryWorkedMinutes(entry)
    const absent = isAbsenceEntry(entry, now)
    if (isPendingEntry(entry, now)) {
      // P36 (D-02, D-03): inicio, fin y validación en blanco para completar a mano; horas previstas entre paréntesis.
      const planned = plannedMinutes(entry)
      return {
        key: entry.key,
        date: formatPeriodDate(entry.date),
        client: entry.row.clientName,
        site: entry.row.siteName,
        franja: entryFranja(entry),
        start: '',
        end: '',
        geo: '',
        novelty: joinObservations(
          PENDING_NOTE_TEXT,
          entry.row.shiftObservation,
        ),
        hours: planned != null ? `(${formatMinutes(planned)})` : '—',
      }
    }
    return {
      key: entry.key,
      date: formatPeriodDate(entry.date),
      client: entry.row.clientName,
      site: entry.row.siteName,
      franja: entryFranja(entry),
      start: checkIn ? formatTime(checkIn) : '—',
      end: checkOut
        ? withAutoClosedStar(
            formatTime(checkOut),
            entry.row.checkOutAutoClosed === true,
          )
        : '—',
      geo: geoPrintText(entry.row.checkInGeo, entry.row.checkOutGeo),
      // AJ2-15: la observación del turno (si tiene tildado «mostrar en la impresión») va junto a la novedad.
      novelty: joinObservations(
        absent ? absenceSheetNote(entry.row) : '',
        entry.row.shiftObservation,
      ),
      hours: worked != null ? formatMinutes(worked) : '—',
    }
  })

  const hasPending = pending.length > 0
  const workedLabel = withHeading ? 'Total como empleado' : 'Total del período'
  const estimatedLabel = withHeading
    ? 'Total estimado como empleado'
    : 'Total estimado del período'
  return {
    absencesCount,
    leavesCount: leaves.length,
    section: {
      key: 'services',
      heading: withHeading ? SERVICES_SECTION_HEADING : undefined,
      columns,
      rows,
      spans,
      footer: hasPending
        ? {
            label: estimatedLabel,
            value: formatMinutes(totalMinutes + pendingMinutes),
          }
        : { label: workedLabel, value: formatMinutes(totalMinutes) },
      footerRows: hasPending
        ? [
            { label: 'Horas trabajadas', value: formatMinutes(totalMinutes) },
            {
              label: 'Asignadas sin trabajar (previstas)',
              value: formatMinutes(pendingMinutes),
            },
            {
              label: estimatedLabel,
              value: formatMinutes(totalMinutes + pendingMinutes),
            },
          ]
        : undefined,
      emptyText: 'No hay horas registradas en este período.',
      totalMinutes,
      pendingMinutes,
      pendingCount: pending.length,
      blankDaysCount: 0,
    },
  }
}
