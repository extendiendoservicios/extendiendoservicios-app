-- pgTAP de la migración 0100_p45_corregir_turnos_agenda_y_coordinador.sql, parte 1 (P45.1):
--   OT-01  correct_assignment, correct_assignment_preview, cancel_shift_with_moves (D-01 a D-11),
--   D-03   auditoría: una asignación quitada con fichajes deja de sumar horas y de figurar en la
--          planilla del cliente.
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f100a000-...'. Fechas fijas: 2001 (pasado) y 2199 (futuro), así que nada
-- depende del día ni de la hora en que corra.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0100a;
grant usage on schema tests_0100a to authenticated, anon;

create or replace function tests_0100a.as_user(p_email text)
returns void
language plpgsql
as $$
declare
  v_user_id uuid;
  v_claims jsonb;
begin
  perform set_config('role', 'postgres', true);
  select id into v_user_id from auth.users where email = p_email;
  if v_user_id is null then
    raise exception 'tests_0100a.as_user: no existe auth.users.email = %', p_email;
  end if;
  v_claims := (
    app.custom_access_token_hook(
      jsonb_build_object(
        'user_id', v_user_id::text,
        'claims', jsonb_build_object('sub', v_user_id::text, 'email', p_email, 'role', 'authenticated')
      )
    )
  ) -> 'claims';
  perform set_config('role', 'authenticated', true);
  perform set_config('request.jwt.claims', v_claims::text, true);
end;
$$;

grant execute on function tests_0100a.as_user(text) to authenticated, anon;

-- Corre una sentencia y devuelve {hint, message, detail, state} del error, o null si no falló.
create or replace function tests_0100a.err(p_sql text)
returns jsonb
language plpgsql
as $$
declare
  v_hint text;
  v_msg text;
  v_detail text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint, v_msg = message_text, v_detail = pg_exception_detail;
  return jsonb_build_object('hint', v_hint, 'message', v_msg, 'detail', v_detail, 'state', sqlstate);
end;
$$;

grant execute on function tests_0100a.err(text) to authenticated, anon;

-- Resultados de las RPC para revisarlos después como postgres.
create temporary table r (k text primary key, v jsonb) on commit drop;
grant all on r to authenticated;

select plan(109);

-- Fixtures -------------------------------------------------------------------------------------

insert into public.clients (id, legal_name, trade_name, status, calendar_color) values
  ('f100a000-0000-0000-0000-000000000001', 'Cliente 0100a SA', 'CLI 0100a', 'active', 3),
  ('f100a000-0000-0000-0000-000000000002', 'Otro cliente 0100a SA', 'OTRO 0100a', 'active', 5);
insert into public.sites (id, client_id, name, address, latitude, longitude, status) values
  ('f100a000-0000-0000-0000-000000000011', 'f100a000-0000-0000-0000-000000000001', 'Sede Uno', 'Dirección 1', -34.6, -58.4, 'active'),
  ('f100a000-0000-0000-0000-000000000012', 'f100a000-0000-0000-0000-000000000002', 'Sede Dos', 'Dirección 2', -34.7, -58.5, 'active');

