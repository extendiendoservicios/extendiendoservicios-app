import type { CorrectionShiftRef, SecurityEventType } from '@/api/settings'
import { formatTime } from '@/lib/format'
import { whenText, whereText } from '@/features/shifts/existingShift'

/**
 * Etiquetas en español de `security_event_type` (ADM-31, USERS-016).
 * `04_Modelo_de_Datos.md` sección 3 remite a la sección 2.6 para el detalle
 * del enum, pero no fija una etiqueta de pantalla para cada valor (a
 * diferencia de otros enums, que sí la traen en esa tabla) -- se definen acá
 * (decisión menor, ver el reporte del encargo).
 */
export const SECURITY_EVENT_TYPE_LABELS: Record<SecurityEventType, string> = {
  sign_in: 'Inicio de sesión',
  sign_in_failed: 'Inicio de sesión fallido',
  user_created: 'Usuario creado',
  user_deactivated: 'Usuario desactivado',
  user_reactivated: 'Usuario reactivado',
  password_reset_by_admin: 'Contraseña reseteada por administración',
  sessions_revoked: 'Sesiones cerradas',
  roles_changed: 'Roles modificados',
  capabilities_changed: 'Capacidades modificadas',
  email_changed: 'Email modificado',
  admin_action_rejected: 'Intento de acción administrativa rechazado',
  name_changed: 'Nombre modificado',
  service_deleted: 'Servicio eliminado',
  attendance_time_corrected: 'Hora de fichaje corregida',
  geo_validation_overridden: 'Validación por ubicación corregida',
  geofence_radius_changed: 'Radio de validación modificado',
  media_deleted: 'Fotos o videos eliminados',
  workday_corrected: 'Jornada de coordinador corregida',
  workday_auto_closed: 'Jornada de coordinador cerrada automáticamente',
  stock_movement_voided: 'Movimiento de stock anulado',
  supply_price_changed: 'Precio de insumo modificado',
  credentials_viewed: 'Contraseña consultada por administración',
  password_changed_by_user: 'Contraseña cambiada por la propia persona',
  record_deleted: 'Registro eliminado',
  assignment_corrected: 'Asignación corregida',
}

export const SECURITY_EVENT_TYPES: SecurityEventType[] = [
  'sign_in',
  'sign_in_failed',
  'user_created',
  'user_deactivated',
  'user_reactivated',
  'password_reset_by_admin',
  'sessions_revoked',
  'roles_changed',
  'capabilities_changed',
  'email_changed',
  'admin_action_rejected',
  'name_changed',
  'service_deleted',
  'attendance_time_corrected',
  'geo_validation_overridden',
  'geofence_radius_changed',
  'media_deleted',
  'workday_corrected',
  'workday_auto_closed',
  'stock_movement_voided',
  'supply_price_changed',
  'credentials_viewed',
  'password_changed_by_user',
  'record_deleted',
  'assignment_corrected',
]

/** Etiquetas de la entidad que dejó un `record_deleted` (P27.7, OD-23). */
const DELETED_ENTITY_LABELS: Record<string, string> = {
  shift: 'Turno',
  service: 'Servicio',
  service_shifts: 'Turnos de un servicio',
  site: 'Sede',
  client: 'Cliente',
  employee: 'Empleado',
  auth_user: 'Usuario de acceso',
}

/**
 * Texto de la columna «Detalle» de ADM-31. Hoy solo `record_deleted` lo
 * necesita: «Cliente «ACME»»; el turno suma cliente y personas (D-07). Para el resto devuelve `null` (la celda muestra
 * un guion).
 */
export function describeSecurityEventDetail(
  event: {
    eventType: SecurityEventType
    details: Record<string, unknown> | null
  },
  shifts?: CorrectionShiftLookup,
): string | null {
  if (event.eventType === 'assignment_corrected' && event.details) {
    return describeAssignmentCorrection(event.details, shifts)
  }
  if (event.eventType !== 'record_deleted' || !event.details) {
    return null
  }
  const entity =
    typeof event.details.entity === 'string' ? event.details.entity : null
  const name =
    typeof event.details.name === 'string' && event.details.name !== ''
      ? event.details.name
      : null
  const label = entity ? (DELETED_ENTITY_LABELS[entity] ?? entity) : null
  const base = label && name ? `${label} «${name}»` : (label ?? name)
  if (entity === 'shift' && base) {
    // D-07: eventos nuevos suman el cliente y las personas asignadas.
    const clientName =
      typeof event.details.client_name === 'string' &&
      event.details.client_name.trim() !== ''
        ? event.details.client_name.trim()
        : null
    const people = Array.isArray(event.details.people)
      ? event.details.people.filter(
          (person): person is string =>
            typeof person === 'string' && person.trim() !== '',
        )
      : []
    return [base, clientName, people.length > 0 ? people.join(', ') : null]
      .filter((part): part is string => part !== null)
      .join(' · ')
  }
  return base
}

