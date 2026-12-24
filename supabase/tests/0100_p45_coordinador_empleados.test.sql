-- pgTAP de la migración 0100_p45_corregir_turnos_agenda_y_coordinador.sql, parte 3 (P45.1):
--   OT-05  get_coordinator_employees y get_coordinator_employee_calendar (D-21 a D-24), y la prueba
--          negativa de que el coordinador sigue sin leer employees, employee_leaves, shifts ni
--          assignments ajenos (no se abrió ninguna política RLS).
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f100c000-...'. Fechas fijas de 2199: nada depende del día ni de la hora.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0100c;
grant usage on schema tests_0100c to authenticated, anon;

create or replace function tests_0100c.as_user(p_email text)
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
    raise exception 'tests_0100c.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0100c.as_user(text) to authenticated, anon;

create or replace function tests_0100c.err(p_sql text)
returns jsonb
language plpgsql
as $$
declare
  v_hint text;
  v_msg text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint, v_msg = message_text;
  return jsonb_build_object('hint', v_hint, 'message', v_msg, 'state', sqlstate);
end;
$$;

grant execute on function tests_0100c.err(text) to authenticated, anon;

create temporary table r (k text primary key, v jsonb) on commit drop;
grant all on r to authenticated;

select plan(55);

-- Fixtures -------------------------------------------------------------------------------------

insert into public.clients (id, legal_name, trade_name, status, calendar_color) values
  ('f100c000-0000-0000-0000-000000000001', 'Cliente 0100c SA', 'CLI 0100c', 'active', 7);
insert into public.sites (id, client_id, name, address, latitude, longitude, status) values
  ('f100c000-0000-0000-0000-000000000011', 'f100c000-0000-0000-0000-000000000001', 'Sede 0100c', 'Dirección c', -34.6, -58.4, 'active');

