-- pgTAP de la migración 0002_enums.sql (DB-002, TEST-001).
--
-- Convención (ver supabase/tests/README.md): todo el archivo corre en una transacción que
-- termina en `rollback`. La extensión pgtap se crea (si hace falta) dentro de esta misma
-- transacción.
--
-- Cada enum se verifica con enum_has_labels(schema, enum, labels[], descripción), que compara
-- los valores exactos y en el mismo orden de 04_Modelo_de_Datos.md sección 3 (y sección 2.6 para
-- security_event_type).

begin;

-- `supabase test db --linked` entra con el rol temporal `cli_login_postgres`, que es miembro de
-- `postgres` pero no hereda sus permisos: sin tomar el rol, no hay acceso ni al esquema
-- `extensions` ni a `public`. En el CI la conexión ya es `postgres` y esta línea no cambia nada.
set local role postgres;

-- pgtap vive en el esquema `extensions`, que no está en el search_path: sin esta línea, `plan()`
-- y el resto de las aserciones no se encuentran.
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

select plan(15);

select enum_has_labels(
  'public', 'app_role',
  array['owner', 'admin', 'supervisor', 'employee'],
  'app_role tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'admin_capability',
  array[
    'manage_users', 'cancel_shifts', 'edit_ratings', 'edit_checklists',
    'manage_attendance', 'generate_shifts', 'manage_supervisions', 'manage_stock'
  ],
  'admin_capability tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'client_status',
  array['active', 'suspended', 'closed'],
  'client_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'site_status',
  array['active', 'inactive'],
  'site_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'employee_status',
  array['active', 'terminated'],
  'employee_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'service_status',
  array['active', 'paused', 'ended'],
  'service_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'shift_status',
  array['scheduled', 'assigned', 'in_progress', 'completed', 'cancelled'],
  'shift_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'assignment_status',
  array['expected', 'delay_notified', 'absence_notified', 'present', 'finished'],
  'assignment_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'task_status',
  array['pending', 'in_progress', 'done', 'not_done'],
  'task_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'attendance_kind',
  array['check_in', 'check_out'],
  'attendance_kind tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'attendance_source',
  array['employee_app', 'admin'],
  'attendance_source tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'notice_kind',
  array['delay', 'absence', 'on_the_way'],
  'notice_kind tiene los valores exactos y en orden (on_the_way agregado en 0032, P19.5a)'
);

select enum_has_labels(
  'public', 'absence_reason',
  array['illness', 'personal', 'procedure', 'transport', 'other'],
  'absence_reason tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'supervision_status',
  array['assigned', 'in_progress', 'completed', 'not_done', 'cancelled'],
  'supervision_status tiene los valores exactos y en orden'
);

select enum_has_labels(
  'public', 'security_event_type',
  array[
    'sign_in', 'sign_in_failed', 'user_created', 'user_deactivated',
    'user_reactivated', 'password_reset_by_admin', 'sessions_revoked',
    'roles_changed', 'capabilities_changed', 'email_changed',
    'admin_action_rejected', 'name_changed', 'service_deleted',
    'attendance_time_corrected', 'geo_validation_overridden', 'geofence_radius_changed',
    'media_deleted',
    'workday_corrected',
    'workday_auto_closed',
    'stock_movement_voided',
    'supply_price_changed',
    'credentials_viewed',
    'password_changed_by_user',
    'record_deleted',
    'assignment_corrected'
  ],
  'security_event_type tiene los valores exactos y en orden (04 sección 2.6; admin_action_rejected agregado en 0030, SEG-03; name_changed en 0032, P19.5a; service_deleted en 0044, AJ3-01; los tres de corrección de fichajes y radio en 0052, P22.1; media_deleted en 0058, P21.8a; workday_corrected y workday_auto_closed en 0062, P24.1; stock_movement_voided y supply_price_changed en 0069, P25.1; credentials_viewed y password_changed_by_user en 0075, P26.1; record_deleted en 0078, P27.1; assignment_corrected en 0100, P45)'
);

select * from finish();

rollback;
