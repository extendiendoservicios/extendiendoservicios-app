// tests/permissions/suite/rpc.ts — TEST-019 (P18.3)
//
// La matriz de las RPC expuestas de `public` (`06_API.md`: "toda RPC llama primero a
// `app.require_role` / `app.require_capability`, que lanzan FORBIDDEN"). Cada caso llama a la
// RPC con argumentos que NO escriben nada (ids inexistentes, valores inválidos que se rechazan
// DESPUÉS de la puerta de rol, o un estado que ya es el actual) y mira el código estable
// (`hint`) que devuelve:
//   - fuera de su alcance: `FORBIDDEN` (o `NOT_YOUR_*` cuando el rol sí es el correcto pero la
//     fila es de otro), y `42501` para `anon` (el `execute` está revocado);
//   - dentro de su alcance: cualquier otro error posterior a la puerta, que prueba que el rol
//     "pasó" (por ejemplo `SHIFT_NOT_FOUND`). Que "lo permitido funciona" con datos reales lo
//     ejercitan los e2e y pgTAP; acá se prueba que la puerta abre solo para quien corresponde.

import { idDe, type Contexto } from './contexto.ts'
import type { Perfil } from './perfiles.ts'

/** Funciones que App_dev expone y que NO salen de las migraciones (las crea la plataforma). */
export const RPC_DE_PLATAFORMA = ['rls_auto_enable'] as const

export const INEXISTENTE = '00000000-0000-4000-8000-000000000001'

export type Esperado = string // un `hint`, un código (`42501`, `22008`) u 'OK' (sin error)

export interface CasoRpc {
  /** Nombre de la RPC (clave del inventario). */
  rpc: string
  /** Variante, para distinguir dos casos de la misma RPC. */
  variante?: string
  args: (c: Contexto, quien: Perfil) => Record<string, unknown>
  esperado: Record<Perfil, Esperado>
  /** Filas de `09_Trazabilidad.md` y casos borde que cubre. */
  cubre?: string[]
}

type Pasan = Partial<Record<Perfil, Esperado>>

/**
 * Esperado por perfil: `anon` siempre `42501`; los que se indican en `pasan` devuelven lo que
 * se les pide; el resto, `FORBIDDEN`.
 */
function caso(
  rpc: string,
  args: CasoRpc['args'],
  pasan: Pasan,
  extra: Partial<CasoRpc> = {},
): CasoRpc {
  return {
    rpc,
    args,
    esperado: {
      anon: '42501',
      empleado: 'FORBIDDEN',
      supervisor: 'FORBIDDEN',
      dual: 'FORBIDDEN',
      adminSin: 'FORBIDDEN',
      admin: 'FORBIDDEN',
      owner: 'FORBIDDEN',
      ...pasan,
    },
    ...extra,
  }
}

/** Los tres perfiles administrativos devuelven `hint`. */
const admins = (hint: Esperado): Pasan => ({
  adminSin: hint,
  admin: hint,
  owner: hint,
})

/** Solo los que tienen la capacidad (el admin con todas y el dueño). */
const conCapacidad = (hint: Esperado): Pasan => ({ admin: hint, owner: hint })

const U = INEXISTENTE

/** Ningún perfil con sesión la puede llamar: el `execute` es solo de `service_role`. */
const SOLO_SERVICIO: Pasan = {
  empleado: '42501',
  supervisor: '42501',
  dual: '42501',
  adminSin: '42501',
  admin: '42501',
  owner: '42501',
}

