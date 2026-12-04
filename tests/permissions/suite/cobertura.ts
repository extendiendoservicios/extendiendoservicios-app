// tests/permissions/suite/cobertura.ts — TEST-019 (P18.3)
//
// Lo que la matriz declara cubrir fuera de las tablas, vistas y RPC (que se derivan de `tablas.ts`,
// `vistas.ts` y `rpc.ts`). El test de inventario compara esto con las migraciones y con las Edge
// Functions del repositorio: si aparece un bucket, una función o una acción nueva sin casos,
// falla hasta que se la agregue a la matriz (y a esta lista).

export const BUCKETS_CUBIERTOS = ['avatars', 'branding'] as const

/** Acciones de `admin-users` que cubre la suite propia `97-credenciales.permissions.ts` (P26.4). */
export const ACCIONES_DE_CREDENCIALES = [
  'get_credentials',
  'get_access_status',
  'change_own_password',
] as const

/** Edge Functions cubiertas y las acciones de cada una (ver `edge-casos.ts`). */
export const EDGE_CUBIERTAS: Record<string, readonly string[]> = {
  'admin-users': [
    'create_user',
    'reset_password',
    'update_email',
    'sign_out_user',
    'deactivate_user',
    'reactivate_user',
    // P27.1 (OD-22): borrado físico de un empleado, solo el dueño (`edge-casos.ts`).
    'delete_user',
    // P26.1 (credenciales): sus casos viven en `97-credenciales.permissions.ts`.
    ...ACCIONES_DE_CREDENCIALES,
  ],
  // Sin acciones: se autentica con el secreto del encabezado, no con un JWT (H-08, P21.1). Sus
  // casos están en `61-edge-evidence-cleanup.permissions.ts`.
  'evidence-cleanup': [],
}

/**
 * Objetos cuyos casos viven en una suite propia y no en las matrices genéricas (`tablas.ts`,
 * `vistas.ts`, `rpc.ts`). Cada uno se vincula al archivo que lo cubre, y el inventario comprueba
 * que ese archivo exista y nombre de verdad al objeto: no alcanza con declararlo.
 */
export type SuiteExterna =
  | '90-evidencia.permissions.ts'
  | '91-modulos-p19.permissions.ts'
  | '61-edge-evidence-cleanup.permissions.ts'
  | '95-insumos.permissions.ts'
  | '96-client-photos.permissions.ts'
  | '97-credenciales.permissions.ts'
  | '102-p29.permissions.ts'
  | '103-p30.permissions.ts'
  | '104-p31.permissions.ts'
  | '105-p37-agenda.permissions.ts'