/** Turnos ya leídos, por id. Sin el mapa (todavía no llegó o falló) no se nombran los turnos. */
export type CorrectionShiftLookup = ReadonlyMap<string, CorrectionShiftRef>

const MISSING_SHIFT_TEXT = 'un turno que ya no existe'

/** «Clínica del Parque · Olivos, mié 6 ene 09:30–12:30». */
export function describeCorrectionShift(shift: CorrectionShiftRef): string {
  const info = {
    shiftId: shift.id,
    clientName: shift.clientName,
    siteName: shift.siteName,
    shiftDate: shift.shiftDate,
    startTime: shift.startTime,
    endTime: shift.endTime,
    openEnded: shift.openEnded,
    serviceName: null,
    assigned: [],
  }
  const where = whereText(info)
  const when = whenText(info).replace(' · ', ' ')
  return [where, when].filter((part) => part !== '').join(', ')
}

/**
 * P45.2c (D-09): de qué turno salió la persona y a cuál pasó. Un id que no
 * está en lo leído (turno eliminado o ilegible) se dice «un turno que ya no
 * existe»; el resto del detalle sigue saliendo igual.
 */
function describeCorrectionRoute(
  details: Record<string, unknown>,
  shifts?: CorrectionShiftLookup,
): string | null {
  if (!shifts) {
    return null
  }
  const text = (id: unknown): string | null => {
    if (typeof id !== 'string' || id === '') {
      return null
    }
    const shift = shifts.get(id)
    return shift ? describeCorrectionShift(shift) : MISSING_SHIFT_TEXT
  }
  const from = text(details.shift_id)
  const to = text(details.target_shift_id)
  if (from && to) {
    return `De ${from}, a ${to}`
  }
  if (from) {
    return `Del turno ${from}`
  }
  return to ? `A ${to}` : null
}

/** Hora de un instante ISO en hora de Argentina, o `null` si no es una fecha válida. */
function correctionTime(value: unknown): string | null {
  if (typeof value !== 'string' || Number.isNaN(Date.parse(value))) {
    return null
  }
  return formatTime(value)
}

/**
 * P45.2 (D-09): texto del detalle de «Asignación corregida». La persona ya
 * figura en la columna «Objetivo»; acá va qué se hizo, las horas (siempre en
 * hora de Argentina) y el motivo.
 */
export function describeAssignmentCorrection(
  details: Record<string, unknown>,
  shifts?: CorrectionShiftLookup,
): string {
  const parts: string[] = []
  const action = details.action
  const targetKind = details.target_kind
  if (action === 'move') {
    const destination = details.target_created
      ? 'Pasó a un turno nuevo'
      : 'Pasó a otro turno'
    parts.push(
      targetKind === 'past' ? `${destination} (ya realizado)` : destination,
    )
  } else if (action === 'remove') {
    parts.push('Quitó del turno')
  }
  const route = describeCorrectionRoute(details, shifts)
  if (route) {
    parts.push(route)
  }
  const oldIn = correctionTime(details.old_check_in_at)
  const oldOut = correctionTime(details.old_check_out_at)
  if (oldIn) {
    parts.push(`Fichaba ${oldIn}${oldOut ? ` a ${oldOut}` : ' (sin salida)'}`)
  }
  const newIn = correctionTime(details.new_check_in_at)
  const newOut = correctionTime(details.new_check_out_at)
  if (newIn) {
    parts.push(`Horas cargadas ${newIn}${newOut ? ` a ${newOut}` : ''}`)
  }
  if (details.raised_required_staff === true) {
    parts.push('Se aumentó la dotación del destino')
  }
  if (details.via === 'cancel_shift_with_moves') {
    parts.push('Al cancelar el turno')
  }
  if (typeof details.reason === 'string' && details.reason.trim() !== '') {
    parts.push(`Motivo: ${details.reason.trim()}`)
  }
  return parts.join(' · ')
}
