-- pgTAP de la migración 0098_p43_borrado_para_administrativos.sql (P43.1, OR-02, D-04, D-05b, D-07).
--   - Un administrador (sin capacidad especial) ve la vista previa y borra turno, turnos de un
--     servicio, servicio, sede, cliente y empleado sin historia.
--   - Un administrador no toca a una persona con rol owner (FORBIDDEN); nadie se borra a sí mismo.
--   - Coordinador y empleado reciben FORBIDDEN.
--   - El evento record_deleted del turno trae client_name y people.
--
-- Convención: transacción que termina en `rollback`. Prefijo de fixtures propio: 'f9800000-...'.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0098;
grant usage on schema tests_0098 to authenticated, anon;

create or replace function tests_0098.as_user(p_email text)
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
    raise exception 'tests_0098.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0098.as_user(text) to authenticated, anon;

create or replace function tests_0098.err_hint(p_sql text)
returns text
language plpgsql
as $$
declare
  v_hint text;
begin
  execute p_sql;
  return null;
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  return coalesce(nullif(v_hint, ''), sqlstate);
end;
$$;

grant execute on function tests_0098.err_hint(text) to authenticated, anon;

select plan(29);

-- Fixtures ---------------------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('f9800000-0000-0000-0000-000000000081', 'test-db0098-owner@example.com', jsonb_build_object('first_name', 'Dueño', 'last_name', 'Cero98')),
  ('f9800000-0000-0000-0000-000000000082', 'test-db0098-admin@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'Cero98')),
  ('f9800000-0000-0000-0000-000000000091', 'test-db0098-sup@example.com', jsonb_build_object('first_name', 'Sup', 'last_name', 'Cero98')),
  ('f9800000-0000-0000-0000-0000000000a1', 'test-db0098-e1@example.com', jsonb_build_object('first_name', 'Elena', 'last_name', 'Libre98')),
  ('f9800000-0000-0000-0000-0000000000a2', 'test-db0098-e2@example.com', jsonb_build_object('first_name', 'Bruno', 'last_name', 'Asignado98')),
  ('f9800000-0000-0000-0000-0000000000a4', 'test-db0098-e4@example.com', jsonb_build_object('first_name', 'Ernesto', 'last_name', 'Dueño98'));

insert into public.user_roles (profile_id, role) values
  ('f9800000-0000-0000-0000-000000000081', 'owner'),
  ('f9800000-0000-0000-0000-000000000082', 'admin'),
  ('f9800000-0000-0000-0000-000000000091', 'supervisor'),
  ('f9800000-0000-0000-0000-0000000000a1', 'employee'),
  ('f9800000-0000-0000-0000-0000000000a2', 'employee'),
  ('f9800000-0000-0000-0000-0000000000a4', 'owner'),
  ('f9800000-0000-0000-0000-0000000000a4', 'employee');

insert into public.employees (profile_id, dni, status) values
  ('f9800000-0000-0000-0000-000000000081', '99800081', 'active'),
  ('f9800000-0000-0000-0000-000000000082', '99800082', 'active'),
  ('f9800000-0000-0000-0000-000000000091', '99800091', 'active'),
  ('f9800000-0000-0000-0000-0000000000a1', '99800101', 'active'),
  ('f9800000-0000-0000-0000-0000000000a2', '99800102', 'active'),
  ('f9800000-0000-0000-0000-0000000000a4', '99800104', 'active');

insert into public.clients (id, legal_name, trade_name, status, calendar_color) values
  ('f9800000-0000-0000-0000-000000000601', 'Razón Social Uno 0098 SA', 'Uno 0098', 'active', 0),
  ('f9800000-0000-0000-0000-000000000602', 'Razón Social Dos 0098 SA', 'Dos 0098', 'active', 0);

insert into public.sites (id, client_id, name, address, latitude, longitude, status) values
  ('f9800000-0000-0000-0000-000000000611', 'f9800000-0000-0000-0000-000000000601', 'Sede Uno 0098', 'Dirección 1', -34.6, -58.4, 'active'),
  ('f9800000-0000-0000-0000-000000000612', 'f9800000-0000-0000-0000-000000000601', 'Sede Vacía 0098', 'Dirección 2', -34.6, -58.4, 'active');

insert into public.services (id, client_id, site_id, name, weekdays, start_time, end_time, required_staff, valid_from, status) values
  ('f9800000-0000-0000-0000-000000000621', 'f9800000-0000-0000-0000-000000000601', 'f9800000-0000-0000-0000-000000000611', 'Servicio Uno 0098', array[1,2,3,4,5]::smallint[], '08:00', '12:00', 2, app.today(), 'active'),
  ('f9800000-0000-0000-0000-000000000622', 'f9800000-0000-0000-0000-000000000601', 'f9800000-0000-0000-0000-000000000611', 'Servicio Sin Turnos 0098', array[1]::smallint[], '08:00', '12:00', 2, app.today(), 'active');

insert into public.shifts (id, service_id, client_id, site_id, shift_date, start_time, end_time, required_staff, status) values
  ('f9800000-0000-0000-0000-000000000701', 'f9800000-0000-0000-0000-000000000621', 'f9800000-0000-0000-0000-000000000601', 'f9800000-0000-0000-0000-000000000611', app.today() + 3, '08:00', '12:00', 2, 'scheduled'),
  ('f9800000-0000-0000-0000-000000000702', 'f9800000-0000-0000-0000-000000000621', 'f9800000-0000-0000-0000-000000000601', 'f9800000-0000-0000-0000-000000000611', app.today() + 4, '08:00', '12:00', 2, 'scheduled');

insert into public.assignments (id, shift_id, employee_id) values
  ('f9800000-0000-0000-0000-000000000801', 'f9800000-0000-0000-0000-000000000701', 'f9800000-0000-0000-0000-0000000000a2'),
  ('f9800000-0000-0000-0000-000000000802', 'f9800000-0000-0000-0000-000000000701', 'f9800000-0000-0000-0000-0000000000a1');

-- Coordinador y empleado: FORBIDDEN --------------------------------------------------------------

select tests_0098.as_user('test-db0098-sup@example.com');
select is(tests_0098.err_hint($$select public.owner_delete_preview_shift('f9800000-0000-0000-0000-000000000701')$$), 'FORBIDDEN', 'un coordinador no ve la vista previa del turno');
select is(tests_0098.err_hint($$select public.owner_delete_shift('f9800000-0000-0000-0000-000000000701')$$), 'FORBIDDEN', 'un coordinador no borra turnos');
select is(tests_0098.err_hint($$select public.owner_delete_site('f9800000-0000-0000-0000-000000000612', 'Sede Vacía 0098')$$), 'FORBIDDEN', 'un coordinador no borra sedes');
select tests_0098.as_user('test-db0098-e1@example.com');
select is(tests_0098.err_hint($$select public.owner_delete_preview_employee('f9800000-0000-0000-0000-0000000000a2')$$), 'FORBIDDEN', 'un empleado no ve la vista previa de un empleado');
select is(tests_0098.err_hint($$select public.owner_delete_client('f9800000-0000-0000-0000-000000000602', 'Dos 0098')$$), 'FORBIDDEN', 'un empleado no borra clientes');

-- Administrador: resguardos de D-05b -------------------------------------------------------------

select tests_0098.as_user('test-db0098-admin@example.com');
select is(tests_0098.err_hint($$select public.owner_delete_preview_employee('f9800000-0000-0000-0000-0000000000a4')$$), 'FORBIDDEN', 'un administrador no ve la vista previa del borrado de una persona con rol owner');
select is(tests_0098.err_hint($$select public.owner_delete_employee('f9800000-0000-0000-0000-0000000000a4', 'Ernesto Dueño98')$$), 'FORBIDDEN', 'un administrador no borra a una persona con rol owner');
select is(
  (select public.owner_delete_preview_employee('f9800000-0000-0000-0000-000000000082') -> 'blockers' -> 0 ->> 'code'),
  'IS_SELF', 'nadie se borra a sí mismo: la vista previa lo bloquea'
);
select is(tests_0098.err_hint($$select public.owner_delete_employee('f9800000-0000-0000-0000-000000000082', 'Admin Cero98')$$), 'DELETE_BLOCKED', 'el borrado de uno mismo se rechaza');
select ok(exists (select 1 from public.profiles where id = 'f9800000-0000-0000-0000-000000000082'), 'el administrador sigue existiendo');

-- Administrador: vistas previas y borrados -------------------------------------------------------

select is((select public.owner_delete_preview_shift('f9800000-0000-0000-0000-000000000701') ->> 'can_delete'), 'true', 'un administrador ve la vista previa del turno');
select is((select public.owner_delete_preview_service('f9800000-0000-0000-0000-000000000621') -> 'blockers' -> 0 ->> 'code'), 'HAS_SHIFTS', 'un administrador ve la vista previa del servicio');
select is((select public.owner_delete_preview_service_shifts('f9800000-0000-0000-0000-000000000621', app.today()) ->> 'deletable_count'), '2', 'un administrador ve la vista previa de los turnos de un servicio');
select is((select public.owner_delete_preview_site('f9800000-0000-0000-0000-000000000612') ->> 'can_delete'), 'true', 'un administrador ve la vista previa de la sede');
select is((select public.owner_delete_preview_client('f9800000-0000-0000-0000-000000000602') ->> 'can_delete'), 'true', 'un administrador ve la vista previa del cliente');
select is((select public.owner_delete_preview_employee('f9800000-0000-0000-0000-0000000000a1') ->> 'can_delete'), 'true', 'un administrador ve la vista previa del empleado');

select is((select public.owner_delete_shift('f9800000-0000-0000-0000-000000000701') -> 'deleted' ->> 'assignments'), '2', 'un administrador borra el turno con sus asignaciones');
set local role postgres;
select is(
  (select details ->> 'client_name' from public.security_events
    where event_type = 'record_deleted' and details ->> 'record_id' = 'f9800000-0000-0000-0000-000000000701'),
  'Uno 0098', 'el evento del turno trae client_name (nombre comercial)'
);
select is(
  (select details -> 'people' from public.security_events
    where event_type = 'record_deleted' and details ->> 'record_id' = 'f9800000-0000-0000-0000-000000000701'),
  '["Bruno Asignado98", "Elena Libre98"]'::jsonb, 'el evento del turno trae las personas asignadas, ordenadas por apellido y nombre'
);
select is(
  (select actor_id::text from public.security_events
    where event_type = 'record_deleted' and details ->> 'record_id' = 'f9800000-0000-0000-0000-000000000701'),
  'f9800000-0000-0000-0000-000000000082', 'el evento queda a nombre del administrador'
);
select tests_0098.as_user('test-db0098-admin@example.com');
select is((select public.owner_delete_service_shifts('f9800000-0000-0000-0000-000000000621', app.today(), 'Servicio Uno 0098') -> 'deleted' ->> 'shifts'), '1', 'un administrador borra los turnos de un servicio');
select lives_ok($$select public.owner_delete_service('f9800000-0000-0000-0000-000000000621', 'Servicio Uno 0098')$$, 'un administrador borra un servicio');
select lives_ok($$select public.owner_delete_service('f9800000-0000-0000-0000-000000000622', 'Servicio Sin Turnos 0098')$$, 'un administrador borra otro servicio');
select lives_ok($$select public.owner_delete_site('f9800000-0000-0000-0000-000000000612', 'Sede Vacía 0098')$$, 'un administrador borra una sede');
select lives_ok($$select public.owner_delete_site('f9800000-0000-0000-0000-000000000611', 'Sede Uno 0098')$$, 'un administrador borra la otra sede');
select lives_ok($$select public.owner_delete_client('f9800000-0000-0000-0000-000000000602', 'Dos 0098')$$, 'un administrador borra un cliente');
select lives_ok($$select public.owner_delete_employee('f9800000-0000-0000-0000-0000000000a1', 'Elena Libre98')$$, 'un administrador borra un empleado sin historia');
select ok(not exists (select 1 from public.profiles where id = 'f9800000-0000-0000-0000-0000000000a1'), 'el empleado ya no existe');

-- La dirección sigue pudiendo --------------------------------------------------------------------

select tests_0098.as_user('test-db0098-owner@example.com');
select is((select public.owner_delete_preview_employee('f9800000-0000-0000-0000-0000000000a2') ->> 'can_delete'), 'true', 'la dirección sigue viendo la vista previa');

select * from finish();

rollback;
