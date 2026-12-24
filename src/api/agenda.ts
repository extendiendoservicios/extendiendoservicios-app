import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { fromPostgrestError } from './errors'

/**
 * `src/api/agenda.ts` (P37.2): la pizarra mensual de la Agenda (migración
 * 0092, AG-01..AG-20). Solo dueños y administradores; los demás reciben
 * `FORBIDDEN`. La lectura es directa por PostgREST (RLS de solo lectura) y toda
 * la escritura va por RPC `security definer`.
 *
 * P40 (migración 0095): la pizarra es personal y se puede compartir. La lectura
 * va por la vista `v_agenda_items` (autor, destinatarios) y compartir por
 * `share_agenda_item` / `unshare_agenda_item`.
 *
 * Códigos de error (`hint`): `FORBIDDEN`, `AGENDA_ITEM_NOT_FOUND`,
 * `AGENDA_SHARE_INVALID_RECIPIENT`,
 * `INVALID_AGENDA_KIND`, `INVALID_COLOR`, `INVALID_BUDGET`, `INVALID_DATE`,
 * `INVALID_SLOT`, `INVALID_DATE_RANGE` y `INVALID_TIME_RANGE` (fechas u horario
 * de una nota, P44), `INVALID_STATUS`, `EMPTY_AGENDA_ITEM`, `INVALID_AGENDA_TEXT` (más de 1000
 * caracteres), `CLIENT_NOT_FOUND` y `EMPLOYEE_NOT_FOUND`.
 *
 * P45 (migración 0100, D-12 a D-17): repetir eventos. Códigos de las series:
 * `INVALID_SERIES_MODE`, `INVALID_DATES`, `INVALID_WEEKDAYS`,
 * `INVALID_WEEKS_OF_MONTH`, `SERIES_RANGE_INVALID`, `SERIES_RANGE_TOO_LONG`,
 * `SERIES_TOO_MANY`, `SERIES_EMPTY`, `AGENDA_ITEM_ALREADY_REPEATED`,
 * `AGENDA_NOT_IN_SERIES` y `AGENDA_SERIES_NOT_FOUND`.
 */

export type AgendaKind = 'evento' | 'nuevo' | 'nota'

/** Estado de un elemento (P44, D-07): pendiente, resuelto (tilde) o cancelado (cruz). */
export type AgendaStatus = 'pending' | 'done' | 'cancelled'

/** Tope del texto de una nota (AG-10, el servidor también lo exige). */
export const AGENDA_TEXT_MAX_LENGTH = 1000

type AgendaItemRow = Database['public']['Tables']['agenda_items']['Row']
type AgendaViewRow = Database['public']['Views']['v_agenda_items']['Row']

/** Persona con la que se compartió un elemento (`shared_with` de la vista). */
export interface AgendaSharedPerson {
  id: string
  name: string
}

export interface AgendaItem {
  id: string
  kind: AgendaKind
  /** Primer día del mes (`YYYY-MM-01`). */
  month: string
  /** Solo eventos: `YYYY-MM-DD`. */
  day: string | null
  /** Solo nuevos: columna 0–6. */
  slot: number | null
  position: number
  // evento
  workType: string | null
  timeText: string | null
  place: string | null
  clientPerson: string | null
  people: string | null
  // nuevo
  placeName: string | null
  clientName: string | null
  address: string | null
  daysHours: string | null
  budget: number | null
  // evento y nuevo
  observation: string | null
  // nota
  body: string | null
  /** Estado (P44, D-07). `resolved` queda como derivado: `status !== 'pending'`. */
  status: AgendaStatus
  resolved: boolean
  // nota con fechas y horario (P44, D-01)
  /** «Recordar desde» (`YYYY-MM-DD`) o `null`. */
  remindFrom: string | null
  /** «Hasta» (`YYYY-MM-DD`) o `null`. */
  remindTo: string | null
  /** Horario «de» (`HH:MM`) o `null`. */
  timeFrom: string | null
  /** Horario «a» (`HH:MM`) o `null`. */
  timeTo: string | null
  /** Borde: 0–19 o `null`. */
  borderColor: number | null
  /** Relleno: 0–19 o `null`. */
  fillColor: number | null
  /** Cliente creado desde el bloque (solo nuevos). */
  clientId: string | null
  /** Serie de repetición a la que pertenece el evento (P45, D-15) o `null`. */
  seriesId: string | null
  /** Autor del elemento (P40). `null` en lo que devuelven las RPC de escritura. */
  ownerId: string | null
  ownerName: string | null
  /** A quiénes se compartió. El autor ve a todos; un destinatario, solo a sí mismo. */
  sharedWith: AgendaSharedPerson[]
}