insert into auth.users (id, email, raw_user_meta_data) values
  ('f100a000-0000-0000-0000-000000000081', 'test-db0100a-owner@example.com', jsonb_build_object('first_name', 'Dueño', 'last_name', 'Cien')),
  ('f100a000-0000-0000-0000-000000000082', 'test-db0100a-adm@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'Completo')),
  ('f100a000-0000-0000-0000-000000000083', 'test-db0100a-admsin@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'SinCapacidad')),
  ('f100a000-0000-0000-0000-000000000084', 'test-db0100a-admcancel@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'SoloCancelar')),
  ('f100a000-0000-0000-0000-000000000085', 'test-db0100a-admasis@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'SoloAsistencia')),
  ('f100a000-0000-0000-0000-000000000091', 'test-db0100a-sup@example.com', jsonb_build_object('first_name', 'Sofía', 'last_name', 'Coordinadora')),
  ('f100a000-0000-0000-0000-0000000000b1', 'test-db0100a-e01@example.com', jsonb_build_object('first_name', 'Uno', 'last_name', 'Alfa')),
  ('f100a000-0000-0000-0000-0000000000b2', 'test-db0100a-e02@example.com', jsonb_build_object('first_name', 'Dos', 'last_name', 'Bravo')),
  ('f100a000-0000-0000-0000-0000000000b3', 'test-db0100a-e03@example.com', jsonb_build_object('first_name', 'Tres', 'last_name', 'Charlie')),
  ('f100a000-0000-0000-0000-0000000000b4', 'test-db0100a-e04@example.com', jsonb_build_object('first_name', 'Cuatro', 'last_name', 'Delta')),
  ('f100a000-0000-0000-0000-0000000000b5', 'test-db0100a-e05@example.com', jsonb_build_object('first_name', 'Cinco', 'last_name', 'Eco')),
  ('f100a000-0000-0000-0000-0000000000b6', 'test-db0100a-e06@example.com', jsonb_build_object('first_name', 'Seis', 'last_name', 'Foxtrot')),
  ('f100a000-0000-0000-0000-0000000000b7', 'test-db0100a-e07@example.com', jsonb_build_object('first_name', 'Siete', 'last_name', 'Golf')),
  ('f100a000-0000-0000-0000-0000000000b8', 'test-db0100a-e08@example.com', jsonb_build_object('first_name', 'Ocho', 'last_name', 'Hotel')),
  ('f100a000-0000-0000-0000-0000000000b9', 'test-db0100a-e09@example.com', jsonb_build_object('first_name', 'Nueve', 'last_name', 'India')),
  ('f100a000-0000-0000-0000-0000000000ba', 'test-db0100a-e10@example.com', jsonb_build_object('first_name', 'Diez', 'last_name', 'Juliet')),
  ('f100a000-0000-0000-0000-0000000000bb', 'test-db0100a-e11@example.com', jsonb_build_object('first_name', 'Once', 'last_name', 'Kilo')),
  ('f100a000-0000-0000-0000-0000000000bc', 'test-db0100a-e12@example.com', jsonb_build_object('first_name', 'Doce', 'last_name', 'Lima')),
  ('f100a000-0000-0000-0000-0000000000bd', 'test-db0100a-e13@example.com', jsonb_build_object('first_name', 'Trece', 'last_name', 'Mike')),
  ('f100a000-0000-0000-0000-0000000000be', 'test-db0100a-e14@example.com', jsonb_build_object('first_name', 'Catorce', 'last_name', 'Nova')),
  ('f100a000-0000-0000-0000-0000000000bf', 'test-db0100a-e15@example.com', jsonb_build_object('first_name', 'Quince', 'last_name', 'Oscar')),
  ('f100a000-0000-0000-0000-0000000000c0', 'test-db0100a-e16@example.com', jsonb_build_object('first_name', 'Dieciséis', 'last_name', 'Papa')),
  ('f100a000-0000-0000-0000-0000000000c1', 'test-db0100a-e17@example.com', jsonb_build_object('first_name', 'Diecisiete', 'last_name', 'Quebec')),
  ('f100a000-0000-0000-0000-0000000000c2', 'test-db0100a-e18@example.com', jsonb_build_object('first_name', 'Dieciocho', 'last_name', 'Romeo')),
  ('f100a000-0000-0000-0000-0000000000c3', 'test-db0100a-e19@example.com', jsonb_build_object('first_name', 'Diecinueve', 'last_name', 'Sierra'));

insert into public.user_roles (profile_id, role) values
  ('f100a000-0000-0000-0000-000000000081', 'owner'),
  ('f100a000-0000-0000-0000-000000000082', 'admin'),
  ('f100a000-0000-0000-0000-000000000083', 'admin'),
  ('f100a000-0000-0000-0000-000000000084', 'admin'),
  ('f100a000-0000-0000-0000-000000000085', 'admin'),
  ('f100a000-0000-0000-0000-000000000091', 'supervisor');
insert into public.user_roles (profile_id, role)
select ('f100a000-0000-0000-0000-0000000000' || lpad(to_hex(n), 2, '0'))::uuid, 'employee'
from generate_series(177, 195) n;

insert into public.admin_capabilities (profile_id, capability, enabled) values
  ('f100a000-0000-0000-0000-000000000082', 'manage_attendance', true),
  ('f100a000-0000-0000-0000-000000000082', 'cancel_shifts', true),
  ('f100a000-0000-0000-0000-000000000084', 'cancel_shifts', true),
  ('f100a000-0000-0000-0000-000000000085', 'manage_attendance', true);

insert into public.employees (profile_id, dni, status)
select ('f100a000-0000-0000-0000-0000000000' || lpad(to_hex(n), 2, '0'))::uuid, '9810' || lpad(n::text, 4, '0'), 'active'
from generate_series(177, 195) n;
insert into public.employees (profile_id, dni, status) values
  ('f100a000-0000-0000-0000-000000000091', '98100091', 'active');

-- Escenarios (cada uno con sus propias personas y turnos) -------------------------------------

-- A: turno finalizado con dos personas (b1, b2) que ficharon.
-- B: pasar a un turno finalizado completo (b3 -> destino con b4), b5 cancela el original.
-- C: el fichaje cae en el mismo día del destino (b6).
-- D: pasar a un turno nuevo de otro cliente y sede (b7).
-- E: turno en curso con una sola persona presente (b8), pasa a un turno futuro; b9 con licencia.
-- F: turno en curso con dos personas, una presente (ba) y otra esperada (bb).
-- G: turno cancelado con la persona liberada (bc).
-- H: cancelar con pases (bd, be, bf, c0); I: todo o nada (c1, c2); J: permisos (c3).
insert into public.shifts (id, client_id, site_id, shift_date, start_time, end_time, required_staff, status, generated) values
  ('f100a000-0000-0000-0000-000000000101', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-02', '09:00', '13:00', 2, 'completed', false),
  ('f100a000-0000-0000-0000-000000000102', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-03', '09:00', '13:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000103', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-04', '14:00', '18:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000104', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-05', '09:00', '13:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000105', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-09', '09:00', '13:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000106', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-09', '14:00', '18:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000107', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-10', '09:00', '13:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000108', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-12', '09:00', '13:00', 1, 'in_progress', false),
  ('f100a000-0000-0000-0000-000000000109', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-07-01', '15:00', '17:00', 1, 'scheduled', false),
  ('f100a000-0000-0000-0000-00000000010a', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-13', '09:00', '13:00', 2, 'in_progress', false),
  ('f100a000-0000-0000-0000-00000000010b', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-14', '09:00', '13:00', 1, 'scheduled', false),
  ('f100a000-0000-0000-0000-00000000010c', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-08-03', '10:00', '12:00', 3, 'assigned', false),
  ('f100a000-0000-0000-0000-00000000010d', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-08-04', '10:00', '12:00', 2, 'scheduled', false),
  ('f100a000-0000-0000-0000-00000000010e', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-09-01', '10:00', '12:00', 2, 'assigned', false),
  ('f100a000-0000-0000-0000-00000000010f', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-09-02', '10:00', '12:00', 1, 'assigned', false),
  ('f100a000-0000-0000-0000-000000000110', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-09-10', '10:00', '12:00', 1, 'assigned', false),
  ('f100a000-0000-0000-0000-000000000111', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-09-11', '10:00', '12:00', 1, 'scheduled', false),
  ('f100a000-0000-0000-0000-000000000112', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-09-12', '10:00', '12:00', 1, 'scheduled', false);

-- Un segundo turno futuro libre para el pase de b9 (sin licencia) y un turno pasado para su licencia.
insert into public.shifts (id, client_id, site_id, shift_date, start_time, end_time, required_staff, status, generated) values
  ('f100a000-0000-0000-0000-000000000121', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-06', '09:00', '13:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000122', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-06', '14:00', '18:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000123', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2001-04-07', '09:00', '13:00', 1, 'completed', false),
  ('f100a000-0000-0000-0000-000000000125', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', '2199-08-04', '11:00', '13:00', 1, 'scheduled', false);

update public.shifts
set status = 'cancelled', cancelled_at = now(), cancelled_by = 'f100a000-0000-0000-0000-000000000082', cancel_reason = 'Cancelado de prueba'
where id = 'f100a000-0000-0000-0000-00000000010b';

insert into public.assignments (id, shift_id, employee_id, status, released_at, released_by) values
  ('f100a000-0000-0000-0000-000000000201', 'f100a000-0000-0000-0000-000000000101', 'f100a000-0000-0000-0000-0000000000b1', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000202', 'f100a000-0000-0000-0000-000000000101', 'f100a000-0000-0000-0000-0000000000b2', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000203', 'f100a000-0000-0000-0000-000000000102', 'f100a000-0000-0000-0000-0000000000b3', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000204', 'f100a000-0000-0000-0000-000000000103', 'f100a000-0000-0000-0000-0000000000b4', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000205', 'f100a000-0000-0000-0000-000000000104', 'f100a000-0000-0000-0000-0000000000b5', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000206', 'f100a000-0000-0000-0000-000000000105', 'f100a000-0000-0000-0000-0000000000b6', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000207', 'f100a000-0000-0000-0000-000000000107', 'f100a000-0000-0000-0000-0000000000b7', 'finished', null, null),
  ('f100a000-0000-0000-0000-000000000208', 'f100a000-0000-0000-0000-000000000108', 'f100a000-0000-0000-0000-0000000000b8', 'present', null, null),
  ('f100a000-0000-0000-0000-000000000209', 'f100a000-0000-0000-0000-000000000123', 'f100a000-0000-0000-0000-0000000000b9', 'finished', null, null),
  ('f100a000-0000-0000-0000-00000000020a', 'f100a000-0000-0000-0000-00000000010a', 'f100a000-0000-0000-0000-0000000000ba', 'present', null, null),
  ('f100a000-0000-0000-0000-00000000020b', 'f100a000-0000-0000-0000-00000000010a', 'f100a000-0000-0000-0000-0000000000bb', 'expected', null, null),
  ('f100a000-0000-0000-0000-00000000020c', 'f100a000-0000-0000-0000-00000000010b', 'f100a000-0000-0000-0000-0000000000bc', 'expected', now(), 'f100a000-0000-0000-0000-000000000082'),
  ('f100a000-0000-0000-0000-00000000020d', 'f100a000-0000-0000-0000-00000000010c', 'f100a000-0000-0000-0000-0000000000bd', 'expected', null, null),
  ('f100a000-0000-0000-0000-00000000020e', 'f100a000-0000-0000-0000-00000000010c', 'f100a000-0000-0000-0000-0000000000be', 'expected', null, null),
  ('f100a000-0000-0000-0000-00000000020f', 'f100a000-0000-0000-0000-00000000010c', 'f100a000-0000-0000-0000-0000000000bf', 'expected', null, null),
  ('f100a000-0000-0000-0000-000000000210', 'f100a000-0000-0000-0000-00000000010d', 'f100a000-0000-0000-0000-0000000000c0', 'expected', null, null),
  ('f100a000-0000-0000-0000-000000000211', 'f100a000-0000-0000-0000-00000000010e', 'f100a000-0000-0000-0000-0000000000c1', 'expected', null, null),
  ('f100a000-0000-0000-0000-000000000212', 'f100a000-0000-0000-0000-00000000010e', 'f100a000-0000-0000-0000-0000000000c2', 'expected', null, null),
  ('f100a000-0000-0000-0000-000000000213', 'f100a000-0000-0000-0000-00000000010f', 'f100a000-0000-0000-0000-0000000000c0', 'expected', null, null),
  ('f100a000-0000-0000-0000-000000000214', 'f100a000-0000-0000-0000-000000000110', 'f100a000-0000-0000-0000-0000000000c3', 'expected', null, null);

insert into public.attendance_records (assignment_id, kind, recorded_at, source, recorded_by, reason, geo_status, geo_unvalidated_reason) values
  ('f100a000-0000-0000-0000-000000000201', 'check_in', app.local_ts('2001-04-02', '09:05'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000201', 'check_out', app.local_ts('2001-04-02', '13:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000202', 'check_in', app.local_ts('2001-04-02', '09:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000202', 'check_out', app.local_ts('2001-04-02', '12:55'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000203', 'check_in', app.local_ts('2001-04-03', '09:10'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000203', 'check_out', app.local_ts('2001-04-03', '13:05'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000204', 'check_in', app.local_ts('2001-04-04', '14:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000204', 'check_out', app.local_ts('2001-04-04', '18:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000205', 'check_in', app.local_ts('2001-04-05', '09:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000205', 'check_out', app.local_ts('2001-04-05', '13:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000206', 'check_in', app.local_ts('2001-04-09', '09:03'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000206', 'check_out', app.local_ts('2001-04-09', '13:01'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000207', 'check_in', app.local_ts('2001-04-10', '09:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000207', 'check_out', app.local_ts('2001-04-10', '13:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000208', 'check_in', app.local_ts('2001-04-12', '09:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-00000000020a', 'check_in', app.local_ts('2001-04-13', '09:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record');

insert into public.attendance_records (assignment_id, kind, recorded_at, source, recorded_by, reason, geo_status, geo_unvalidated_reason) values
  ('f100a000-0000-0000-0000-000000000209', 'check_in', app.local_ts('2001-04-07', '09:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000209', 'check_out', app.local_ts('2001-04-07', '13:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record');

-- Licencia de b9 el 2199-07-01 (destino futuro: bloquea) y el 2001-04-06 (destino pasado: avisa).
insert into public.employee_leaves (employee_id, starts_on, ends_on, reason) values
  ('f100a000-0000-0000-0000-0000000000b9', '2199-07-01', '2199-07-02', 'Vacaciones'),
  ('f100a000-0000-0000-0000-0000000000b9', '2001-04-06', '2001-04-06', 'Examen');

insert into public.assignments (id, shift_id, employee_id, status) values
  ('f100a000-0000-0000-0000-000000000221', 'f100a000-0000-0000-0000-000000000122', 'f100a000-0000-0000-0000-0000000000c3', 'finished');
insert into public.attendance_records (assignment_id, kind, recorded_at, source, recorded_by, reason, geo_status, geo_unvalidated_reason) values
  ('f100a000-0000-0000-0000-000000000221', 'check_in', app.local_ts('2001-04-06', '14:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record'),
  ('f100a000-0000-0000-0000-000000000221', 'check_out', app.local_ts('2001-04-06', '18:00'), 'admin', null, 'Fichaje de prueba', 'unvalidated', 'admin_record');

-- Estructura -----------------------------------------------------------------------------------

select has_function('public', 'correct_assignment', array['uuid', 'text', 'uuid', 'jsonb', 'boolean', 'timestamp with time zone', 'timestamp with time zone', 'boolean'], 'correct_assignment');
select has_function('public', 'correct_assignment_preview', array['uuid', 'uuid', 'date', 'time without time zone', 'time without time zone', 'boolean'], 'correct_assignment_preview');
select has_function('public', 'cancel_shift_with_moves', array['uuid', 'text', 'jsonb'], 'cancel_shift_with_moves');
select has_function('public', 'cancel_shift', array['uuid', 'text'], 'cancel_shift conserva su firma');
select ok('assignment_corrected' = any (enum_range(null::public.security_event_type)::text[]), 'el enum tiene assignment_corrected');
select ok(not has_function_privilege('anon', 'public.correct_assignment(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, boolean)', 'execute'), 'anon no ejecuta correct_assignment');
select ok(not has_function_privilege('authenticated', 'app.correct_assignment_core(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, text)', 'execute'), 'authenticated no ejecuta el cuerpo interno');

-- Permisos -------------------------------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-e01@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'x') $$) ->> 'hint',
  'FORBIDDEN', 'un empleado no corrige asignaciones');
select tests_0100a.as_user('test-db0100a-sup@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'x') $$) ->> 'hint',
  'FORBIDDEN', 'un coordinador no corrige asignaciones');
select is(
  tests_0100a.err($$ select public.correct_assignment_preview('f100a000-0000-0000-0000-000000000201') $$) ->> 'hint',
  'FORBIDDEN', 'un coordinador no usa la vista previa');
select tests_0100a.as_user('test-db0100a-admsin@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'x') $$) ->> 'hint',
  'FORBIDDEN', 'un administrador sin Gestionar asistencia no corrige');
select tests_0100a.as_user('test-db0100a-admcancel@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'x') $$) ->> 'hint',
  'FORBIDDEN', 'un administrador solo con Cancelar turnos no corrige');
select tests_0100a.as_user('test-db0100a-admasis@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'x', null, null, false, null, null, true) $$) ->> 'hint',
  'FORBIDDEN', 'cancelar el original exige además Cancelar turnos');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-000000000112', 'x') $$) ->> 'hint',
  'FORBIDDEN', 'cancelar con pases exige Cancelar turnos');

-- Vista previa ----------------------------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
insert into r values ('prev_a', public.correct_assignment_preview('f100a000-0000-0000-0000-000000000201'));
insert into r values ('prev_c', public.correct_assignment_preview(
  'f100a000-0000-0000-0000-000000000206', 'f100a000-0000-0000-0000-000000000106'));
insert into r values ('prev_b', public.correct_assignment_preview(
  'f100a000-0000-0000-0000-000000000203', 'f100a000-0000-0000-0000-000000000103'));
set local role postgres;

select is((select v #>> '{punches,check_in_at}' from r where k = 'prev_a')::timestamptz, app.local_ts('2001-04-02', '09:05'), 'la vista previa trae el horario fichado');
select is((select (v ->> 'remaining')::int from r where k = 'prev_a'), 1, 'queda una persona en el turno original');
select is((select (v ->> 'will_be_empty')::boolean from r where k = 'prev_a'), false, 'el turno no queda vacío');
select ok((select v -> 'history_kept' ? 'media' from r where k = 'prev_a'), 'la vista previa informa lo que se queda en el original (D-10)');
select is((select (v ->> 'has_history_kept')::boolean from r where k = 'prev_a'), false, 'sin fotos ni insumos, no hay historia que avisar');
select is((select v #>> '{target,kind}' from r where k = 'prev_c'), 'past', 'el destino finalizado es pasado');
select is((select (v #>> '{target,proposed_from_punches}')::boolean from r where k = 'prev_c'), true, 'si fichó ese mismo día, se propone su horario fichado (D-04)');
select is((select (v #>> '{target,proposed_check_in_at}')::timestamptz from r where k = 'prev_c'), app.local_ts('2001-04-09', '09:03'), 'inicio propuesto = el fichado');
select is((select v #>> '{target,proposed_from_punches}' from r where k = 'prev_b'), 'false', 'si fichó otro día, se propone el horario del turno de destino');
select is((select (v #>> '{target,proposed_check_in_at}')::timestamptz from r where k = 'prev_b'), app.local_ts('2001-04-04', '14:00'), 'inicio propuesto = el del turno de destino');
select is((select (v #>> '{target,is_full}')::boolean from r where k = 'prev_b'), true, 'avisa que el destino tiene la dotación completa (D-02)');

-- Quitar de un turno finalizado (D-01, D-03) -------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', '   ') $$) ->> 'hint',
  'REASON_REQUIRED', 'el motivo es obligatorio');
insert into r values ('rem_a', public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'Se asignó por error'));
set local role postgres;

select is((select v ->> 'action' from r where k = 'rem_a'), 'remove', 'quitar devuelve action remove');
select ok((select removed_at is not null and removed_reason = 'Se asignó por error' and removed_by = 'f100a000-0000-0000-0000-000000000082'
           from public.assignments where id = 'f100a000-0000-0000-0000-000000000201'), 'la asignación queda quitada, con motivo y quién');
select is((select count(*)::int from public.attendance_records where assignment_id = 'f100a000-0000-0000-0000-000000000201'), 2, 'los fichajes quedan como historia (D-03)');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000101'), 'completed'::public.shift_status, 'el turno finalizado con otra persona sigue finalizado');
select is((select worked_minutes from public.v_assignments_board where id = 'f100a000-0000-0000-0000-000000000201'), 0, 'la asignación quitada ya no suma horas');
select is((select minutes_late from public.v_assignments_board where id = 'f100a000-0000-0000-0000-000000000201'), null, 'ni marca demora');
select ok((select worked_minutes > 0 from public.v_assignments_board where id = 'f100a000-0000-0000-0000-000000000202'), 'la otra persona sigue sumando horas');
select is((select count(*)::int from public.security_events where event_type = 'assignment_corrected' and details ->> 'assignment_id' = 'f100a000-0000-0000-0000-000000000201'
           and details ->> 'action' = 'remove' and details ->> 'reason' = 'Se asignó por error'), 1, 'queda un evento de seguridad con el motivo');
select is(
  (select count(*)::int from public.assignments a join public.v_assignments_board v on v.id = a.id
    where a.shift_id = 'f100a000-0000-0000-0000-000000000101' and a.removed_at is null), 1, 'solo una vigente en el turno');

-- Pasar a un turno finalizado completo: dotación (D-02) y asistencia propuesta (D-04) ----------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000203', 'Fichó en el turno equivocado', 'f100a000-0000-0000-0000-000000000103') $$) ->> 'hint',
  'SHIFT_FULL', 'un destino completo da SHIFT_FULL sin aumentar la dotación');
select is((select removed_at from public.assignments where id = 'f100a000-0000-0000-0000-000000000203'), null, 'y no se quitó nada (atómico)');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000203', 'x', 'f100a000-0000-0000-0000-000000000102') $$) ->> 'hint',
  'SAME_SHIFT', 'no se pasa al mismo turno');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000203', 'x', 'f100a000-0000-0000-0000-000000000103', '{"date":"2001-05-01"}'::jsonb) $$) ->> 'hint',
  'INVALID_TARGET', 'turno existente y nuevo a la vez no vale');
insert into r values ('mov_b', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000203', 'Fichó en el turno equivocado', 'f100a000-0000-0000-0000-000000000103', null, true));
set local role postgres;

select is((select v ->> 'target_kind' from r where k = 'mov_b'), 'past', 'destino pasado');
select is((select required_staff from public.shifts where id = 'f100a000-0000-0000-0000-000000000103'), 2::smallint, 'la dotación del destino aumentó en uno');
select is((select status from public.assignments where employee_id = 'f100a000-0000-0000-0000-0000000000b3' and shift_id = 'f100a000-0000-0000-0000-000000000103' and removed_at is null), 'finished'::public.assignment_status, 'la persona queda finalizada en el destino');
select is((select ar.recorded_at from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b3' and a.shift_id = 'f100a000-0000-0000-0000-000000000103' and ar.kind = 'check_in'),
          app.local_ts('2001-04-04', '14:00'), 'inicio cargado = el del turno de destino (fichó otro día)');
select is((select ar.source::text || '/' || ar.reason from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b3' and a.shift_id = 'f100a000-0000-0000-0000-000000000103' and ar.kind = 'check_out'),
          'admin/Corrección: Fichó en el turno equivocado', 'carga de la administración con el motivo');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000102'), 'scheduled'::public.shift_status, 'el original sin nadie queda sin cubrir (scheduled)');
select is((select (v ->> 'original_empty')::boolean from r where k = 'mov_b'), true, 'avisa que el original quedó vacío');
select is((select count(*)::int from public.attendance_records where assignment_id = 'f100a000-0000-0000-0000-000000000203'), 2, 'los fichajes del original siguen en su asignación quitada');

-- Cancelar el original si queda vacío (D-05) -----------------------------------------------------------

select tests_0100a.as_user('test-db0100a-admasis@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000205', 'x', 'f100a000-0000-0000-0000-000000000103', null, true, null, null, true) $$) ->> 'hint',
  'FORBIDDEN', 'sin Cancelar turnos no se cancela el original');
select tests_0100a.as_user('test-db0100a-adm@example.com');
insert into r values ('mov_b2', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000205', 'Turno cargado dos veces', 'f100a000-0000-0000-0000-000000000103', null, true, null, null, true));
set local role postgres;

select is((select v ->> 'original_cancelled' from r where k = 'mov_b2'), 'true', 'el original vacío se cancela');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000104'), 'cancelled'::public.shift_status, 'el turno finalizado quedó cancelado');
select is((select cancel_reason from public.shifts where id = 'f100a000-0000-0000-0000-000000000104'), 'Turno cargado dos veces', 'con el mismo motivo');
select is((select required_staff from public.shifts where id = 'f100a000-0000-0000-0000-000000000103'), 3::smallint, 'la dotación del destino volvió a aumentar');

-- El fichaje cae el mismo día del destino ------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
insert into r values ('mov_c', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000206', 'Estaba en el turno de la tarde', 'f100a000-0000-0000-0000-000000000106', null, false));
set local role postgres;

select is((select ar.recorded_at from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b6' and a.shift_id = 'f100a000-0000-0000-0000-000000000106' and ar.kind = 'check_in'),
          app.local_ts('2001-04-09', '09:03'), 'se conserva el horario fichado cuando cae en el día del destino');
select is((select ar.recorded_at from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b6' and a.shift_id = 'f100a000-0000-0000-0000-000000000106' and ar.kind = 'check_out'),
          app.local_ts('2001-04-09', '13:01'), 'y el fin fichado');

-- Pasar a un turno nuevo de otro cliente y sede (D-02) ------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000207', 'x', null, '{"date":"2001-04-11"}'::jsonb) $$) ->> 'hint',
  'NEW_SHIFT_INCOMPLETE', 'el turno nuevo necesita cliente, sede, fecha y horario');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000207', 'x', null,
    '{"client_id":"f100a000-0000-0000-0000-000000000002","site_id":"f100a000-0000-0000-0000-000000000011","date":"2001-04-11","start":"08:00","end":"12:00"}'::jsonb) $$) ->> 'hint',
  'SITE_NOT_ACTIVE', 'la sede tiene que ser del cliente');
insert into r values ('mov_d', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000207', 'Era otro cliente', null,
  '{"client_id":"f100a000-0000-0000-0000-000000000002","site_id":"f100a000-0000-0000-0000-000000000012","date":"2001-04-11","start":"08:00","end":"12:00"}'::jsonb));
set local role postgres;

select is((select (v ->> 'shift_created')::boolean from r where k = 'mov_d'), true, 'se creó el turno nuevo');
select is((select v #>> '{target_shift,site_id}' from r where k = 'mov_d'), 'f100a000-0000-0000-0000-000000000012', 'en la sede indicada');
select is((select v #>> '{target_shift,status}' from r where k = 'mov_d'), 'completed', 'y quedó finalizado con la asistencia cargada');
select is((select ar.recorded_at from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b7' and a.removed_at is null and ar.kind = 'check_out'),
          app.local_ts('2001-04-11', '12:00'), 'fin propuesto = el del turno nuevo');

-- Licencia: bloquea en destinos futuros y solo avisa en los pasados (D-11) -------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000209', 'x', 'f100a000-0000-0000-0000-000000000109') $$) ->> 'hint',
  'ON_LEAVE', 'la licencia bloquea un destino futuro');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000209', 'x', 'f100a000-0000-0000-0000-00000000010b') $$) ->> 'hint',
  'SHIFT_CANCELLED', 'no se pasa a un turno cancelado');
insert into r values ('mov_leave', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000209', 'Era el turno del sábado', 'f100a000-0000-0000-0000-000000000121'));
set local role postgres;

select is((select v -> 'warnings' ->> 0 from r where k = 'mov_leave'), 'ON_LEAVE', 'la licencia en un destino pasado solo avisa');
select is((select status from public.assignments where employee_id = 'f100a000-0000-0000-0000-0000000000b9' and shift_id = 'f100a000-0000-0000-0000-000000000121' and removed_at is null), 'finished'::public.assignment_status, 'y la persona quedó cargada en el destino pasado');

-- Superposición (D-11) --------------------------------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000213', 'x', 'f100a000-0000-0000-0000-000000000125') $$) ->> 'hint',
  'ASSIGNMENT_OVERLAP', 'sigue valiendo el control de superposición');
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000213', 'x', 'f100a000-0000-0000-0000-00000000010d') $$) ->> 'hint',
  'ALREADY_ASSIGNED', 'ni se pasa a quien ya está en el destino');

-- Turno en curso con destino futuro (b8) -------------------------------------------------------------------

insert into r values ('mov_e', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000208', 'Estaba mal asignado', 'f100a000-0000-0000-0000-000000000109'));
set local role postgres;

select is((select v ->> 'target_kind' from r where k = 'mov_e'), 'future', 'destino futuro');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000108'), 'scheduled'::public.shift_status, 'el turno en curso cuyo único fichaje se quitó vuelve a sin cubrir');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000109'), 'assigned'::public.shift_status, 'el destino completo pasa a assigned');
select is((select count(*)::int from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b8' and a.shift_id = 'f100a000-0000-0000-0000-000000000109'), 0, 'en destino futuro no se carga asistencia');
select is((select count(*)::int from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.employee_id = 'f100a000-0000-0000-0000-0000000000b8' and a.shift_id = 'f100a000-0000-0000-0000-000000000108'), 1, 'el fichaje del turno original queda como historia');
select is(
  jsonb_array_length((select app_summary -> 'shifts' from (
    select public.client_service_summary('f100a000-0000-0000-0000-000000000001', '2001-04-12', '2001-04-12') as app_summary
  ) t)), 0, 'la planilla del cliente no cuenta el turno por el fichaje de una asignación quitada') ;

-- Turno en curso con otra persona esperada (ba presente, bb esperada) ---------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select public.correct_assignment('f100a000-0000-0000-0000-00000000020a', 'No era ella');
set local role postgres;

select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-00000000010a'), 'scheduled'::public.shift_status, 'sin inicios fichados y con la dotación incompleta, el turno vuelve a scheduled');

-- Turno cancelado: pasar a una persona liberada (D-06, D-07) --------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
insert into r values ('mov_g', public.correct_assignment(
  'f100a000-0000-0000-0000-00000000020c', 'Reasigno por un caso excepcional', null,
  '{"client_id":"f100a000-0000-0000-0000-000000000001","site_id":"f100a000-0000-0000-0000-000000000011","date":"2199-10-01","start":"08:00","end":"10:00"}'::jsonb));
set local role postgres;

select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-00000000010b'), 'cancelled'::public.shift_status, 'el turno cancelado sigue cancelado');
select ok((select removed_at is not null from public.assignments where id = 'f100a000-0000-0000-0000-00000000020c'), 'la asignación liberada queda quitada');
select is((select v #>> '{target_shift,status}' from r where k = 'mov_g'), 'assigned', 'el turno nuevo futuro queda asignado');

-- Cancelar con pases (D-06) ---------------------------------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-00000000010c', '  ') $$) ->> 'hint',
  'CANCEL_REASON_REQUIRED', 'el motivo de la cancelación es obligatorio');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-000000000101', 'x') $$) ->> 'hint',
  'SHIFT_COMPLETED', 'un turno finalizado no se cancela con pases');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-00000000010c', 'x', '[{"assignment_id":"f100a000-0000-0000-0000-000000000210","target_shift_id":"f100a000-0000-0000-0000-00000000010d"}]'::jsonb) $$) ->> 'hint',
  'INVALID_MOVES', 'un pase de una persona que no es de ese turno es inválido');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-00000000010c', 'x', '[{"assignment_id":"f100a000-0000-0000-0000-00000000020d","target_shift_id":"f100a000-0000-0000-0000-00000000010d"},{"assignment_id":"f100a000-0000-0000-0000-00000000020d","target_shift_id":"f100a000-0000-0000-0000-00000000010d"}]'::jsonb) $$) ->> 'hint',
  'DUPLICATE_MOVE', 'una persona no figura dos veces');

insert into r values ('cancel_h', public.cancel_shift_with_moves(
  'f100a000-0000-0000-0000-00000000010c', 'Cliente suspendió el servicio',
  jsonb_build_array(
    jsonb_build_object('assignment_id', 'f100a000-0000-0000-0000-00000000020d', 'target_shift_id', 'f100a000-0000-0000-0000-00000000010d'),
    jsonb_build_object('assignment_id', 'f100a000-0000-0000-0000-00000000020e', 'new_shift', jsonb_build_object(
      'client_id', 'f100a000-0000-0000-0000-000000000001', 'site_id', 'f100a000-0000-0000-0000-000000000011',
      'date', '2199-08-05', 'start', '10:00', 'end', '12:00')))));
set local role postgres;

select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-00000000010c'), 'cancelled'::public.shift_status, 'el turno quedó cancelado');
select is((select (v ->> 'moved_count')::int from r where k = 'cancel_h'), 2, 'dos personas pasaron');
select ok((select released_at is not null and removed_at is null from public.assignments where id = 'f100a000-0000-0000-0000-00000000020f'), 'quien no se pasa queda libre y sigue viendo el turno cancelado (D-07)');
select is((select count(*)::int from public.assignments where id in ('f100a000-0000-0000-0000-00000000020d', 'f100a000-0000-0000-0000-00000000020e') and removed_at is not null), 2, 'quienes se pasan quedan quitadas del original');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-00000000010d'), 'assigned'::public.shift_status, 'el destino existente quedó completo');
select is((select count(*)::int from public.security_events where event_type = 'assignment_corrected' and details ->> 'via' = 'cancel_shift_with_moves' and details ->> 'shift_id' = 'f100a000-0000-0000-0000-00000000010c'), 2, 'un evento de seguridad por persona pasada');
select is((select count(*)::int from public.shifts where shift_date = '2199-08-05' and client_id = 'f100a000-0000-0000-0000-000000000001' and status = 'assigned'), 1, 'se creó el turno nuevo');

-- Todo o nada (D-06) ----------------------------------------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-00000000010e', 'Cancelo todo', jsonb_build_array(
    jsonb_build_object('assignment_id', 'f100a000-0000-0000-0000-000000000212', 'new_shift', jsonb_build_object(
      'client_id', 'f100a000-0000-0000-0000-000000000001', 'site_id', 'f100a000-0000-0000-0000-000000000011',
      'date', '2199-09-03', 'start', '10:00', 'end', '12:00')),
    jsonb_build_object('assignment_id', 'f100a000-0000-0000-0000-000000000211', 'target_shift_id', 'f100a000-0000-0000-0000-00000000010f'))) $$) ->> 'hint',
  'SHIFT_FULL', 'si un pase falla, falla todo');
select ok(
  (tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-00000000010e', 'Cancelo todo', jsonb_build_array(
    jsonb_build_object('assignment_id', 'f100a000-0000-0000-0000-000000000211', 'target_shift_id', 'f100a000-0000-0000-0000-00000000010f'))) $$) ->> 'message') like 'Quebec: %',
  'el mensaje empieza con el apellido de quien falló');
set local role postgres;

select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-00000000010e'), 'assigned'::public.shift_status, 'no se canceló el turno');
select is((select count(*)::int from public.assignments where shift_id = 'f100a000-0000-0000-0000-00000000010e' and removed_at is null), 2, 'ni se quitó a nadie');
select is((select count(*)::int from public.shifts where shift_date = '2199-09-03' and client_id = 'f100a000-0000-0000-0000-000000000001'), 0, 'ni quedó el turno nuevo del pase que sí andaba');

-- Permisos de la cancelación: no se exige más que cancelar y mover --------------------------------------------------

select tests_0100a.as_user('test-db0100a-admsin@example.com');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-000000000112', 'x') $$) ->> 'hint',
  'FORBIDDEN', 'sin Cancelar turnos no se cancela');
select tests_0100a.as_user('test-db0100a-admcancel@example.com');
select is(
  tests_0100a.err($$ select public.cancel_shift_with_moves('f100a000-0000-0000-0000-000000000110', 'x',
    '[{"assignment_id":"f100a000-0000-0000-0000-000000000214","target_shift_id":"f100a000-0000-0000-0000-000000000121"}]'::jsonb) $$) ->> 'hint',
  'FORBIDDEN', 'pasar a un destino pasado exige además Gestionar asistencia');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000110'), 'assigned'::public.shift_status, 'y no se canceló nada');
insert into r values ('cancel_j', public.cancel_shift_with_moves(
  'f100a000-0000-0000-0000-000000000110', 'Lluvia',
  '[{"assignment_id":"f100a000-0000-0000-0000-000000000214","target_shift_id":"f100a000-0000-0000-0000-000000000111"}]'::jsonb));
set local role postgres;

select is((select (v ->> 'moved_count')::int from r where k = 'cancel_j'), 1, 'cancelar y pasar a un turno futuro solo pide Cancelar turnos');
select is((select status from public.shifts where id = 'f100a000-0000-0000-0000-000000000110'), 'cancelled'::public.shift_status, 'turno cancelado');

-- cancel_shift de siempre sigue andando ------------------------------------------------------------------------------

select tests_0100a.as_user('test-db0100a-adm@example.com');
select is((public.cancel_shift('f100a000-0000-0000-0000-000000000112', 'Sin servicio')).status, 'cancelled'::public.shift_status, 'cancel_shift conserva su firma y su comportamiento');
set local role postgres;

-- Anon -------------------------------------------------------------------------------------------------------------------

set local role anon;
select is(
  tests_0100a.err($$ select public.correct_assignment('f100a000-0000-0000-0000-000000000201', 'x') $$) ->> 'state',
  '42501', 'anon no ejecuta correct_assignment');
set local role postgres;

-- Historia que se queda en el turno original (D-10) ------------------------------------------------------

insert into public.supervisions (id, shift_id, supervisor_id, status) values
  ('f100a000-0000-0000-0000-000000000301', 'f100a000-0000-0000-0000-000000000101', 'f100a000-0000-0000-0000-000000000091', 'completed');
insert into public.shift_tasks (id, shift_id, position, title, is_required, status) values
  ('f100a000-0000-0000-0000-000000000302', 'f100a000-0000-0000-0000-000000000101', 1, 'Tarea de prueba', true, 'done');

select tests_0100a.as_user('test-db0100a-adm@example.com');
insert into r values ('prev_hist', public.correct_assignment_preview('f100a000-0000-0000-0000-000000000202'));
set local role postgres;

select is((select (v ->> 'has_history_kept')::boolean from r where k = 'prev_hist'), true, 'avisa que hay historia que se queda en el turno original');
select is((select (v #>> '{history_kept,supervisions}')::int from r where k = 'prev_hist'), 1, 'cuenta la supervisión');
select is((select (v #>> '{history_kept,tasks_done}')::int from r where k = 'prev_hist'), 1, 'y la tarea trabajada');

-- Destino en curso (hoy, de 0:00 a 23:59) con el inicio indicado (D-04) -------------------------------------

insert into public.shifts (id, client_id, site_id, shift_date, start_time, end_time, required_staff, status, generated) values
  ('f100a000-0000-0000-0000-000000000131', 'f100a000-0000-0000-0000-000000000001', 'f100a000-0000-0000-0000-000000000011', app.today(), '00:00', '23:59', 1, 'scheduled', false);

select tests_0100a.as_user('test-db0100a-adm@example.com');
insert into r values ('mov_now', public.correct_assignment(
  'f100a000-0000-0000-0000-000000000202', 'Vino a este turno', 'f100a000-0000-0000-0000-000000000131', null, false,
  app.local_ts(app.today(), '00:00'), null));
set local role postgres;

select ok((select v ->> 'target_kind' from r where k = 'mov_now') in ('in_progress', 'past'), 'el destino de hoy está en curso (o ya terminó si corre a las 23:59)');
select is((select count(*)::int from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.shift_id = 'f100a000-0000-0000-0000-000000000131' and ar.kind = 'check_in'), 1, 'se cargó el inicio indicado');
select is((select count(*)::int from public.attendance_records ar join public.assignments a on a.id = ar.assignment_id
           where a.shift_id = 'f100a000-0000-0000-0000-000000000131' and ar.kind = 'check_out'),
          case when (select v ->> 'target_kind' from r where k = 'mov_now') = 'past' then 1 else 0 end,
          'en curso el fin lo ficha la persona; en un destino pasado se carga');
select is((select status from public.assignments where shift_id = 'f100a000-0000-0000-0000-000000000131' and removed_at is null),
          case when (select v ->> 'target_kind' from r where k = 'mov_now') = 'past' then 'finished' else 'present' end::public.assignment_status,
          'la asignación queda presente (o finalizada)');
select is(app.correction_target_kind('completed', '2199-01-01', '10:00', '12:00'), 'past', 'un turno finalizado es siempre pasado');
select is(app.correction_target_kind('scheduled', '2199-01-01', '10:00', '12:00'), 'future', 'un turno de 2199 es futuro');
select is(app.correction_target_kind('scheduled', '2001-01-01', '10:00', '12:00'), 'past', 'un turno de 2001 es pasado');

select * from finish();

rollback;