export const CASOS_RPC: CasoRpc[] = [
  // --- Usuarios, roles y capacidades -----------------------------------------------------------
  caso(
    'set_user_roles',
    () => ({ p_profile_id: U, p_roles: ['employee'] }),
    conCapacidad('PROFILE_NOT_FOUND'),
    { cubre: ['RB-A01', 'RB-X02', 'CB-17'] },
  ),
  caso(
    'set_admin_capability',
    () => ({ p_profile_id: U, p_capability: 'manage_users', p_enabled: true }),
    { owner: 'ADMIN_ROLE_REQUIRED' },
    { cubre: ['RB-A01', 'RB-X02', 'CB-17'] },
  ),
  // P26.7 (0076, CR-18): completar la ficha laboral de quien ya existe. Solo el dueño. Con un id
  // inexistente el dueño pasa la puerta y recibe PROFILE_NOT_FOUND sin escribir nada; el resto
  // recibe FORBIDDEN (administrador con todas las capacidades incluido) y anon, 42501.
  caso(
    'add_employee_record',
    () => ({ p_profile_id: U, p_employee: { dni: '99260999' } }),
    { owner: 'PROFILE_NOT_FOUND' },
    { cubre: ['CR-16', 'CR-18', 'RB-X02'] },
  ),
  caso(
    'mark_changes_seen',
    () => ({}),
    {
      empleado: 'OK',
      supervisor: 'OK',
      dual: 'OK',
      adminSin: 'OK',
      admin: 'OK',
      owner: 'OK',
    },
    { cubre: ['RB-E02'] },
  ),
  // Nombre de una persona (0033, P19.5a): el dueño cambia el de cualquiera; los demás, solo el
  // propio. Con un id inexistente, el dueño pasa la puerta y recibe PROFILE_NOT_FOUND; los demás
  // reciben FORBIDDEN sin enterarse de quién existe.
  caso(
    'update_person_name',
    () => ({ p_profile_id: U, p_first_name: 'Prueba', p_last_name: 'Matriz' }),
    { owner: 'PROFILE_NOT_FOUND' },
    { cubre: ['RB-X02'] },
  ),
  // P19.5d: la propia fila la puede tocar cualquier persona con sesión (Mi perfil). Con el nombre
  // vacío la RPC rechaza DESPUÉS de la puerta (NAME_REQUIRED) y no escribe nada: prueba que la
  // puerta abre para el propio perfil de los seis roles, administrador sin capacidades incluido.
  caso(
    'update_person_name',
    (_c, quien) => ({
      p_profile_id: quien === 'anon' ? U : idDe(quien),
      p_first_name: '',
      p_last_name: 'Matriz',
    }),
    {
      empleado: 'NAME_REQUIRED',
      supervisor: 'NAME_REQUIRED',
      dual: 'NAME_REQUIRED',
      ...admins('NAME_REQUIRED'),
    },
    { variante: 'la propia fila', cubre: ['RB-X02'] },
  ),
  // El largo máximo (100) se valida en el servidor, también para la propia fila (sin escribir).
  caso(
    'update_person_name',
    (_c, quien) => ({
      p_profile_id: quien === 'anon' ? U : idDe(quien),
      p_first_name: 'x'.repeat(101),
      p_last_name: 'Matriz',
    }),
    {
      empleado: 'NAME_TOO_LONG',
      supervisor: 'NAME_TOO_LONG',
      dual: 'NAME_TOO_LONG',
      ...admins('NAME_TOO_LONG'),
    },
    { variante: 'nombre de más de 100 caracteres', cubre: ['RB-X02'] },
  ),
  // La fila de OTRA persona existente: solo el dueño pasa la puerta. El administrador (con todas
  // las capacidades incluidas) y el resto reciben FORBIDDEN; el dueño llega a NAME_REQUIRED sin
  // escribir nada.
  caso(
    'update_person_name',
    (c) => ({
      p_profile_id: c.ids.empleado2,
      p_first_name: '',
      p_last_name: 'Matriz',
    }),
    { owner: 'NAME_REQUIRED' },
    { variante: 'la de otra persona', cubre: ['RB-X02', 'CB-17'] },
  ),
  // Uso exclusivo de la Edge Function (`service_role`): ni el dueño la puede llamar.
  caso('admin_revoke_user_sessions', () => ({ p_profile_id: U }), {
    empleado: '42501',
    supervisor: '42501',
    dual: '42501',
    adminSin: '42501',
    admin: '42501',
    owner: '42501',
  }),

  // Función de la PLATAFORMA (no está en las migraciones: la crea Supabase con "RLS automática"):
  // es un disparador de eventos, no una RPC de negocio, y nadie de la app debería poder llamarla.
  caso(
    'rls_auto_enable',
    () => ({}),
    {
      empleado: '42501',
      supervisor: '42501',
      dual: '42501',
      adminSin: '42501',
      admin: '42501',
      owner: '42501',
    },
    { cubre: ['RB-X02'] },
  ),

  // --- Resumen por cliente (0033, P19.5a): dueño y administradores ----------------------------
  caso(
    'client_service_summary',
    () => ({ p_client_id: U, p_from: '2099-01-01', p_to: '2099-01-02' }),
    admins('CLIENT_NOT_FOUND'),
    { cubre: ['RB-X02'] },
  ),
  caso(
    'clients_worked_minutes',
    () => ({ p_from: '2099-01-02', p_to: '2099-01-01' }),
    admins('INVALID_DATE_RANGE'),
    { cubre: ['RB-X02'] },
  ),
  // Contraprueba (solo lectura): con un rango válido los tres perfiles administrativos obtienen
  // la respuesta y el resto sigue en FORBIDDEN; así un `deny all` accidental no pasaría.
  caso(
    'clients_worked_minutes',
    () => ({ p_from: '2099-01-01', p_to: '2099-01-02' }),
    admins('OK'),
    { variante: 'rango válido', cubre: ['RB-X02'] },
  ),
  caso(
    'client_service_summary',
    (c) => ({
      p_client_id: c.e.clienteA,
      p_from: '2099-01-01',
      p_to: '2099-01-02',
    }),
    admins('OK'),
    { variante: 'cliente existente, rango válido', cubre: ['RB-X02'] },
  ),
  caso(
    'client_service_summary',
    (c) => ({
      p_client_id: c.e.clienteA,
      p_from: '2099-01-02',
      p_to: '2099-01-01',
    }),
    admins('INVALID_DATE_RANGE'),
    { variante: 'rango invertido', cubre: ['RB-X02'] },
  ),

  // --- Turnos -----------------------------------------------------------------------------------
  caso(
    'create_shift',
    () => ({
      p_client_id: U,
      p_site_id: U,
      p_date: '2099-01-01',
      p_start: '08:00',
      p_end: '12:00',
      p_required_staff: 1,
    }),
    admins('CLIENT_NOT_ACTIVE'),
    { cubre: ['RB-A04'] },
  ),
  // `p_month = 13` se rechaza después de la puerta y sin generar nada.
  caso(
    'generate_shifts',
    () => ({ p_year: 2099, p_month: 13 }),
    conCapacidad('22008'),
    { cubre: ['RB-A04', 'RB-X02'] },
  ),
  caso(
    'update_shift_time',
    () => ({ p_shift_id: U, p_start: '08:00', p_end: '12:00' }),
    admins('SHIFT_NOT_FOUND'),
    { cubre: ['RB-A04'] },
  ),
  // P19.11 (0059): la fecha del turno se puede mover (update_shift_time con p_date) y se consultan
  // las advertencias antes (solo lectura). Con un turno inexistente, los perfiles de administración
  // pasan la puerta y reciben SHIFT_NOT_FOUND.
  caso(
    'update_shift_time',
    () => ({
      p_shift_id: U,
      p_start: '08:00',
      p_end: '12:00',
      p_date: '2099-01-01',
    }),
    admins('SHIFT_NOT_FOUND'),
    { variante: 'con cambio de fecha', cubre: ['RB-A04', 'RB-X02'] },
  ),
  caso(
    'get_shift_date_warnings',
    () => ({ p_shift_id: U, p_date: '2099-01-01' }),
    admins('SHIFT_NOT_FOUND'),
    { cubre: ['RB-A04', 'RB-X02'] },
  ),
  // Turnos que una licencia nueva pisa (0059): dueño y administradores; con un empleado
  // inexistente no hay turnos y la RPC responde sin error.
  caso(
    'get_leave_conflicts',
    () => ({ p_employee_id: U, p_starts_on: '2099-01-01' }),
    admins('OK'),
    { cubre: ['RB-A03', 'RB-X02'] },
  ),
  // «Marcar certificado» / «Cambiar» (0060): dueño y administrador con manage_attendance.
  caso(
    'set_absence_certificate',
    () => ({ p_assignment_id: U, p_has_certificate: true }),
    conCapacidad('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A08', 'RB-X02', 'CB-17'] },
  ),
  caso(
    'cancel_shift',
    () => ({ p_shift_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('SHIFT_NOT_FOUND'),
    { cubre: ['RB-A04', 'RB-X02'] },
  ),
  caso(
    'reload_shift_tasks',
    () => ({ p_shift_id: U }),
    conCapacidad('SHIFT_NOT_FOUND'),
    { cubre: ['RB-A05', 'RB-X02'] },
  ),
  caso(
    'update_shift_details',
    () => ({ p_shift_id: U, p_required_staff: 1 }),
    admins('SHIFT_NOT_FOUND'),
    { cubre: ['RB-A04'] },
  ),

  // --- Asignaciones -----------------------------------------------------------------------------
  caso(
    'assign_employee',
    () => ({ p_shift_id: U, p_employee_id: U }),
    admins('SHIFT_NOT_FOUND'),
    { cubre: ['RB-A04'] },
  ),
  caso(
    'remove_assignment',
    () => ({ p_assignment_id: U, p_reason: 'e2e-perm' }),
    admins('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A04'] },
  ),
  caso(
    'update_assignment_time',
    () => ({ p_assignment_id: U, p_start: '08:00', p_end: '12:00' }),
    admins('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A04'] },
  ),

  // --- Plantillas y tareas ----------------------------------------------------------------------
  caso(
    'clone_checklist_template',
    () => ({ p_client_id: U, p_site_id: U }),
    conCapacidad('CLIENT_NOT_ACTIVE'),
    { cubre: ['RB-A05', 'RB-X02'] },
  ),
  // Tarea real del turno A, con el mismo estado que ya tiene (no cambia nada).
  caso(
    'update_task_status',
    (c) => ({ p_task_id: c.e.tareaA, p_status: 'pending' }),
    {
      // Empleado y doble rol: son "empleado" pero no están presentes en el turno A (TASK_LOCKED).
      empleado: 'TASK_LOCKED',
      dual: 'TASK_LOCKED',
      ...admins('OK'),
    },
    { cubre: ['RB-E05', 'CB-12'] },
  ),

  // --- Asistencia y avisos (empleado) -----------------------------------------------------------
  caso(
    'record_check_in',
    () => ({ p_assignment_id: U }),
    { empleado: 'ASSIGNMENT_NOT_FOUND', dual: 'ASSIGNMENT_NOT_FOUND' },
    { cubre: ['RB-E04'] },
  ),
  caso(
    'record_check_in',
    (c) => ({ p_assignment_id: c.e.asigE2 }),
    // Asignación de un compañero: el rol es el correcto pero la fila no es suya.
    { empleado: 'NOT_YOUR_ASSIGNMENT', dual: 'NOT_YOUR_ASSIGNMENT' },
    { variante: 'de un compañero', cubre: ['RB-E04', 'RB-X02'] },
  ),
  caso(
    'record_check_out',
    () => ({ p_assignment_id: U }),
    { empleado: 'ASSIGNMENT_NOT_FOUND', dual: 'ASSIGNMENT_NOT_FOUND' },
    { cubre: ['RB-E04'] },
  ),
  caso(
    'record_check_out',
    (c) => ({ p_assignment_id: c.e.asigE2 }),
    { empleado: 'NOT_YOUR_ASSIGNMENT', dual: 'NOT_YOUR_ASSIGNMENT' },
    { variante: 'de un compañero', cubre: ['RB-E04', 'RB-X02'] },
  ),
  // Observación propia: el empleado y los administradores pueden; la del compañero, no.
  caso(
    'set_assignment_notes',
    (c) => ({ p_assignment_id: c.e.asigE1, p_notes: 'e2e-perm-nota' }),
    { empleado: 'OK', ...admins('OK') },
    { cubre: ['RB-E06'] },
  ),
  caso(
    'set_assignment_notes',
    (c) => ({ p_assignment_id: c.e.asigE2, p_notes: 'e2e-perm-ajena' }),
    { ...admins('OK') },
    { variante: 'del compañero', cubre: ['RB-E06', 'RB-X02'] },
  ),
  // Minutos en 0: se rechazan DESPUÉS de la puerta (MINUTES_REQUIRED) y sin crear el aviso.
  caso(
    'notify_delay',
    (c) => ({ p_assignment_id: c.e.asigE1, p_minutes: 0 }),
    {
      empleado: 'MINUTES_REQUIRED',
      dual: 'NOT_YOUR_ASSIGNMENT',
      admin: 'MINUTES_REQUIRED',
      owner: 'MINUTES_REQUIRED',
    },
    { cubre: ['RB-E07', 'RB-A08'] },
  ),
  caso(
    'notify_delay',
    (c) => ({ p_assignment_id: c.e.asigE2, p_minutes: 0 }),
    {
      empleado: 'NOT_YOUR_ASSIGNMENT',
      dual: 'NOT_YOUR_ASSIGNMENT',
      admin: 'MINUTES_REQUIRED',
      owner: 'MINUTES_REQUIRED',
    },
    { variante: 'del compañero', cubre: ['RB-E07', 'RB-X02'] },
  ),
  // «En camino» (0033, P19.5a): solo el empleado de la asignación; ni el administrador con
  // permiso de asistencia ni el dueño avisan en nombre de otro.
  caso(
    'notify_on_the_way',
    () => ({ p_assignment_id: U }),
    { empleado: 'ASSIGNMENT_NOT_FOUND', dual: 'ASSIGNMENT_NOT_FOUND' },
    { cubre: ['RB-E07'] },
  ),
  caso(
    'notify_on_the_way',
    (c) => ({ p_assignment_id: c.e.asigE2 }),
    { empleado: 'NOT_YOUR_ASSIGNMENT', dual: 'NOT_YOUR_ASSIGNMENT' },
    { variante: 'del compañero', cubre: ['RB-E07', 'RB-X02'] },
  ),
  // Asignación propia con una hora estimada fuera de rango (0 min): se rechaza después de la
  // puerta (INVALID_ETA) y no crea el aviso. Para el administrador y el dueño, FORBIDDEN: no
  // avisan en nombre de otro (P19.5d).
  caso(
    'notify_on_the_way',
    (c) => ({ p_assignment_id: c.e.asigE1, p_eta_minutes: 0 }),
    { empleado: 'INVALID_ETA', dual: 'NOT_YOUR_ASSIGNMENT' },
    { variante: 'propia con minutos inválidos', cubre: ['RB-E07'] },
  ),
  caso(
    'notify_absence',
    (c) => ({ p_assignment_id: c.e.asigE1, p_reason_code: 'other' }),
    {
      empleado: 'REASON_REQUIRED',
      dual: 'NOT_YOUR_ASSIGNMENT',
      admin: 'REASON_REQUIRED',
      owner: 'REASON_REQUIRED',
    },
    { cubre: ['RB-E07', 'RB-A08'] },
  ),
  caso(
    'notify_absence',
    (c) => ({ p_assignment_id: c.e.asigE2, p_reason_code: 'other' }),
    {
      empleado: 'NOT_YOUR_ASSIGNMENT',
      dual: 'NOT_YOUR_ASSIGNMENT',
      admin: 'REASON_REQUIRED',
      owner: 'REASON_REQUIRED',
    },
    { variante: 'del compañero', cubre: ['RB-E07', 'RB-X02'] },
  ),

  // --- Asistencia en nombre de otro (manage_attendance) -----------------------------------------
  caso(
    'admin_record_attendance',
    () => ({ p_assignment_id: U, p_kind: 'check_in', p_reason: 'e2e-perm' }),
    conCapacidad('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A08', 'RB-X02'] },
  ),
  caso(
    'close_assignment',
    () => ({ p_assignment_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A08', 'RB-X02'] },
  ),

  // --- Supervisiones ----------------------------------------------------------------------------
  // P24.1 (CJ-01, CJ-26): `assign_supervision`, `mark_supervision_not_done`, `supervision_check_in` y
  // `supervision_check_out` quedaron revocadas para todos los perfiles con sesión y `anon`: el
  // `execute` es solo de `service_role` (42501, no FORBIDDEN). La puerta de las nuevas está más abajo.
  caso(
    'assign_supervision',
    () => ({ p_shift_id: U, p_supervisor_id: U }),
    SOLO_SERVICIO,
    { cubre: ['RB-A09', 'RB-X02', 'CJ-01'] },
  ),
  caso(
    'cancel_supervision',
    () => ({ p_supervision_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('SUPERVISION_NOT_FOUND'),
    { cubre: ['RB-A09', 'RB-X02'] },
  ),
  caso(
    'supervision_check_in',
    (c) => ({ p_supervision_id: c.e.supA }),
    SOLO_SERVICIO,
    { cubre: ['RB-S01', 'CJ-26'] },
  ),
  caso(
    'supervision_check_out',
    (c) => ({ p_supervision_id: c.e.supB }),
    SOLO_SERVICIO,
    { cubre: ['RB-S01', 'RB-X02', 'CJ-26'] },
  ),
  caso(
    'complete_supervision',
    (c) => ({ p_supervision_id: c.e.supB }),
    { supervisor: 'NOT_YOUR_SUPERVISION', dual: 'NOT_YOUR_SUPERVISION' },
    { variante: 'de otro supervisor', cubre: ['RB-S04', 'RB-X02'] },
  ),
  caso(
    'mark_supervision_not_done',
    (c) => ({ p_supervision_id: c.e.supA, p_reason: '' }),
    SOLO_SERVICIO,
    { cubre: ['RB-S04', 'RB-A09', 'CJ-26'] },
  ),
  // Puntaje 9: fuera de rango, se rechaza después de la puerta y no califica a nadie.
  caso(
    'rate_employee',
    (c) => ({
      p_supervision_id: c.e.supA,
      p_assignment_id: c.e.asigE1,
      p_score: 9,
    }),
    {
      supervisor: 'SCORE_OUT_OF_RANGE',
      dual: 'NOT_YOUR_SUPERVISION',
      admin: 'SCORE_OUT_OF_RANGE',
      owner: 'SCORE_OUT_OF_RANGE',
    },
    { cubre: ['RB-S04', 'RB-X02', 'CB-14'] },
  ),
  // CB-13: el doble rol supervisa un turno en el que él mismo está asignado y no se califica.
  caso(
    'rate_employee',
    (c) => ({
      p_supervision_id: c.e.supD,
      p_assignment_id: c.e.asigDual,
      p_score: 3,
    }),
    {
      supervisor: 'NOT_YOUR_SUPERVISION',
      dual: 'SELF_RATING_NOT_ALLOWED',
      admin: 'SELF_RATING_NOT_ALLOWED',
      owner: 'SELF_RATING_NOT_ALLOWED',
    },
    { variante: 'a sí mismo (CB-13)', cubre: ['RB-S04', 'CB-13'] },
  ),
  // =============================================================================================
  // P24.5: coordinación libre y jornada del coordinador (0062 y 0063, P24.1). Argumentos que se
  // rechazan DESPUÉS de la puerta de rol y no escriben nada: una posición fuera de rango en las RPC
  // de jornada y un id inexistente en el resto. Lo que sí escribe (el flujo de punta a punta, los
  // `hint` de estado y el reparto por capacidad) está en `94-coordinacion`.
  // =============================================================================================

  // --- Jornada del coordinador (rol `supervisor`: coordinador y doble rol) ----------------------
  ...[
    'start_workday',
    'pause_workday',
    'resume_workday',
    'end_workday',
    'reopen_workday',
  ].map((rpc) =>
    caso(
      rpc,
      () => ({ p_lat: 999, p_lng: 0, p_accuracy: 1 }),
      {
        supervisor: 'COORDINATES_OUT_OF_RANGE',
        dual: 'COORDINATES_OUT_OF_RANGE',
      },
      { cubre: ['RB-S01', 'RB-X02', 'CJ-12', 'CJ-20'] },
    ),
  ),
  caso(
    'take_supervision',
    () => ({ p_shift_id: U }),
    { supervisor: 'SHIFT_NOT_FOUND', dual: 'SHIFT_NOT_FOUND' },
    { cubre: ['RB-S01', 'RB-X02', 'CJ-02', 'CJ-26'] },
  ),
  caso(
    'discard_supervision',
    () => ({ p_supervision_id: U }),
    { supervisor: 'SUPERVISION_NOT_FOUND', dual: 'SUPERVISION_NOT_FOUND' },
    { cubre: ['RB-S04', 'RB-X02', 'CJ-27'] },
  ),
  caso(
    'discard_supervision',
    (c) => ({ p_supervision_id: c.e.supB }),
    { supervisor: 'NOT_YOUR_SUPERVISION', dual: 'NOT_YOUR_SUPERVISION' },
    { variante: 'de otro coordinador', cubre: ['RB-S04', 'RB-X02', 'CJ-27'] },
  ),

  // --- Correcciones de la jornada y preferencias (administración con la capacidad) --------------
  caso(
    'admin_correct_workday_event',
    () => ({ p_event_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('EVENT_NOT_FOUND'),
    { cubre: ['RB-A07', 'RB-X02', 'CB-17', 'CJ-32'] },
  ),
  caso(
    'admin_add_workday_pause',
    () => ({
      p_workday_id: U,
      p_starts_at: new Date().toISOString(),
      p_ends_at: new Date().toISOString(),
      p_reason: 'e2e-perm',
    }),
    conCapacidad('WORKDAY_NOT_FOUND'),
    { cubre: ['RB-A07', 'RB-X02', 'CB-17', 'CJ-32'] },
  ),
  caso(
    'admin_record_workday',
    () => ({
      p_supervisor_id: U,
      p_work_date: new Date().toISOString().slice(0, 10),
      p_started_at: new Date().toISOString(),
      p_reason: 'e2e-perm',
    }),
    conCapacidad('SUPERVISOR_ROLE_REQUIRED'),
    { cubre: ['RB-A07', 'RB-X02', 'CB-17', 'CJ-32'] },
  ),
  caso(
    'set_supervisor_priority',
    (c) => ({ p_supervisor_id: U, p_client_id: c.e.clienteA }),
    conCapacidad('SUPERVISOR_ROLE_REQUIRED'),
    { cubre: ['RB-A09', 'RB-X02', 'CB-17', 'CJ-03', 'CJ-24'] },
  ),
  caso(
    'remove_supervisor_priority',
    () => ({ p_priority_id: U }),
    conCapacidad('PRIORITY_NOT_FOUND'),
    { cubre: ['RB-A09', 'RB-X02', 'CB-17', 'CJ-03', 'CJ-24'] },
  ),

  // =============================================================================================
  // P21.6c: al día con las migraciones 0036 a 0048. Alcance según los comentarios de cada
  // migración (el Plan 06 todavía no documenta estas RPC): la puerta es `app.require_admin()` o
  // `app.require_role('owner', 'admin')`; las llama el dueño y todo administrador, con o sin
  // capacidades. Los argumentos son ids inexistentes o valores inválidos que se rechazan DESPUÉS
  // de la puerta y no escriben nada.
  // =============================================================================================

  // --- Avisos y anuncios (0042, AJ2-03) ---------------------------------------------------------
  caso(
    'create_announcement',
    () => ({ p_title: '', p_body: 'x', p_audience: 'all' }),
    admins('TITLE_REQUIRED'),
    { cubre: ['RB-X02', 'AJ2-03'] },
  ),
  caso(
    'update_announcement',
    () => ({ p_id: U, p_title: 't', p_body: 'x', p_audience: 'all' }),
    admins('ANNOUNCEMENT_NOT_FOUND'),
    { cubre: ['RB-X02', 'AJ2-03'] },
  ),
  caso(
    'archive_announcement',
    () => ({ p_id: U }),
    admins('ANNOUNCEMENT_NOT_FOUND'),
    {
      cubre: ['RB-X02', 'AJ2-03'],
    },
  ),
  // «Entendido»: lo llama cualquier persona con sesión; un anuncio inexistente no está disponible.
  caso(
    'acknowledge_announcement',
    () => ({ p_id: U }),
    {
      empleado: 'ANNOUNCEMENT_NOT_AVAILABLE',
      supervisor: 'ANNOUNCEMENT_NOT_AVAILABLE',
      dual: 'ANNOUNCEMENT_NOT_AVAILABLE',
      ...admins('ANNOUNCEMENT_NOT_AVAILABLE'),
    },
    { cubre: ['RB-X02', 'AJ2-03'] },
  ),

  // --- Datos bancarios (0040, AJ2-04) -----------------------------------------------------------
  caso(
    'set_client_bank_details',
    () => ({ p_client_id: U }),
    admins('CLIENT_NOT_FOUND'),
    {
      cubre: ['RB-X02', 'AJ2-04'],
    },
  ),
  caso(
    'set_employee_bank_details',
    () => ({ p_profile_id: U }),
    admins('PROFILE_NOT_FOUND'),
    { cubre: ['RB-X02', 'AJ2-04'] },
  ),

  // --- Alto contraste (0043, AJ2-02): preferencia propia, cualquier persona con sesión ----------
  // Con `null` se rechaza DESPUÉS de la puerta y no escribe; el caso que sí escribe (y repone) está
  // en `91-modulos-p19`.
  caso(
    'set_my_high_contrast',
    () => ({ p_enabled: null }),
    {
      empleado: 'VALIDATION_ERROR',
      supervisor: 'VALIDATION_ERROR',
      dual: 'VALIDATION_ERROR',
      ...admins('VALIDATION_ERROR'),
    },
    { cubre: ['RB-X02', 'AJ2-02'] },
  ),

  // --- Servicios (0041, 0044, 0045) y turno repetido (0046) -------------------------------------
  caso(
    'set_service_fixed_employees',
    () => ({ p_service_id: U, p_employee_ids: [] }),
    admins('SERVICE_NOT_FOUND'),
    { cubre: ['RB-X02', 'AJ2-17'] },
  ),
  caso(
    'service_delete_preview',
    () => ({ p_service_id: U }),
    admins('SERVICE_NOT_FOUND'),
    {
      cubre: ['RB-X02'],
    },
  ),
  // --- P27 (OD-22, OD-23): borrado físico, SOLO del dueño. Ni el administrador con todas las
  // capacidades. Con un id inexistente el dueño pasa la puerta y recibe *_NOT_FOUND sin escribir.
  caso(
    'owner_delete_preview_shift',
    () => ({ p_shift_id: U }),
    { owner: 'SHIFT_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_shift',
    () => ({ p_shift_id: U }),
    { owner: 'SHIFT_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_preview_service',
    () => ({ p_service_id: U }),
    { owner: 'SERVICE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_service',
    () => ({ p_service_id: U, p_confirm_name: 'e2e-perm' }),
    { owner: 'SERVICE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-22b'] },
  ),
  caso(
    'owner_delete_preview_service_shifts',
    () => ({ p_service_id: U, p_from_date: '2099-01-01' }),
    { owner: 'SERVICE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_service_shifts',
    () => ({
      p_service_id: U,
      p_from_date: '2099-01-01',
      p_confirm_name: 'e2e-perm',
    }),
    { owner: 'SERVICE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_preview_site',
    () => ({ p_site_id: U }),
    { owner: 'SITE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_site',
    () => ({ p_site_id: U, p_confirm_name: 'e2e-perm' }),
    { owner: 'SITE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_preview_client',
    () => ({ p_client_id: U }),
    { owner: 'CLIENT_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_client',
    () => ({ p_client_id: U, p_confirm_name: 'e2e-perm' }),
    { owner: 'CLIENT_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_preview_employee',
    () => ({ p_employee_id: U }),
    { owner: 'EMPLOYEE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  caso(
    'owner_delete_employee',
    () => ({ p_employee_id: U, p_confirm_name: 'e2e-perm' }),
    { owner: 'EMPLOYEE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22', 'OD-23'] },
  ),
  // --- P27 (OD-20): categorías de clientes, dueño y administradores (con o sin capacidades).
  caso(
    'upsert_client_category',
    () => ({ p_name: '' }),
    admins('NAME_REQUIRED'),
    { cubre: ['RB-X02', 'OD-20'] },
  ),
  caso(
    'reorder_client_categories',
    () => ({ p_ids: [U] }),
    admins('CATEGORY_NOT_FOUND'),
    { cubre: ['RB-X02', 'OD-20'] },
  ),
  caso(
    'remove_client_category',
    () => ({ p_id: U }),
    admins('CATEGORY_NOT_FOUND'),
    { cubre: ['RB-X02', 'OD-20'] },
  ),
  // --- P27 (OD-11): fijos en lote, dueño y administradores.
  caso(
    'apply_service_fixed_employees',
    () => ({ p_service_id: U, p_from_date: '2099-01-01' }),
    admins('SERVICE_NOT_FOUND'),
    { cubre: ['RB-X02', 'OD-11'] },
  ),
  // --- P27 (OD-06, OD-07): jornada desde la administración, con `manage_attendance`.
  caso(
    'admin_end_workday',
    () => ({ p_workday_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('WORKDAY_NOT_FOUND'),
    { cubre: ['RB-A07', 'RB-X02', 'CB-17', 'OD-06'] },
  ),
  caso(
    'admin_close_workday_pause',
    () => ({ p_event_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('EVENT_NOT_FOUND'),
    { cubre: ['RB-A07', 'RB-X02', 'CB-17', 'OD-07'] },
  ),
  caso(
    'admin_correct_supervision_time',
    () => ({ p_supervision_id: U, p_reason: 'e2e-perm' }),
    conCapacidad('SUPERVISION_NOT_FOUND'),
    { cubre: ['RB-A07', 'RB-X02', 'CB-17', 'OD-07'] },
  ),
  // --- P28 (0082, 0083): feriados, cambios del servicio en los turnos, duplicados, cronograma.
  // `upsert_holiday` es solo del dueño (igual que la política de escritura de `holidays`); con la
  // fecha vacía el dueño pasa la puerta y recibe HOLIDAY_DATE_REQUIRED sin escribir nada.
  caso(
    'upsert_holiday',
    () => ({ p_date: null, p_name: 'e2e-perm' }),
    { owner: 'HOLIDAY_DATE_REQUIRED' },
    { cubre: ['RB-A04', 'P-050', 'RB-X02', 'CB-17', 'OF-19'] },
  ),
  caso(
    'holiday_shift_conflicts',
    () => ({ p_date: null }),
    admins('HOLIDAY_DATE_REQUIRED'),
    { cubre: ['RB-A04', 'P-050', 'RB-X02', 'OF-19b'] },
  ),
  caso(
    'remove_holiday_shifts',
    () => ({ p_date: '2099-01-01' }),
    conCapacidad('NOT_A_HOLIDAY'),
    { cubre: ['RB-A04', 'RB-X02', 'CB-17', 'OF-19b'] },
  ),
  caso(
    'preview_service_changes',
    () => ({ p_service_id: U, p_from_date: '2099-01-01' }),
    admins('SERVICE_NOT_FOUND'),
    { cubre: ['RB-A04', 'RB-X02', 'OF-05'] },
  ),
  caso(
    'apply_service_changes',
    () => ({ p_service_id: U, p_from_date: '2099-01-01' }),
    admins('SERVICE_NOT_FOUND'),
    { cubre: ['RB-A04', 'RB-X02', 'OF-05'] },
  ),
  caso(
    'service_overlaps',
    () => ({
      p_site_id: U,
      p_weekdays: [1],
      p_start: '10:00',
      p_end: '09:00',
    }),
    admins('INVALID_TIME_RANGE'),
    { cubre: ['RB-A04', 'RB-X02', 'OF-02'] },
  ),
  caso(
    'shift_overlaps_in_site',
    () => ({
      p_site_id: U,
      p_date: '2099-01-01',
      p_start: '10:00',
      p_end: '09:00',
    }),
    admins('INVALID_TIME_RANGE'),
    { cubre: ['RB-A04', 'RB-X02', 'OF-02'] },
  ),
  caso(
    'move_assignment',
    () => ({ p_assignment_id: U, p_target_shift_id: U }),
    admins('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A06', 'RB-X02', 'OF-10'] },
  ),
  // --- P28.9 (0084, OF-23): igual que `move_assignment`, pero crea el turno destino.
  caso(
    'move_assignment_to_new_shift',
    () => ({
      p_assignment_id: U,
      p_date: '2099-01-01',
      p_start: '08:00',
      p_end: '10:00',
    }),
    admins('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A06', 'RB-X02', 'OF-23'] },
  ),
  // --- P28.9 (0084, OF-23): igual que `move_assignment`, pero crea el turno destino.
  caso(
    'move_assignment_to_new_shift',
    () => ({
      p_assignment_id: U,
      p_date: '2099-01-01',
      p_start: '08:00',
      p_end: '10:00',
    }),
    admins('ASSIGNMENT_NOT_FOUND'),
    { cubre: ['RB-A06', 'RB-X02', 'OF-23'] },
  ),
  // --- P27.1b (OD-27): `generate_shifts` limitado a un servicio exige la misma capacidad.
  caso(
    'generate_shifts',
    () => ({ p_year: 2099, p_month: 1, p_service_id: U }),
    conCapacidad('SERVICE_NOT_FOUND'),
    { variante: 'con p_service_id', cubre: ['RB-A04', 'RB-X02', 'OD-27'] },
  ),
  caso(
    'delete_service',
    () => ({ p_service_id: U }),
    { owner: 'SERVICE_NOT_FOUND' },
    { cubre: ['RB-X02', 'OD-22b'] },
  ),
  caso(
    'preview_shift_series',
    (c) => ({
      p_from: c.fechaTurno,
      p_to: '2000-01-01',
      p_weekdays: [1],
    }),
    admins('SERIES_RANGE_INVALID'),
    { cubre: ['RB-X02'] },
  ),
  caso(
    'create_shift_series',
    (c) => ({
      p_client_id: U,
      p_site_id: U,
      p_start: '08:00',
      p_end: '09:00',
      p_required_staff: 1,
      p_from: c.fechaTurno,
      p_to: '2000-01-01',
      p_weekdays: [1],
    }),
    admins('SERIES_RANGE_INVALID'),
    { cubre: ['RB-X02'] },
  ),

  // --- Módulo B1 (0052, 0054, 0056): validación por ubicación y corrección de fichajes ----------
  // Las correcciones de hora y de validación piden `manage_attendance` (B-09, B-28); el radio
  // general y la lectura de la posición, solo ser dueño o administrador; el consentimiento es de
  // quien llama; `geo_distance_m` y `geo_evaluate` son funciones puras que puede llamar cualquiera
  // con sesión. Con ids inexistentes o valores inválidos que se rechazan DESPUÉS de la puerta.
  caso(
    'correct_attendance_time',
    () => ({
      p_record_id: U,
      p_new_time: new Date().toISOString(),
      p_reason: 'e2e-perm',
    }),
    conCapacidad('RECORD_NOT_FOUND'),
    { cubre: ['RB-A08', 'RB-X02', 'B-28'] },
  ),
  caso(
    'override_geo_validation',
    () => ({
      p_record_type: 'attendance',
      p_record_id: U,
      p_reason: 'e2e-perm',
    }),
    conCapacidad('RECORD_NOT_FOUND'),
    { variante: 'fichaje de empleado', cubre: ['RB-A08', 'RB-X02', 'B-09'] },
  ),
  caso(
    'override_geo_validation',
    () => ({
      p_record_type: 'supervision',
      p_record_id: U,
      p_reason: 'e2e-perm',
    }),
    conCapacidad('RECORD_NOT_FOUND'),
    { variante: 'fichaje de supervisión', cubre: ['RB-A08', 'RB-X02', 'B-09'] },
  ),
  caso(
    'set_geofence_radius',
    () => ({ p_radius: 5000 }),
    admins('RADIUS_OUT_OF_RANGE'),
    { cubre: ['RB-X02', 'B-02'] },
  ),
  caso(
    'get_attendance_location',
    () => ({ p_record_type: 'attendance', p_record_id: U }),
    admins('RECORD_NOT_FOUND'),
    { variante: 'fichaje de empleado', cubre: ['RB-X02', 'B-40'] },
  ),
  caso(
    'get_attendance_location',
    () => ({ p_record_type: 'supervision', p_record_id: U }),
    admins('RECORD_NOT_FOUND'),
    { variante: 'fichaje de supervisión', cubre: ['RB-X02', 'B-40'] },
  ),
  // Preferencia propia: cualquier persona con sesión. Aceptan y retiran SU consentimiento; el caso
  // que verifica que solo toca la fila propia está en `92-geo-b1`.
  caso(
    'accept_location_consent',
    () => ({}),
    {
      empleado: 'OK',
      supervisor: 'OK',
      dual: 'OK',
      adminSin: 'OK',
      admin: 'OK',
      owner: 'OK',
    },
    { cubre: ['RB-X02', 'B-22'] },
  ),
  caso(
    'revoke_location_consent',
    () => ({}),
    {
      empleado: 'OK',
      supervisor: 'OK',
      dual: 'OK',
      adminSin: 'OK',
      admin: 'OK',
      owner: 'OK',
    },
    { cubre: ['RB-X02', 'B-22'] },
  ),
  caso(
    'geo_distance_m',
    () => ({ p_lat1: 0, p_lng1: 0, p_lat2: 0, p_lng2: 0 }),
    {
      empleado: 'OK',
      supervisor: 'OK',
      dual: 'OK',
      adminSin: 'OK',
      admin: 'OK',
      owner: 'OK',
    },
    { cubre: ['RB-X02', 'B-36'] },
  ),
  caso(
    'geo_evaluate',
    () => ({
      p_lat: 0,
      p_lng: 0,
      p_accuracy: 10,
      p_site_lat: 0,
      p_site_lng: 0,
      p_radius: 100,
      p_max_accuracy: 150,
    }),
    {
      empleado: 'OK',
      supervisor: 'OK',
      dual: 'OK',
      adminSin: 'OK',
      admin: 'OK',
      owner: 'OK',
    },
    { cubre: ['RB-X02', 'B-36'] },
  ),

  // --- P30 (0087): licencias que liberan turnos, fijos sin asignar, pizarra semanal y turnos pasados.
  // Los argumentos no escriben nada: la persona no existe (dueño y administradores pasan la puerta y
  // reciben el error propio) o es una vista previa. Los casos con datos están en `103-p30.permissions.ts`.
  caso(
    'save_employee_leave',
    () => ({
      p_leave_id: null,
      p_employee_id: U,
      p_starts_on: '2099-01-01',
      p_ends_on: null,
      p_reason: 'e2e-perm',
      p_preview: true,
    }),
    admins('EMPLOYEE_NOT_FOUND'),
    { cubre: ['RB-A03', 'RB-X02', 'CB-17', 'OH-08'] },
  ),
  caso(
    'employee_fixed_gaps',
    () => ({ p_employee_id: U, p_from: '2099-01-01', p_to: '2099-01-31' }),
    admins('OK'),
    { cubre: ['RB-A04', 'RB-X02', 'CB-17', 'OH-06'] },
  ),
  caso('employee_fixed_pattern', () => ({ p_employee_id: U }), admins('OK'), {
    cubre: ['RB-A05', 'RB-X02', 'CB-17', 'OH-07'],
  }),
  caso('get_employee_week_board', () => ({ p_employee_id: U }), admins('OK'), {
    cubre: ['RB-A05', 'RB-X02', 'CB-17', 'OH-07'],
  }),
  caso(
    'save_employee_week_board',
    () => ({ p_employee_id: U, p_blocks: [] }),
    admins('EMPLOYEE_NOT_FOUND'),
    { cubre: ['RB-A05', 'RB-X02', 'CB-17', 'OH-07'] },
  ),
  // Solo la dirección y la administración con «Gestionar asistencia»: el administrador sin
  // capacidades recibe FORBIDDEN. Con la hora de fin anterior al inicio pasan la puerta y reciben
  // INVALID_TIME_RANGE sin escribir nada.
  caso(
    'register_past_shift',
    () => ({
      p_client_id: U,
      p_site_id: U,
      p_date: '2020-01-01',
      p_start: '10:00',
      p_end: '08:00',
      p_employee_ids: [],
    }),
    conCapacidad('INVALID_TIME_RANGE'),
    { cubre: ['RB-A04', 'RB-A08', 'RB-X02', 'CB-17', 'OH-09'] },
  ),

  // --- Recarga de tareas en lote, «Mis servicios» y turnos del coordinador (0089, P32) ------------
  // Recargar las tareas de los turnos próximos pide `edit_checklists` (dueño y administrador con
  // todas las capacidades); con un cliente inexistente pasan la puerta y reciben CLIENT_NOT_FOUND sin
  // tocar nada. `get_my_services` no tiene puerta de rol (la vista que lee aplica la RLS): con un
  // período al revés cualquier persona con sesión recibe INVALID_DATE_RANGE; `get_supervisor_shifts`
  // es del rol coordinador (el doble rol incluido).
  caso(
    'count_outdated_template_shifts',
    () => ({ p_client_id: U }),
    conCapacidad('CLIENT_NOT_FOUND'),
    { cubre: ['RB-A05', 'RB-X02', 'CB-17', 'OJ-01'] },
  ),
  caso(
    'reload_template_shift_tasks',
    () => ({ p_client_id: U }),
    conCapacidad('CLIENT_NOT_FOUND'),
    { cubre: ['RB-A05', 'RB-X02', 'CB-17', 'OJ-01'] },
  ),
  caso(
    'get_my_services',
    () => ({ p_from: '2099-01-02', p_to: '2099-01-01' }),
    {
      empleado: 'INVALID_DATE_RANGE',
      supervisor: 'INVALID_DATE_RANGE',
      dual: 'INVALID_DATE_RANGE',
      ...admins('INVALID_DATE_RANGE'),
    },
    { cubre: ['RB-E02', 'RB-X02', 'OJ-03'] },
  ),
  caso(
    'get_supervisor_shifts',
    () => ({ p_from: '2099-01-02', p_to: '2099-01-01' }),
    { supervisor: 'INVALID_DATE_RANGE', dual: 'INVALID_DATE_RANGE' },
    { cubre: ['RB-S02', 'RB-X02', 'OJ-03'] },
  ),

  // --- Uso exclusivo de `service_role` (nadie con sesión las puede llamar) ----------------------
  // `admin_create_user_records` y `admin_find_orphan_account` las cierra `revoke all` (0035/0036);
  // la 0049 agrega el `revoke execute` explícito que el inventario estático busca.
  caso(
    'admin_find_orphan_account',
    () => ({ p_email: 'e2e-perm@example.invalid' }),
    SOLO_SERVICIO,
  ),
  caso(
    'admin_create_user_records',
    () => ({
      p_profile_id: U,
      p_actor_id: U,
      p_first_name: 'e2e',
      p_last_name: 'perm',
      p_roles: ['employee'],
    }),
    SOLO_SERVICIO,
  ),
  caso('evidence_cleanup_candidates', () => ({ p_limit: 1 }), SOLO_SERVICIO, {
    cubre: ['RB-X02', 'H-08'],
  }),
  caso('evidence_cleanup_mark', () => ({ p_ids: [] }), SOLO_SERVICIO, {
    cubre: ['RB-X02', 'H-08'],
  }),
]