/** Lee el `jsonb` `[{id, name}]` de la vista, ignorando lo que no tenga esa forma. */
export function parseSharedWith(value: unknown): AgendaSharedPerson[] {
  if (!Array.isArray(value)) {
    return []
  }
  const result: AgendaSharedPerson[] = []
  for (const entry of value) {
    if (entry && typeof entry === 'object') {
      const { id, name } = entry as { id?: unknown; name?: unknown }
      if (typeof id === 'string') {
        result.push({ id, name: typeof name === 'string' ? name : '' })
      }
    }
  }
  return result
}

/** `HH:MM:SS` del servidor a `HH:MM`. */
function shortTime(value: string | null | undefined): string | null {
  return value ? value.slice(0, 5) : null
}

function normalizeStatus(
  status: string | null | undefined,
  resolved: boolean | null | undefined,
): AgendaStatus {
  if (status === 'done' || status === 'cancelled' || status === 'pending') {
    return status
  }
  return resolved ? 'done' : 'pending'
}

/** Estado, fechas y horario de una fila (tabla, vista o `get_agenda_month`). */
function statusAndDates(row: {
  status?: string | null
  resolved?: boolean | null
  remind_from?: string | null
  remind_to?: string | null
  time_from?: string | null
  time_to?: string | null
}) {
  const status = normalizeStatus(row.status, row.resolved)
  return {
    status,
    resolved: status !== 'pending',
    remindFrom: row.remind_from ?? null,
    remindTo: row.remind_to ?? null,
    timeFrom: shortTime(row.time_from),
    timeTo: shortTime(row.time_to),
  }
}

/** Fila de la vista `v_agenda_items`: todas las columnas salen nulables en los tipos. */
export function mapAgendaViewRow(row: AgendaViewRow): AgendaItem {
  return {
    id: row.id ?? '',
    kind: (row.kind ?? 'nota') as AgendaKind,
    month: row.month ?? '',
    day: row.day,
    slot: row.slot,
    position: row.position ?? 0,
    workType: row.work_type,
    timeText: row.time_text,
    place: row.place,
    clientPerson: row.client_person,
    people: row.people,
    placeName: row.place_name,
    clientName: row.client_name,
    address: row.address,
    daysHours: row.days_hours,
    budget: row.budget == null ? null : Number(row.budget),
    observation: row.observation,
    body: row.body,
    ...statusAndDates(row),
    borderColor: row.border_color,
    fillColor: row.fill_color,
    clientId: row.client_id,
    seriesId: row.series_id ?? null,
    ownerId: row.owner_id,
    ownerName: row.owner_name,
    sharedWith: parseSharedWith(row.shared_with),
  }
}

function mapAgendaItem(row: AgendaItemRow): AgendaItem {
  return {
    id: row.id,
    kind: row.kind as AgendaKind,
    month: row.month,
    day: row.day,
    slot: row.slot,
    position: row.position,
    workType: row.work_type,
    timeText: row.time_text,
    place: row.place,
    clientPerson: row.client_person,
    people: row.people,
    placeName: row.place_name,
    clientName: row.client_name,
    address: row.address,
    daysHours: row.days_hours,
    budget: row.budget == null ? null : Number(row.budget),
    observation: row.observation,
    body: row.body,
    ...statusAndDates(row),
    borderColor: row.border_color,
    fillColor: row.fill_color,
    clientId: row.client_id,
    seriesId: row.series_id ?? null,
    ownerId: row.owner_id,
    ownerName: null,
    sharedWith: [],
  }
}