insert into auth.users (id, email, raw_user_meta_data) values
  ('f100c000-0000-0000-0000-000000000081', 'test-db0100c-owner@example.com', jsonb_build_object('first_name', 'Dueño', 'last_name', 'Cien')),
  ('f100c000-0000-0000-0000-000000000082', 'test-db0100c-admin@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'Cien')),
  ('f100c000-0000-0000-0000-000000000091', 'test-db0100c-sup@example.com', jsonb_build_object('first_name', 'Coordinadora', 'last_name', 'Cien')),
  ('f100c000-0000-0000-0000-000000000092', 'test-db0100c-sup2@example.com', jsonb_build_object('first_name', 'Otro', 'last_name', 'Coordinador')),
  ('f100c000-0000-0000-0000-0000000000a1', 'test-db0100c-e1@example.com', jsonb_build_object('first_name', 'Ana', 'last_name', 'Activa')),
  ('f100c000-0000-0000-0000-0000000000a2', 'test-db0100c-e2@example.com', jsonb_build_object('first_name', 'Beto', 'last_name', 'Baja')),
  ('f100c000-0000-0000-0000-0000000000a3', 'test-db0100c-e3@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'ComoEmpleado')),
  ('f100c000-0000-0000-0000-0000000000a4', 'test-db0100c-e4@example.com', jsonb_build_object('first_name', 'Cora', 'last_name', 'Cancelada'));

update public.profiles set avatar_path = 'f100c000-0000-0000-0000-0000000000a1/foto.jpg' where id = 'f100c000-0000-0000-0000-0000000000a1';

insert into public.user_roles (profile_id, role) values
  ('f100c000-0000-0000-0000-000000000081', 'owner'),
  ('f100c000-0000-0000-0000-000000000082', 'admin'),
  ('f100c000-0000-0000-0000-000000000091', 'supervisor'),
  ('f100c000-0000-0000-0000-000000000092', 'supervisor'),
  ('f100c000-0000-0000-0000-0000000000a1', 'employee'),
  ('f100c000-0000-0000-0000-0000000000a2', 'employee'),
  ('f100c000-0000-0000-0000-0000000000a3', 'employee'),
  ('f100c000-0000-0000-0000-0000000000a3', 'admin'),
  ('f100c000-0000-0000-0000-0000000000a4', 'employee');

-- Ana (activa, con foto y datos privados), Beto (dado de baja), una persona con rol de empleado y de
-- administrador, el coordinador 2 y Cora (turno cancelado). Los legajos son altos para no chocar.
insert into public.employees (profile_id, employee_number, dni, status, address, notes) values
  ('f100c000-0000-0000-0000-0000000000a1', 910002, '98310001', 'active', 'Calle Privada 123', 'Nota privada de la administración'),
  ('f100c000-0000-0000-0000-0000000000a2', 910003, '98310002', 'terminated', null, null),
  ('f100c000-0000-0000-0000-0000000000a3', 910004, '98310003', 'active', null, null),
  ('f100c000-0000-0000-0000-0000000000a4', 910005, '98310004', 'active', null, null),
  ('f100c000-0000-0000-0000-000000000091', 910000, '98310091', 'active', null, null),
  ('f100c000-0000-0000-0000-000000000092', 910001, '98310092', 'active', null, null);
update public.profiles set phone = '1155550000' where id = 'f100c000-0000-0000-0000-0000000000a1';

insert into public.shifts (id, client_id, site_id, shift_date, start_time, end_time, open_ended, required_staff, status, generated) values
  ('f100c000-0000-0000-0000-000000000101', 'f100c000-0000-0000-0000-000000000001', 'f100c000-0000-0000-0000-000000000011', '2199-05-03', '09:00', '13:00', false, 1, 'assigned', false),
  ('f100c000-0000-0000-0000-000000000102', 'f100c000-0000-0000-0000-000000000001', 'f100c000-0000-0000-0000-000000000011', '2199-05-10', '14:00', '23:59', true, 1, 'assigned', false),
  ('f100c000-0000-0000-0000-000000000103', 'f100c000-0000-0000-0000-000000000001', 'f100c000-0000-0000-0000-000000000011', '2199-05-17', '09:00', '13:00', false, 1, 'scheduled', false),
  ('f100c000-0000-0000-0000-000000000104', 'f100c000-0000-0000-0000-000000000001', 'f100c000-0000-0000-0000-000000000011', '2199-05-24', '09:00', '13:00', false, 1, 'scheduled', false),
  ('f100c000-0000-0000-0000-000000000105', 'f100c000-0000-0000-0000-000000000001', 'f100c000-0000-0000-0000-000000000011', '2199-06-07', '09:00', '13:00', false, 1, 'assigned', false);
update public.shifts
set status = 'cancelled', cancelled_at = now(), cancelled_by = 'f100c000-0000-0000-0000-000000000082', cancel_reason = 'Cancelado de prueba'
where id = 'f100c000-0000-0000-0000-000000000104';

insert into public.assignments (id, shift_id, employee_id, status, start_time, end_time) values
  ('f100c000-0000-0000-0000-000000000201', 'f100c000-0000-0000-0000-000000000101', 'f100c000-0000-0000-0000-0000000000a1', 'expected', null, null),
  ('f100c000-0000-0000-0000-000000000202', 'f100c000-0000-0000-0000-000000000102', 'f100c000-0000-0000-0000-0000000000a1', 'expected', null, null),
  ('f100c000-0000-0000-0000-000000000203', 'f100c000-0000-0000-0000-000000000103', 'f100c000-0000-0000-0000-0000000000a1', 'expected', '10:00', '12:00'),
  ('f100c000-0000-0000-0000-000000000204', 'f100c000-0000-0000-0000-000000000104', 'f100c000-0000-0000-0000-0000000000a4', 'expected', null, null),
  ('f100c000-0000-0000-0000-000000000205', 'f100c000-0000-0000-0000-000000000105', 'f100c000-0000-0000-0000-0000000000a1', 'expected', null, null);
-- La asignación del 7/6 de Ana se quita: no tiene que aparecer en el calendario.
update public.assignments set removed_at = now(), removed_by = 'f100c000-0000-0000-0000-000000000082', removed_reason = 'Error de carga'
where id = 'f100c000-0000-0000-0000-000000000205';

insert into public.employee_leaves (id, employee_id, starts_on, ends_on, reason) values
  ('f100c000-0000-0000-0000-000000000301', 'f100c000-0000-0000-0000-0000000000a1', '2199-05-20', '2199-05-22', 'Vacaciones'),
  ('f100c000-0000-0000-0000-000000000302', 'f100c000-0000-0000-0000-0000000000a1', '2199-05-28', null, 'Licencia por examen'),
  ('f100c000-0000-0000-0000-000000000303', 'f100c000-0000-0000-0000-0000000000a1', '2199-03-01', '2199-03-05', 'Fuera de período'),
  ('f100c000-0000-0000-0000-000000000304', 'f100c000-0000-0000-0000-0000000000a1', '2199-05-26', '2199-05-26', 'Dada de baja');
update public.employee_leaves set deleted_at = now() where id = 'f100c000-0000-0000-0000-000000000304';

insert into storage.objects (bucket_id, name, owner_id) values
  ('avatars', 'f100c000-0000-0000-0000-0000000000a1/ana.jpg', null),
  ('avatars', 'f100c000-0000-0000-0000-0000000000a2/beto.jpg', null),
  ('avatars', 'f100c000-0000-0000-0000-0000000000a3/admin-empleada.jpg', null),
  ('avatars', 'f100c000-0000-0000-0000-000000000081/owner.jpg', null),
  ('avatars', 'f100c000-0000-0000-0000-000000000082/admin.jpg', null),
  ('avatars', 'f100c000-0000-0000-0000-000000000091/propia.jpg', null),
  ('avatars', 'f100c000-0000-0000-0000-000000000092/otro-coord.jpg', null),
  ('avatars', 'carpeta-no-uuid-0100c/x.jpg', null),
  ('avatars', 'suelto-0100c.jpg', null);

-- Estructura -----------------------------------------------------------------------------------

select has_function('public', 'get_coordinator_employees', 'get_coordinator_employees');
select has_function('public', 'get_coordinator_employee_calendar', array['uuid', 'date', 'date'], 'get_coordinator_employee_calendar');
select ok(not has_function_privilege('anon', 'public.get_coordinator_employees()', 'execute'), 'anon no ejecuta el listado');
select ok(has_function_privilege('authenticated', 'public.get_coordinator_employees()', 'execute'), 'authenticated sí (la función controla el rol)');

-- Permisos: solo el rol coordinador --------------------------------------------------------------

select tests_0100c.as_user('test-db0100c-e1@example.com');
select is(tests_0100c.err($$ select * from public.get_coordinator_employees() $$) ->> 'hint', 'FORBIDDEN', 'un empleado no usa el listado');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a1', '2199-05-01', '2199-05-31') $$) ->> 'hint', 'FORBIDDEN', 'ni el calendario');
select tests_0100c.as_user('test-db0100c-admin@example.com');
select is(tests_0100c.err($$ select * from public.get_coordinator_employees() $$) ->> 'hint', 'FORBIDDEN', 'un administrador tampoco (tiene sus propias pantallas)');
select tests_0100c.as_user('test-db0100c-owner@example.com');
select is(tests_0100c.err($$ select * from public.get_coordinator_employees() $$) ->> 'hint', 'FORBIDDEN', 'ni la dirección');

-- Listado (D-21) -------------------------------------------------------------------------------------

select tests_0100c.as_user('test-db0100c-sup@example.com');
insert into r select 'list', coalesce(jsonb_agg(to_jsonb(l) order by l.employee_number), '[]'::jsonb) from public.get_coordinator_employees() l;
set local role postgres;

select ok((select v @> '[{"profile_id":"f100c000-0000-0000-0000-0000000000a1","first_name":"Ana","last_name":"Activa","employee_number":910002}]' from r where k = 'list'), 'el listado trae nombre, apellido y legajo de una empleada activa');
select is((select (e ->> 'avatar_path') from r, jsonb_array_elements(r.v) e where r.k = 'list' and e ->> 'profile_id' = 'f100c000-0000-0000-0000-0000000000a1'), 'f100c000-0000-0000-0000-0000000000a1/foto.jpg', 'y trae la foto de quien la tiene');
select ok(not (select v @> '[{"profile_id":"f100c000-0000-0000-0000-0000000000a2"}]' from r where k = 'list'), 'no trae a quien está dado de baja');
select ok(not (select v @> '[{"profile_id":"f100c000-0000-0000-0000-0000000000a3"}]' from r where k = 'list'), 'no trae a quien tiene rol de administrador');
select ok(not (select v @> '[{"profile_id":"f100c000-0000-0000-0000-000000000082"}]' from r where k = 'list'), 'ni a la administración');
select ok((select v @> '[{"profile_id":"f100c000-0000-0000-0000-000000000092","is_coordinator":true}]' from r where k = 'list'), 'incluye a otros coordinadores, marcados como tales');
select is((select (v -> 0 ->> 'employee_number')::int from r where k = 'list'), (select min(employee_number) from public.employees e where app.coordinator_visible_employee(e.profile_id)), 'ordenado por legajo');
select ok(not (select (e - 'profile_id' - 'first_name' - 'last_name' - 'employee_number' - 'avatar_path' - 'is_coordinator') <> '{}'::jsonb
               from r, jsonb_array_elements(r.v) e where r.k = 'list' limit 1), 'no trae ningún otro campo (sin DNI, teléfono ni domicilio)');

-- Calendario (D-22, D-24) ---------------------------------------------------------------------------------

select tests_0100c.as_user('test-db0100c-sup@example.com');
insert into r values ('cal', public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a1', '2199-05-01', '2199-05-31'));
set local role postgres;

select is((select v #>> '{employee,last_name}' from r where k = 'cal'), 'Activa', 'trae a la persona');
select is((select jsonb_array_length(v -> 'assignments') from r where k = 'cal'), 3, 'tres asignaciones en mayo');
select is((select v #>> '{assignments,0,shift_date}' from r where k = 'cal'), '2199-05-03', 'ordenadas por fecha');
select is((select v #>> '{assignments,0,client_calendar_color}' from r where k = 'cal'), '7', 'con el color del cliente');
select is((select v #>> '{assignments,0,site_name}' from r where k = 'cal'), 'Sede 0100c', 'y la sede');
select is((select v #>> '{assignments,1,effective_open_ended}' from r where k = 'cal'), 'true', 'el turno «a terminar» viene marcado');
select is((select v #>> '{assignments,2,effective_start_time}' from r where k = 'cal'), '10:00:00', 'la franja propia reemplaza a la del turno');
select is((select v #>> '{assignments,2,effective_end_time}' from r where k = 'cal'), '12:00:00', 'también el fin');
select ok(not (select v::text like '%98310001%' or v::text like '%1155550000%' or v::text like '%Calle Privada%' or v::text like '%Nota privada%' from r where k = 'cal'), 'no hay DNI, teléfono, domicilio ni notas privadas');
select is((select jsonb_array_length(v -> 'leaves') from r where k = 'cal'), 2, 'dos licencias vigentes que tocan el mes (sin la dada de baja ni la de otro período)');
select is((select v #>> '{leaves,0,reason}' from r where k = 'cal'), 'Vacaciones', 'el motivo de la licencia, tal cual (D-24)');
select is((select v #>> '{leaves,1,reason}' from r where k = 'cal'), 'Licencia por examen', 'incluida la abierta');
select is((select v #> '{leaves,1,ends_on}' from r where k = 'cal'), 'null'::jsonb, 'la licencia abierta no tiene fin');

select tests_0100c.as_user('test-db0100c-sup@example.com');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a1', '2199-06-01', '2199-06-30') $$) is null, true, 'junio es un período válido');
select is((public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a1', '2199-06-01', '2199-06-30') -> 'assignments'), '[]'::jsonb, 'la asignación quitada no aparece');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a4', '2199-05-01', '2199-05-31') $$) is null, true, 'Cora está en el listado');
select is((public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a4', '2199-05-01', '2199-05-31') -> 'assignments'), '[]'::jsonb, 'su turno cancelado no aparece');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a2', '2199-05-01', '2199-05-31') $$) ->> 'hint', 'EMPLOYEE_NOT_FOUND', 'una persona fuera del listado (de baja) no se consulta');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a3', '2199-05-01', '2199-05-31') $$) ->> 'hint', 'EMPLOYEE_NOT_FOUND', 'tampoco quien tiene rol de administrador');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a1', '2199-05-31', '2199-05-01') $$) ->> 'hint', 'INVALID_DATE_RANGE', 'período invertido');
select is(tests_0100c.err($$ select public.get_coordinator_employee_calendar('f100c000-0000-0000-0000-0000000000a1', '2199-01-01', '2199-12-31') $$) ->> 'hint', 'DATE_RANGE_TOO_LONG', 'tope de 62 días');

-- El coordinador sigue sin leer las tablas (no se abrió ninguna política) ----------------------------------------

select tests_0100c.as_user('test-db0100c-sup@example.com');
select is((select count(*)::int from public.employees where profile_id = 'f100c000-0000-0000-0000-0000000000a1'), 0, 'no lee employees');
select is((select count(*)::int from public.employee_leaves where employee_id = 'f100c000-0000-0000-0000-0000000000a1'), 0, 'no lee employee_leaves');
select is((select count(*)::int from public.shifts where id = 'f100c000-0000-0000-0000-000000000101'), 0, 'no lee turnos que no supervisa');
select is((select count(*)::int from public.assignments where employee_id = 'f100c000-0000-0000-0000-0000000000a1'), 0, 'no lee asignaciones ajenas');
set local role postgres;

-- Fotos de Storage (política avatars_select_coordinator) ---------------------------------------------------------

select ok(not has_function_privilege('authenticated', 'app.coordinator_visible_employee(uuid)', 'execute'), 'coordinator_visible_employee sigue sin grant');

select tests_0100c.as_user('test-db0100c-sup@example.com');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-0000000000a1/ana.jpg'), 1, 'el coordinador ve la foto de una empleada activa del listado');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-000000000092/otro-coord.jpg'), 1, 'y la de otro coordinador del listado');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-000000000091/propia.jpg'), 1, 'y la propia (política existente)');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-000000000081/owner.jpg'), 0, 'no ve la foto de la dirección');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-000000000082/admin.jpg'), 0, 'ni la de la administración');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-0000000000a3/admin-empleada.jpg'), 0, 'ni la de quien tiene rol de administrador y de empleado');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-0000000000a2/beto.jpg'), 0, 'ni la de una baja');
select is(tests_0100c.err($$ select count(*) from storage.objects where bucket_id = 'avatars' $$) is null, true, 'una carpeta que no es uuid no hace fallar la consulta');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name in ('carpeta-no-uuid-0100c/x.jpg', 'suelto-0100c.jpg')), 0, 'y no se ve');
select isnt(tests_0100c.err($$ insert into storage.objects (bucket_id, name) values ('avatars', 'f100c000-0000-0000-0000-0000000000a1/nueva.jpg') $$), null, 'no puede subir una foto a la carpeta de otra persona');
select tests_0100c.err($$ delete from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-0000000000a1/ana.jpg' $$);
set local role postgres;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-0000000000a1/ana.jpg'), 1, 'ni borrar la foto de otra persona');

select tests_0100c.as_user('test-db0100c-e1@example.com');
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name = 'f100c000-0000-0000-0000-0000000000a3/admin-empleada.jpg' or name = 'f100c000-0000-0000-0000-000000000092/otro-coord.jpg'), 0, 'un empleado no ve fotos ajenas');
set local role anon;
select is((select count(*)::int from storage.objects where bucket_id = 'avatars' and name like 'f100c000-%'), 0, 'anon no ve ninguna');
set local role postgres;

select * from finish();

rollback;