export const COBERTURA_EXTERNA: {
  tablas: Record<string, SuiteExterna>
  vistas: Record<string, SuiteExterna>
  rpc: Record<string, SuiteExterna>
  buckets: Record<string, SuiteExterna>
} = {
  tablas: {
    // Agenda (0092, 0093 y 0095, P37 y P40): cada elemento es de su autor y de quien se lo compartió; solo leen dueño y administradores; se escribe con las RPC `save_`, `delete_`, `share_` y `unshare_agenda_*`.
    agenda_items: '105-p37-agenda.permissions.ts',
    agenda_item_shares: '105-p37-agenda.permissions.ts',
    agenda_employee_colors: '105-p37-agenda.permissions.ts',
    agenda_staff_lines: '105-p37-agenda.permissions.ts',
    // Observaciones del calendario del empleado (0088, P31.1, D-08): solo dueño y administradores; se escribe con las RPC `save_` y `delete_employee_calendar_note`.
    employee_calendar_notes: '104-p31.permissions.ts',
    // Pizarra semanal de la ficha (0087, P30.1, OH-07): solo la dirección y la administración leen; se escribe con `save_employee_week_board`.
    employee_week_boards: '103-p30.permissions.ts',
    // Cierre de avisos de «Requiere atención» (0085, P29.1, OG-02): solo la dirección y la administración leen.
    attention_dismissals: '102-p29.permissions.ts',
    // Credenciales visibles (0075, P26.4): sin políticas, nadie la lee ni la escribe por PostgREST
    account_credentials: '97-credenciales.permissions.ts',
    // Módulo H (0047)
    shift_media: '90-evidencia.permissions.ts',
    // Avisos y anuncios (0042), datos bancarios y observación del turno (0040), fijos (0041)
    announcements: '91-modulos-p19.permissions.ts',
    announcement_recipients: '91-modulos-p19.permissions.ts',
    announcement_reads: '91-modulos-p19.permissions.ts',
    client_bank_details: '91-modulos-p19.permissions.ts',
    employee_bank_details: '91-modulos-p19.permissions.ts',
    shift_observations: '91-modulos-p19.permissions.ts',
    service_fixed_employees: '91-modulos-p19.permissions.ts',
    // Insumos y control de stock (0070, P25.5c)
    supply_categories: '95-insumos.permissions.ts',
    supplies: '95-insumos.permissions.ts',
    supply_price_changes: '95-insumos.permissions.ts',
    stock_movements: '95-insumos.permissions.ts',
    stock_movement_lines: '95-insumos.permissions.ts',
    stock_counts: '95-insumos.permissions.ts',
    stock_count_lines: '95-insumos.permissions.ts',
    supply_shortage_reports: '95-insumos.permissions.ts',
  },
  vistas: {
    // Lectura de la Agenda con autor y destinatarios (0095, P40, AP-14): security invoker, la misma regla que la tabla.
    v_agenda_items: '105-p37-agenda.permissions.ts',
    // Próximos 7 días del coordinador (0088, P31.1, D-09): solo el rol coordinador.
    v_supervisor_upcoming: '104-p31.permissions.ts',
    v_shift_media: '90-evidencia.permissions.ts',
    v_announcements_admin: '91-modulos-p19.permissions.ts',
    v_announcement_recipients: '91-modulos-p19.permissions.ts',
    v_my_announcements: '91-modulos-p19.permissions.ts',
    // Insumos y control de stock (0070 y 0072, P25.5c)
    v_supply_catalog: '95-insumos.permissions.ts',
    v_stock_admin: '95-insumos.permissions.ts',
    v_stock_movements_admin: '95-insumos.permissions.ts',
    v_stock_counts_admin: '95-insumos.permissions.ts',
    v_supply_consumption_by_client: '95-insumos.permissions.ts',
    v_my_withdrawals: '95-insumos.permissions.ts',
    v_my_shortage_reports: '95-insumos.permissions.ts',
    v_withdrawal_shift_options: '95-insumos.permissions.ts',
    v_withdrawal_site_options: '95-insumos.permissions.ts',
    v_withdrawal_shift_options_admin: '95-insumos.permissions.ts',
    v_withdrawal_site_options_admin: '95-insumos.permissions.ts',
  },
  rpc: {
    // Agenda (0092, 0093 y 0095, P37 y P40): solo dueño y administradores; lo personal es de su autor.
    save_agenda_item: '105-p37-agenda.permissions.ts',
    delete_agenda_item: '105-p37-agenda.permissions.ts',
    set_agenda_item_resolved: '105-p37-agenda.permissions.ts',
    duplicate_agenda_item_to_next_month: '105-p37-agenda.permissions.ts',
    mark_agenda_item_client: '105-p37-agenda.permissions.ts',
    share_agenda_item: '105-p37-agenda.permissions.ts',
    unshare_agenda_item: '105-p37-agenda.permissions.ts',
    set_agenda_employee_color: '105-p37-agenda.permissions.ts',
    set_agenda_employee_fixed_line: '105-p37-agenda.permissions.ts',
    save_agenda_staff_line: '105-p37-agenda.permissions.ts',
    delete_agenda_staff_line: '105-p37-agenda.permissions.ts',
    // Observaciones del 23 nov (0088, P31.1): observaciones del calendario del empleado
    save_employee_calendar_note: '104-p31.permissions.ts',
    delete_employee_calendar_note: '104-p31.permissions.ts',
    list_employee_calendar_notes: '104-p31.permissions.ts',
    // Observaciones del 14 nov (0085, P29.1)
    dismiss_attention: '102-p29.permissions.ts',
    reopen_attention: '102-p29.permissions.ts',
    map_active_sites: '102-p29.permissions.ts',
    admin_users_directory: '102-p29.permissions.ts',
    find_clients_by_cuit: '102-p29.permissions.ts',
    begin_shift_media: '90-evidencia.permissions.ts',
    confirm_shift_media: '90-evidencia.permissions.ts',
    remove_shift_media: '90-evidencia.permissions.ts',
    set_shift_media_keep: '90-evidencia.permissions.ts',
    set_shift_media_keep_many: '90-evidencia.permissions.ts',
    delete_shift_media: '90-evidencia.permissions.ts',
    storage_usage: '90-evidencia.permissions.ts',
    set_media_retention: '90-evidencia.permissions.ts',
    // Insumos y control de stock (0070, P25.5c)
    upsert_supply: '95-insumos.permissions.ts',
    set_supply_active: '95-insumos.permissions.ts',
    set_supply_prices: '95-insumos.permissions.ts',
    upsert_supply_category: '95-insumos.permissions.ts',
    register_stock_entry: '95-insumos.permissions.ts',
    adjust_stock: '95-insumos.permissions.ts',
    register_withdrawal: '95-insumos.permissions.ts',
    void_stock_movement: '95-insumos.permissions.ts',
    register_stock_count: '95-insumos.permissions.ts',
    report_supply_shortage: '95-insumos.permissions.ts',
    resolve_supply_shortage: '95-insumos.permissions.ts',
    get_stock_summary: '95-insumos.permissions.ts',
  },
  buckets: {
    evidence: '90-evidencia.permissions.ts',
    'supply-images': '95-insumos.permissions.ts',
    // Lo agregó P19.6c (0039); la matriz no lo veía por el guion del nombre (P25.5c).
    'client-photos': '96-client-photos.permissions.ts',
  },
}