/**
 * Elementos de un mes (`YYYY-MM-01`) propios y compartidos conmigo (P40), con
 * `get_agenda_month` (P44, D-02): incluye las notas cuyo rango de fechas toca
 * el mes. El servidor no garantiza el orden: lo arma el front (`agendaMonth`).
 */
export async function fetchAgendaItems(month: string): Promise<AgendaItem[]> {
  const { data, error } = await supabase.rpc('get_agenda_month', {
    p_month: month,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  // El RPC no garantiza orden: se conserva el de siempre (día, posición, carga).
  const rows = [...(data ?? [])].sort(
    (x, y) =>
      (x.day ?? '').localeCompare(y.day ?? '') ||
      (x.position ?? 0) - (y.position ?? 0) ||
      (x.created_at ?? '').localeCompare(y.created_at ?? ''),
  )
  return rows.map(mapAgendaViewRow)
}

export interface AgendaEmployeeColor {
  employeeId: string
  borderColor: number | null
  fillColor: number | null
  /** Renglón fijo de puesto o zona (AG-22), o `null`. */
  fixedLine: string | null
}

/** Color de borde y relleno de cada empleado (AG-16). */
export async function fetchAgendaEmployeeColors(): Promise<
  AgendaEmployeeColor[]
> {
  const { data, error } = await supabase
    .from('agenda_employee_colors')
    .select('employee_id, border_color, fill_color, fixed_line')
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).map((row) => ({
    employeeId: row.employee_id,
    borderColor: row.border_color,
    fillColor: row.fill_color,
    fixedLine: row.fixed_line,
  }))
}

/** Textos de un elemento. La edición los REEMPLAZA a todos: mandá siempre el ítem completo. */
export interface AgendaFields {
  workType?: string | null
  timeText?: string | null
  place?: string | null
  clientPerson?: string | null
  people?: string | null
  observation?: string | null
  placeName?: string | null
  clientName?: string | null
  address?: string | null
  daysHours?: string | null
  /** Importe en pesos o `null`. */
  budget?: number | null
  body?: string | null
  // Solo notas (P44, D-01): fechas `YYYY-MM-DD` y horario `HH:MM`, opcionales.
  remindFrom?: string | null
  remindTo?: string | null
  timeFrom?: string | null
  timeTo?: string | null
}

export interface SaveAgendaItemInput {
  /** `null` = alta; con id = edición (el tipo no cambia). */
  id: string | null
  kind: AgendaKind
  /** Primer día del mes (`YYYY-MM-01`); en eventos se deriva de `day`. */
  month: string
  /** Obligatorio en eventos. */
  day?: string | null
  /** Obligatorio en nuevos (0–6). */
  slot?: number | null
  /** `null` o ausente: al final (alta) o sin cambio (edición). */
  position?: number | null
  fields: AgendaFields
  borderColor: number | null
  fillColor: number | null
}

/** Pasa los textos al formato de `p_fields` del servidor (claves en `snake_case`). */
export function toServerFields(fields: AgendaFields): Record<string, unknown> {
  const result: Record<string, unknown> = {}
  const map: Array<[keyof AgendaFields, string]> = [
    ['workType', 'work_type'],
    ['timeText', 'time_text'],
    ['place', 'place'],
    ['clientPerson', 'client_person'],
    ['people', 'people'],
    ['observation', 'observation'],
    ['placeName', 'place_name'],
    ['clientName', 'client_name'],
    ['address', 'address'],
    ['daysHours', 'days_hours'],
    ['budget', 'budget'],
    ['body', 'body'],
    ['remindFrom', 'remind_from'],
    ['remindTo', 'remind_to'],
    ['timeFrom', 'time_from'],
    ['timeTo', 'time_to'],
  ]
  for (const [key, serverKey] of map) {
    const value = fields[key]
    if (value != null && value !== '') {
      result[serverKey] = value
    }
  }
  return result
}

// Los tipos generados piden número o texto aunque el servidor acepta `null`.
function orNull<T>(value: T | null | undefined): T {
  return (value ?? null) as T
}

/** Alta o cambio de un elemento (`save_agenda_item`). */
export async function saveAgendaItem(
  input: SaveAgendaItemInput,
): Promise<AgendaItem> {
  const { data, error } = await supabase.rpc('save_agenda_item', {
    p_id: orNull(input.id),
    p_kind: input.kind,
    p_month: input.month,
    p_day: orNull(input.day),
    p_slot: orNull(input.slot),
    p_position: orNull(input.position),
    p_fields: toServerFields(input.fields) as never,
    p_border_color: orNull(input.borderColor),
    p_fill_color: orNull(input.fillColor),
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  return mapAgendaItem(data)
}

/** Borra el elemento de forma definitiva (AG-14). */
export async function deleteAgendaItem(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_agenda_item', { p_id: id })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/** Cambia el estado: pendiente, resuelto o cancelado (P44, D-07). No toca los colores. */
export async function setAgendaItemStatus(
  id: string,
  status: AgendaStatus,
): Promise<AgendaItem> {
  const { data, error } = await supabase.rpc('set_agenda_item_status', {
    p_id: id,
    p_status: status,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  return mapAgendaItem(data)
}

/** Copia el elemento al mes siguiente, sin resolver (AG-13). */
export async function duplicateAgendaItemToNextMonth(
  id: string,
): Promise<AgendaItem> {
  const { data, error } = await supabase.rpc(
    'duplicate_agenda_item_to_next_month',
    { p_id: id },
  )
  if (error) {
    throw fromPostgrestError(error)
  }
  return mapAgendaItem(data)
}

/** Vincula un bloque de Nuevos con el cliente creado y lo marca resuelto (AG-09). */
export async function markAgendaItemClient(
  id: string,
  clientId: string,
): Promise<AgendaItem> {
  const { data, error } = await supabase.rpc('mark_agenda_item_client', {
    p_id: id,
    p_client_id: clientId,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  return mapAgendaItem(data)
}

/** Dueño o administrador activo al que se puede compartir (AP-10). */
export interface AgendaRecipient {
  id: string
  name: string
}

/**
 * Dueños y administradores activos, por nombre (AP-10). No hay RPC: se lee
 * `user_roles` con su perfil. Quien llama se saca a sí mismo en la pantalla.
 */
export async function fetchAgendaRecipients(): Promise<AgendaRecipient[]> {
  const { data, error } = await supabase
    .from('user_roles')
    .select(
      'profile_id, role, profiles!user_roles_profile_id_fkey(first_name, last_name, is_active, deleted_at)',
    )
    .in('role', ['owner', 'admin'])
  if (error) {
    throw fromPostgrestError(error)
  }
  interface RecipientProfile {
    first_name: string
    last_name: string
    is_active: boolean
    deleted_at: string | null
  }
  const byId = new Map<string, AgendaRecipient>()
  for (const row of (data ?? []) as unknown as Array<{
    profile_id: string
    profiles: RecipientProfile | RecipientProfile[] | null
  }>) {
    const profile = Array.isArray(row.profiles) ? row.profiles[0] : row.profiles
    if (!profile || !profile.is_active || profile.deleted_at) {
      continue
    }
    byId.set(row.profile_id, {
      id: row.profile_id,
      name: `${profile.first_name} ${profile.last_name}`.trim(),
    })
  }
  return [...byId.values()].sort((a, b) =>
    a.name.localeCompare(b.name, 'es', { sensitivity: 'base' }),
  )
}

/** Suma destinatarios (`share_agenda_item`): el autor y quienes ya lo recibieron. */
export async function shareAgendaItem(
  id: string,
  profileIds: string[],
): Promise<void> {
  const { error } = await supabase.rpc('share_agenda_item', {
    p_id: id,
    p_profile_ids: profileIds,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/**
 * Saca a un destinatario (`unshare_agenda_item`). El autor saca a cualquiera;
 * un destinatario solo a sí mismo («Quitar de mi pizarra»), si no `FORBIDDEN`.
 */
export async function unshareAgendaItem(
  id: string,
  profileId: string,
): Promise<void> {
  const { error } = await supabase.rpc('unshare_agenda_item', {
    p_id: id,
    p_profile_id: profileId,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/** Color de un empleado en la lista diaria; con los dos en `null` lo borra (AG-16). */
export async function setAgendaEmployeeColor(
  employeeId: string,
  border: number | null,
  fill: number | null,
): Promise<void> {
  const { error } = await supabase.rpc('set_agenda_employee_color', {
    p_employee_id: employeeId,
    p_border: orNull(border),
    p_fill: orNull(fill),
  })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/** Renglón fijo de una persona; vacío o `null` lo borra (AG-22). */
export async function setAgendaEmployeeFixedLine(
  employeeId: string,
  text: string | null,
): Promise<void> {
  const { error } = await supabase.rpc('set_agenda_employee_fixed_line', {
    p_employee_id: employeeId,
    p_text: orNull(text),
  })
  if (error) {
    throw fromPostgrestError(error)
  }
}

// -------------------------------------------------------------------------
// Lista diaria como el parte de WhatsApp (0093, AG-21 a AG-25)
// -------------------------------------------------------------------------

/** Renglón libre de una persona en un día (AG-23). */
export interface AgendaStaffLine {
  id: string
  employeeId: string
  /** `YYYY-MM-DD`. */
  day: string
  body: string
  position: number
}

/** Renglones libres de un día, por posición. */
export async function fetchAgendaStaffLines(
  day: string,
): Promise<AgendaStaffLine[]> {
  const { data, error } = await supabase
    .from('agenda_staff_lines')
    .select('id, employee_id, day, body, position')
    .eq('day', day)
    .order('position', { ascending: true })
    .order('created_at', { ascending: true })
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).map((row) => ({
    id: row.id,
    employeeId: row.employee_id,
    day: row.day,
    body: row.body,
    position: row.position,
  }))
}

export interface SaveAgendaStaffLineInput {
  /** `null` = alta. */
  id: string | null
  employeeId: string
  day: string
  body: string
  /** `null`: al final (alta) o sin cambio (edición). */
  position?: number | null
}

export async function saveAgendaStaffLine(
  input: SaveAgendaStaffLineInput,
): Promise<AgendaStaffLine> {
  const { data, error } = await supabase.rpc('save_agenda_staff_line', {
    p_id: orNull(input.id),
    p_employee_id: input.employeeId,
    p_day: input.day,
    p_body: input.body,
    p_position: orNull(input.position),
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  return {
    id: data.id,
    employeeId: data.employee_id,
    day: data.day,
    body: data.body,
    position: data.position,
  }
}

export async function deleteAgendaStaffLine(id: string): Promise<void> {
  const { error } = await supabase.rpc('delete_agenda_staff_line', {
    p_id: id,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/** Una persona del personal activo (empleados, coordinadores, administración y dirección con ficha). */
export interface AgendaStaffMember {
  profileId: string
  employeeNumber: number
  firstName: string
  lastName: string
  isCoordinator: boolean
}

/** Personal activo por legajo (AG-21): sin bajas y sin legajos vacantes. */
export async function fetchAgendaStaff(): Promise<AgendaStaffMember[]> {
  const { data, error } = await supabase
    .from('v_employees')
    .select(
      'profile_id, employee_number, first_name, last_name, roles, status, profile_is_active',
    )
    .eq('status', 'active')
    .eq('profile_is_active', true)
    .is('deleted_at', null)
    .order('employee_number', { ascending: true })
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).flatMap((row) =>
    row.profile_id && row.employee_number != null
      ? [
          {
            profileId: row.profile_id,
            employeeNumber: row.employee_number,
            firstName: row.first_name ?? '',
            lastName: row.last_name ?? '',
            isCoordinator: (row.roles ?? []).includes('supervisor'),
          },
        ]
      : [],
  )
}

/** Una licencia vigente en el día. */
export interface AgendaLeave {
  employeeId: string
  startsOn: string
  endsOn: string | null
  reason: string | null
}

/** Licencias que cubren el día `day` (sin las dadas de baja). */
export async function fetchAgendaLeavesOnDay(
  day: string,
): Promise<AgendaLeave[]> {
  const { data, error } = await supabase
    .from('employee_leaves')
    .select('employee_id, starts_on, ends_on, reason')
    .is('deleted_at', null)
    .lte('starts_on', day)
    .or(`ends_on.is.null,ends_on.gte.${day}`)
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).map((row) => ({
    employeeId: row.employee_id,
    startsOn: row.starts_on,
    endsOn: row.ends_on,
    reason: row.reason,
  }))
}

/** Observación de cada turno (por id de turno), para el renglón «… (VIDRIOS)». */
export async function fetchShiftObservations(
  shiftIds: string[],
): Promise<Record<string, string>> {
  if (shiftIds.length === 0) {
    return {}
  }
  const { data, error } = await supabase
    .from('shift_observations')
    .select('shift_id, observation')
    .in('shift_id', shiftIds)
  if (error) {
    throw fromPostgrestError(error)
  }
  const result: Record<string, string> = {}
  for (const row of data ?? []) {
    const text = row.observation?.trim()
    if (text) {
      result[row.shift_id] = text
    }
  }
  return result
}

// -------------------------------------------------------------------------
// Repetir eventos: series (0100, P45, D-12 a D-17)
// -------------------------------------------------------------------------

/** Tope de días sueltos (el servidor responde `SERIES_TOO_MANY` si se pasa). */
export const AGENDA_SERIES_MAX_CUSTOM_DATES = 100
/** Tope de meses de una serie con fecha de fin (`SERIES_RANGE_TOO_LONG`). */
export const AGENDA_SERIES_MAX_MONTHS = 24

export type AgendaSeriesMode = 'weekly' | 'days'

/**
 * Regla de repetición. `weekdays` va de 0 (domingo) a 6 y `weeksOfMonth` de 1 a
 * 5 (5 = la última); `weeksOfMonth` en `null` = todas las semanas. En `weekly`,
 * `end` en `null` = sin fecha de fin. En `days` solo cuentan `dates`.
 */
export interface AgendaSeriesRule {
  mode: AgendaSeriesMode
  /** Primera fecha (`YYYY-MM-DD`); en `days` no se manda. */
  start: string | null
  end: string | null
  weekdays: number[]
  weeksOfMonth: number[] | null
  dates: string[]
  includeHolidays: boolean
}

/** Una fecha de la vista previa. */
export interface AgendaSeriesPreviewDate {
  date: string
  weekday: number
  isHoliday: boolean
  holidayName: string | null
}

export interface AgendaSeriesPreview {
  openEnded: boolean
  count: number
  dates: AgendaSeriesPreviewDate[]
  /** Feriados que se saltean (solo con «Incluir feriados» apagado). */
  holidaysSkipped: { date: string; name: string | null }[]
  /** Hasta dónde se generaría (`YYYY-MM-DD`). */
  generatedUntil: string | null
  maxDates: number
}

interface RuleArgs {
  p_mode: string
  p_start?: string
  p_end?: string
  p_weekdays?: number[]
  p_weeks_of_month?: number[]
  p_dates?: string[]
  p_include_holidays: boolean
}

/** Regla del front a los parámetros de las RPC (omite lo que no aplica al modo). */
export function seriesRuleToArgs(rule: AgendaSeriesRule): RuleArgs {
  const args: RuleArgs = {
    p_mode: rule.mode,
    p_include_holidays: rule.includeHolidays,
  }
  if (rule.mode === 'weekly') {
    if (rule.start) {
      args.p_start = rule.start
    }
    if (rule.end) {
      args.p_end = rule.end
    }
    args.p_weekdays = [...rule.weekdays].sort((a, b) => a - b)
    if (rule.weeksOfMonth && rule.weeksOfMonth.length > 0) {
      args.p_weeks_of_month = [...rule.weeksOfMonth].sort((a, b) => a - b)
    }
  } else {
    args.p_dates = [...new Set(rule.dates)].sort()
  }
  return args
}

function readString(value: unknown): string | null {
  return typeof value === 'string' ? value : null
}

function readNumberArray(value: unknown): number[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is number => typeof entry === 'number')
    : []
}

function readStringArray(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((entry): entry is string => typeof entry === 'string')
    : []
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {}
}

/** Vista previa de una repetición (`preview_agenda_series`): no escribe nada. */
export async function previewAgendaSeries(
  rule: AgendaSeriesRule,
): Promise<AgendaSeriesPreview> {
  const { data, error } = await supabase.rpc(
    'preview_agenda_series',
    seriesRuleToArgs(rule),
  )
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = asRecord(data)
  const dates = Array.isArray(raw.dates) ? raw.dates : []
  const skipped = Array.isArray(raw.holidays_skipped)
    ? raw.holidays_skipped
    : []
  return {
    openEnded: raw.open_ended === true,
    count: typeof raw.count === 'number' ? raw.count : 0,
    dates: dates.map((entry) => {
      const row = asRecord(entry)
      return {
        date: readString(row.date) ?? '',
        weekday: typeof row.weekday === 'number' ? row.weekday : 0,
        isHoliday: row.is_holiday === true,
        holidayName: readString(row.holiday_name),
      }
    }),
    holidaysSkipped: skipped.map((entry) => {
      const row = asRecord(entry)
      return { date: readString(row.date) ?? '', name: readString(row.name) }
    }),
    generatedUntil: readString(raw.generated_until),
    maxDates: typeof raw.max_dates === 'number' ? raw.max_dates : 400,
  }
}

export interface CreateAgendaSeriesInput {
  rule: AgendaSeriesRule
  /**
   * Evento nuevo (desde cero): los seis textos y los colores. Si se manda
   * `fromItemId` se ignora (el servidor toma los datos del evento existente).
   */
  fields?: AgendaFields
  borderColor?: number | null
  fillColor?: number | null
  /** Evento existente (solo su autor, que no se repita ya). */
  fromItemId?: string | null
  /** Destinatarios de las repeticiones (dueños o administradores activos). */
  shareWith?: string[]
}

export interface CreatedAgendaSeries {
  seriesId: string
  /** Eventos creados, sin contar el existente. */
  count: number
  firstDay: string | null
  lastDay: string | null
  openEnded: boolean
}

/** Crea la serie y sus eventos (`create_agenda_series`). */
export async function createAgendaSeries(
  input: CreateAgendaSeriesInput,
): Promise<CreatedAgendaSeries> {
  const args = seriesRuleToArgs(input.rule)
  const { data, error } = await supabase.rpc('create_agenda_series', {
    ...args,
    ...(input.fromItemId
      ? { p_from_item_id: input.fromItemId }
      : {
          p_fields: toServerFields(input.fields ?? {}) as never,
          ...(input.borderColor != null
            ? { p_border_color: input.borderColor }
            : {}),
          ...(input.fillColor != null ? { p_fill_color: input.fillColor } : {}),
        }),
    ...(input.shareWith && input.shareWith.length > 0
      ? { p_share_with: input.shareWith }
      : {}),
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = asRecord(data)
  return {
    seriesId: readString(raw.series_id) ?? '',
    count: typeof raw.count === 'number' ? raw.count : 0,
    firstDay: readString(raw.first_day),
    lastDay: readString(raw.last_day),
    openEnded: raw.open_ended === true,
  }
}

export interface AgendaSeriesChangeResult {
  /** Eventos cambiados (incluye el elegido). */
  updated: number
  /** Posteriores que no se tocaron (resueltos, cancelados o no editables). */
  skipped: number
}

/**
 * «Este y los siguientes» al editar o colorear (`update_agenda_series_from`).
 * El servidor REEMPLAZA los seis campos y los colores: mandá siempre todo.
 */
export async function updateAgendaSeriesFrom(input: {
  itemId: string
  fields: AgendaFields
  borderColor: number | null
  fillColor: number | null
}): Promise<AgendaSeriesChangeResult> {
  const { data, error } = await supabase.rpc('update_agenda_series_from', {
    p_item_id: input.itemId,
    p_fields: toServerFields(input.fields) as never,
    p_border_color: orNull(input.borderColor),
    p_fill_color: orNull(input.fillColor),
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = asRecord(data)
  return {
    updated: typeof raw.updated === 'number' ? raw.updated : 0,
    skipped: typeof raw.skipped === 'number' ? raw.skipped : 0,
  }
}

export interface AgendaSeriesDeleteResult {
  deleted: number
  /** Posteriores resueltos o cancelados que se conservan. */
  kept: number
  seriesDeleted: boolean
}

/** «Este y los siguientes» al eliminar (`delete_agenda_series_from`, solo el autor). */
export async function deleteAgendaSeriesFrom(
  itemId: string,
): Promise<AgendaSeriesDeleteResult> {
  const { data, error } = await supabase.rpc('delete_agenda_series_from', {
    p_item_id: itemId,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = asRecord(data)
  return {
    deleted: typeof raw.deleted === 'number' ? raw.deleted : 0,
    kept: typeof raw.kept === 'number' ? raw.kept : 0,
    seriesDeleted: raw.series_deleted === true,
  }
}

/** Resumen de una serie para el detalle del evento (`get_agenda_series`). */
export interface AgendaSeriesSummary {
  id: string
  mode: AgendaSeriesMode
  startsOn: string | null
  endsOn: string | null
  openEnded: boolean
  /** 0 (domingo) a 6; vacío en `days`. */
  weekdays: number[]
  /** 1 a 5; vacío = todas las semanas. */
  weeksOfMonth: number[]
  customDates: string[]
  includeHolidays: boolean
  ownerId: string | null
  itemsCount: number
  pendingCount: number
}

export async function fetchAgendaSeries(
  seriesId: string,
): Promise<AgendaSeriesSummary> {
  const { data, error } = await supabase.rpc('get_agenda_series', {
    p_series_id: seriesId,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const raw = asRecord(data)
  return {
    id: readString(raw.id) ?? seriesId,
    mode: raw.mode === 'days' ? 'days' : 'weekly',
    startsOn: readString(raw.starts_on),
    endsOn: readString(raw.ends_on),
    openEnded: raw.open_ended === true,
    weekdays: readNumberArray(raw.weekdays),
    weeksOfMonth: readNumberArray(raw.weeks_of_month),
    customDates: readStringArray(raw.custom_dates),
    includeHolidays: raw.include_holidays !== false,
    ownerId: readString(raw.owner_id),
    itemsCount: typeof raw.items_count === 'number' ? raw.items_count : 0,
    pendingCount: typeof raw.pending_count === 'number' ? raw.pending_count : 0,
  }
}
