-- pgTAP de la migración 0099_p44_observaciones_14_dic.sql (P44.1), tercera parte: insumos (OS-06).
--   El coordinador lee todos los avisos de faltante abiertos sin precios ni stock (D-19), los
--   resuelve (D-20), registra retiros en nombre de otra persona y resuelve el aviso en la misma
--   transacción (D-21); no ve cuánto stock hay en el error (D-22); recorded_by es quien carga
--   (D-23); la administración conserva lo suyo (IS-35) y el empleado sigue sin poder resolver.
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f99c0000-...'. Los turnos usan fechas relativas a app.today().

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0099c;
grant usage on schema tests_0099c to authenticated, anon;

create or replace function tests_0099c.as_user(p_email text)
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
    raise exception 'tests_0099c.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0099c.as_user(text) to authenticated, anon;

-- Devuelve 'SQLSTATE|hint|mensaje' del error, o 'OK' si la sentencia anduvo.
create or replace function tests_0099c.err_all(p_sql text)
returns text
language plpgsql
as $$
declare
  v_hint text;
begin
  execute p_sql;
  return 'OK';
exception when others then
  get stacked diagnostics v_hint = pg_exception_hint;
  return sqlstate || '|' || coalesce(v_hint, '') || '|' || sqlerrm;
end;
$$;

grant execute on function tests_0099c.err_all(text) to authenticated, anon;

-- Solo el hint (o el SQLSTATE si no trae), null si anduvo.
create or replace function tests_0099c.err_hint(p_sql text)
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

grant execute on function tests_0099c.err_hint(text) to authenticated, anon;

create table tests_0099c.res (k text primary key, r jsonb);
grant select, insert on tests_0099c.res to authenticated;

select plan(53);

-- Fixtures -------------------------------------------------------------------------------------
--   usuarios: 01 dueña, 02 admin CON manage_stock, 03 admin SIN la capacidad, 04 coordinador,
--             05 empleada A, 06 empleado B, 07 otro coordinador
--   clientes/sedes: c1 con s1 y s2.
--   turnos: b01 hoy en s1 con A; b02 en +10 días (fuera de la ventana); b03 hace 2 días (solo administración).
--   artículos: 1 lavandina (stock 10), 2 detergente (stock 2).
--   avisos: r1 (A, artículo 1, turno b01), r2 (B, texto libre, sede s2), r3 (A, artículo 2, turno b01),
--           r4 (A, artículo 1, turno b01), r5 (A, artículo 1, turno b01).

insert into auth.users (id, email, raw_user_meta_data) values
  ('f99c0000-0000-0000-0000-000000000001', 'test-db0099c-owner@example.com', jsonb_build_object('first_name', 'Dueña', 'last_name', 'Insumos')),
  ('f99c0000-0000-0000-0000-000000000002', 'test-db0099c-admin@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'ConStock')),
  ('f99c0000-0000-0000-0000-000000000003', 'test-db0099c-admin-sin@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'SinStock')),
  ('f99c0000-0000-0000-0000-000000000004', 'test-db0099c-coord@example.com', jsonb_build_object('first_name', 'Coordi', 'last_name', 'Nadora')),
  ('f99c0000-0000-0000-0000-000000000005', 'test-db0099c-emp-a@example.com', jsonb_build_object('first_name', 'Ana', 'last_name', 'Empleada')),
  ('f99c0000-0000-0000-0000-000000000006', 'test-db0099c-emp-b@example.com', jsonb_build_object('first_name', 'Beto', 'last_name', 'Empleado')),
  ('f99c0000-0000-0000-0000-000000000007', 'test-db0099c-coord2@example.com', jsonb_build_object('first_name', 'Carla', 'last_name', 'Coordi'));

insert into public.user_roles (profile_id, role) values
  ('f99c0000-0000-0000-0000-000000000001', 'owner'),
  ('f99c0000-0000-0000-0000-000000000002', 'admin'),
  ('f99c0000-0000-0000-0000-000000000003', 'admin'),
  ('f99c0000-0000-0000-0000-000000000004', 'supervisor'),
  ('f99c0000-0000-0000-0000-000000000005', 'employee'),
  ('f99c0000-0000-0000-0000-000000000006', 'employee'),
  ('f99c0000-0000-0000-0000-000000000007', 'supervisor');

insert into public.admin_capabilities (profile_id, capability, enabled) values
  ('f99c0000-0000-0000-0000-000000000002', 'manage_stock', true),
  ('f99c0000-0000-0000-0000-000000000003', 'manage_stock', false);

insert into public.employees (profile_id, dni, status) values
  ('f99c0000-0000-0000-0000-000000000004', '99900304', 'active'),
  ('f99c0000-0000-0000-0000-000000000005', '99900305', 'active'),
  ('f99c0000-0000-0000-0000-000000000006', '99900306', 'active'),
  ('f99c0000-0000-0000-0000-000000000007', '99900307', 'active');

insert into public.clients (id, legal_name, trade_name, status, calendar_color) values
  ('f99c0000-0000-0000-0000-0000000000c1', 'Cliente Insumos 0099 SA', 'Cliente 0099', 'active', 0);

insert into public.sites (id, client_id, name, address, status) values
  ('f99c0000-0000-0000-0000-0000000000a1', 'f99c0000-0000-0000-0000-0000000000c1', 'Sede 0099 Uno', 'Calle 1', 'active'),
  ('f99c0000-0000-0000-0000-0000000000a2', 'f99c0000-0000-0000-0000-0000000000c1', 'Sede 0099 Dos', 'Calle 2', 'active');

insert into public.shifts (id, client_id, site_id, shift_date, start_time, end_time, required_staff, status) values
  ('f99c0000-0000-0000-0000-000000000b01', 'f99c0000-0000-0000-0000-0000000000c1', 'f99c0000-0000-0000-0000-0000000000a1', app.today(), '08:00', '12:00', 1, 'scheduled'),
  ('f99c0000-0000-0000-0000-000000000b02', 'f99c0000-0000-0000-0000-0000000000c1', 'f99c0000-0000-0000-0000-0000000000a1', app.today() + 10, '08:00', '12:00', 1, 'scheduled'),
  ('f99c0000-0000-0000-0000-000000000b03', 'f99c0000-0000-0000-0000-0000000000c1', 'f99c0000-0000-0000-0000-0000000000a1', app.today() - 2, '08:00', '12:00', 1, 'completed');

insert into public.assignments (shift_id, employee_id) values
  ('f99c0000-0000-0000-0000-000000000b01', 'f99c0000-0000-0000-0000-000000000005');

insert into public.supply_categories (id, name, sort_order) values
  ('f99c0000-0000-0000-0000-0000000000d1', 'Test 0099 categoría', 10);

insert into public.supplies (id, code, name, presentation, category_id, min_qty, cost_price, sale_price, stock_qty) values
  ('f99c0000-0000-0000-0000-0000000000e1', 'T99-001', 'Test lavandina', '1 L', 'f99c0000-0000-0000-0000-0000000000d1', 1, 100.00, 150.00, 10),
  ('f99c0000-0000-0000-0000-0000000000e2', 'T99-002', 'Test detergente', '5 L', 'f99c0000-0000-0000-0000-0000000000d1', 1, 200.00, 300.00, 2);

insert into public.supply_shortage_reports (id, reported_by, supply_id, description, shift_id, site_id, comment, created_by) values
  ('f99c0000-0000-0000-0000-0000000000f1', 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000e1', null, 'f99c0000-0000-0000-0000-000000000b01', 'f99c0000-0000-0000-0000-0000000000a1', 'Se terminó', 'f99c0000-0000-0000-0000-000000000005'),
  ('f99c0000-0000-0000-0000-0000000000f2', 'f99c0000-0000-0000-0000-000000000006', null, 'Trapos de piso', null, 'f99c0000-0000-0000-0000-0000000000a2', null, 'f99c0000-0000-0000-0000-000000000006'),
  ('f99c0000-0000-0000-0000-0000000000f3', 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000e2', null, 'f99c0000-0000-0000-0000-000000000b01', 'f99c0000-0000-0000-0000-0000000000a1', null, 'f99c0000-0000-0000-0000-000000000005'),
  ('f99c0000-0000-0000-0000-0000000000f4', 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000e1', null, 'f99c0000-0000-0000-0000-000000000b01', 'f99c0000-0000-0000-0000-0000000000a1', null, 'f99c0000-0000-0000-0000-000000000005'),
  ('f99c0000-0000-0000-0000-0000000000f5', 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000e1', null, 'f99c0000-0000-0000-0000-000000000b01', 'f99c0000-0000-0000-0000-0000000000a1', null, 'f99c0000-0000-0000-0000-000000000005');

-- Estructura -----------------------------------------------------------------------------------

select hasnt_function('public', 'register_withdrawal', array['jsonb', 'uuid', 'uuid', 'text', 'uuid'], 'ya no existe register_withdrawal de 5 parámetros');
select has_function('public', 'register_withdrawal', array['jsonb', 'uuid', 'uuid', 'text', 'uuid', 'uuid'], 'register_withdrawal con p_shortage_report_id');
select ok(
  not has_function_privilege('anon', 'public.register_withdrawal(jsonb, uuid, uuid, text, uuid, uuid)', 'execute')
    and has_function_privilege('authenticated', 'public.register_withdrawal(jsonb, uuid, uuid, text, uuid, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.resolve_supply_shortage(uuid, text)', 'execute'),
  'grants de register_withdrawal y resolve_supply_shortage'
);
select has_view('public', 'v_open_shortage_reports', 'existe v_open_shortage_reports');
select ok(
  not has_table_privilege('anon', 'public.v_open_shortage_reports', 'select')
    and has_table_privilege('authenticated', 'public.v_open_shortage_reports', 'select'),
  'v_open_shortage_reports: select solo para authenticated'
);
select is(
  (select count(*)::int from information_schema.columns
    where table_schema = 'public' and table_name = 'v_open_shortage_reports'
      and column_name ~ '(price|cost|sale|stock|qty|min)'),
  0, 'v_open_shortage_reports no tiene precios ni stock'
);

-- Lectura de los avisos abiertos ---------------------------------------------------------------

select tests_0099c.as_user('test-db0099c-coord@example.com');
select is(
  (select array_agg(id::text order by id) from public.v_open_shortage_reports where id::text like 'f99c0000-%'),
  array[
    'f99c0000-0000-0000-0000-0000000000f1', 'f99c0000-0000-0000-0000-0000000000f2', 'f99c0000-0000-0000-0000-0000000000f3',
    'f99c0000-0000-0000-0000-0000000000f4', 'f99c0000-0000-0000-0000-0000000000f5'
  ],
  'el coordinador ve los avisos abiertos de todas las personas'
);
select is(
  (select reported_by_name from public.v_open_shortage_reports where id = 'f99c0000-0000-0000-0000-0000000000f2'),
  'Beto Empleado', 'el aviso trae quién avisó'
);
select ok(
  (select supply_label = 'Test lavandina 1 L' and shift_date = app.today() and site_name = 'Sede 0099 Uno' and comment = 'Se terminó'
   from public.v_open_shortage_reports where id = 'f99c0000-0000-0000-0000-0000000000f1'),
  'el aviso trae artículo, turno, sede y comentario'
);
select is((select count(*)::int from public.supply_shortage_reports), 0, 'la tabla de avisos sigue siendo solo de administración (RLS)');
select is((select count(*)::int from public.supplies), 0, 'el coordinador no lee supplies (precios y stock)');

select tests_0099c.as_user('test-db0099c-emp-a@example.com');
select is((select count(*)::int from public.v_open_shortage_reports), 0, 'el empleado no ve los avisos de los demás');

select tests_0099c.as_user('test-db0099c-admin-sin@example.com');
select is((select count(*)::int from public.v_open_shortage_reports where id::text like 'f99c0000-%'), 5, 'la administración también la lee');

-- Resolver -------------------------------------------------------------------------------------

select tests_0099c.as_user('test-db0099c-emp-a@example.com');
select is(tests_0099c.err_hint($$select public.resolve_supply_shortage('f99c0000-0000-0000-0000-0000000000f1', 'Se compró')$$),
  'FORBIDDEN', 'un empleado no resuelve avisos: FORBIDDEN');

select tests_0099c.as_user('test-db0099c-coord@example.com');
select is(tests_0099c.err_hint($$select public.resolve_supply_shortage('f99c0000-0000-0000-0000-0000000000f1', '   ')$$),
  'NOTE_REQUIRED', 'el coordinador sin nota: NOTE_REQUIRED');
select is(tests_0099c.err_hint($$select public.resolve_supply_shortage(gen_random_uuid(), 'Se compró')$$),
  'SHORTAGE_NOT_FOUND', 'el coordinador con un aviso inexistente: SHORTAGE_NOT_FOUND');
select results_eq(
  $$select status::text, resolved_by, resolution_note, resolved_at is not null
    from public.resolve_supply_shortage('f99c0000-0000-0000-0000-0000000000f1', ' Hay en el depósito ')$$,
  $$values ('resolved'::text, 'f99c0000-0000-0000-0000-000000000004'::uuid, 'Hay en el depósito'::text, true)$$,
  'el coordinador resuelve el aviso con una nota'
);
select is(tests_0099c.err_hint($$select public.resolve_supply_shortage('f99c0000-0000-0000-0000-0000000000f1', 'Otra vez')$$),
  'SHORTAGE_ALREADY_RESOLVED', 'resolver dos veces: SHORTAGE_ALREADY_RESOLVED');
select is((select count(*)::int from public.v_open_shortage_reports where id = 'f99c0000-0000-0000-0000-0000000000f1'), 0, 'un aviso resuelto sale de los abiertos');

-- Retiro del coordinador en nombre de otra persona --------------------------------------------

select is(tests_0099c.err_all($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e2","qty":50}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000f3')$$),
  'P0001|INSUFFICIENT_STOCK|No alcanza el stock de Test detergente 5 L. Consultá en la oficina.',
  'stock insuficiente para el coordinador: no dice cuánto queda (D-22)');
select is(
  (select count(*)::int from public.v_open_shortage_reports where id = 'f99c0000-0000-0000-0000-0000000000f3'), 1,
  'si el retiro falla, el aviso queda abierto (misma transacción)'
);

insert into tests_0099c.res (k, r)
select 'ret1', public.register_withdrawal(
  '[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":2}]'::jsonb,
  'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000f4');
select ok(
  (select r -> 'movement' ->> 'recorded_by' = 'f99c0000-0000-0000-0000-000000000004'
      and r -> 'movement' ->> 'person_id' = 'f99c0000-0000-0000-0000-000000000005'
      and r -> 'movement' ->> 'kind' = 'withdrawal'
   from tests_0099c.res where k = 'ret1'),
  'el retiro queda cargado por el coordinador (recorded_by) a nombre de la persona (person_id)'
);
select is(
  (select r -> 'shortage_report' ->> 'resolution_note' from tests_0099c.res where k = 'ret1'),
  'Entregado: 2 × Test lavandina 1 L', 'el aviso se resuelve con la nota «Entregado: ...»'
);
select ok(
  (select r -> 'shortage_report' ->> 'status' = 'resolved' and r -> 'shortage_report' ->> 'resolved_by' = 'f99c0000-0000-0000-0000-000000000004'
   from tests_0099c.res where k = 'ret1'),
  'el aviso queda resuelto por el coordinador'
);
select ok(
  (select not (r -> 'lines' -> 0 ? 'unit_cost') and not (r -> 'lines' -> 0 ? 'stock_after') and not (r -> 'lines' -> 0 ? 'unit_sale')
   from tests_0099c.res where k = 'ret1'),
  'las líneas devueltas no traen precios ni stock'
);

select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000f4')$$),
  'SHORTAGE_ALREADY_RESOLVED', 'un aviso ya resuelto no se puede resolver con otro retiro');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000005', gen_random_uuid())$$),
  'SHORTAGE_NOT_FOUND', 'un aviso inexistente: SHORTAGE_NOT_FOUND');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000001')$$),
  'PERSON_NOT_FOUND', 'la persona tiene que ser empleada o coordinadora: PERSON_NOT_FOUND');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b02', null, null, 'f99c0000-0000-0000-0000-000000000005')$$),
  'SHIFT_NOT_ALLOWED', 'el coordinador no elige un turno fuera de hoy a +7 días');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    null, 'f99c0000-0000-0000-0000-0000000000a2', null, 'f99c0000-0000-0000-0000-000000000006')$$),
  'NOTE_REQUIRED', 'sin turno, la sede lleva observación: NOTE_REQUIRED');

-- Sede con observación, a nombre de otro coordinador, resolviendo el aviso de texto libre.
insert into tests_0099c.res (k, r)
select 'ret2', public.register_withdrawal(
  '[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
  null, 'f99c0000-0000-0000-0000-0000000000a2', 'Reposición de trapos', 'f99c0000-0000-0000-0000-000000000007', 'f99c0000-0000-0000-0000-0000000000f2');
select ok(
  (select r -> 'movement' ->> 'person_id' = 'f99c0000-0000-0000-0000-000000000007'
      and r -> 'movement' ->> 'site_id' = 'f99c0000-0000-0000-0000-0000000000a2'
      and r -> 'shortage_report' ->> 'status' = 'resolved'
   from tests_0099c.res where k = 'ret2'),
  'retiro por sede a nombre de otro coordinador, resolviendo un aviso de texto libre'
);

-- El coordinador retira para sí mismo como siempre, sin tocar avisos.
insert into tests_0099c.res (k, r)
select 'ret3', public.register_withdrawal(
  '[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb, 'f99c0000-0000-0000-0000-000000000b01');
select ok(
  (select r -> 'movement' ->> 'person_id' = 'f99c0000-0000-0000-0000-000000000004' and not r ? 'shortage_report' from tests_0099c.res where k = 'ret3'),
  'el coordinador sigue pudiendo retirar para sí mismo (sin aviso)'
);
select is(tests_0099c.err_hint($$select public.void_stock_movement(gen_random_uuid(), 'x')$$),
  'FORBIDDEN', 'el coordinador no anula movimientos (D-23)');

-- Empleada ---------------------------------------------------------------------------------------

select tests_0099c.as_user('test-db0099c-emp-a@example.com');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000006')$$),
  'FORBIDDEN', 'una empleada no retira en nombre de otra persona: FORBIDDEN');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, null, 'f99c0000-0000-0000-0000-0000000000f5')$$),
  'FORBIDDEN', 'una empleada no resuelve un aviso al retirar para sí: FORBIDDEN');
select is((select count(*)::int from public.v_open_shortage_reports where id = 'f99c0000-0000-0000-0000-0000000000f5'), 0, 'y no lo ve');
insert into tests_0099c.res (k, r)
select 'ret_emp', public.register_withdrawal(
  '[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb, 'f99c0000-0000-0000-0000-000000000b01');
select is((select r -> 'movement' ->> 'person_id' from tests_0099c.res where k = 'ret_emp'), 'f99c0000-0000-0000-0000-000000000005', 'la empleada sigue retirando para sí misma');

-- Administración ---------------------------------------------------------------------------------

select tests_0099c.as_user('test-db0099c-admin-sin@example.com');
select is(tests_0099c.err_hint($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":1}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000005')$$),
  'FORBIDDEN', 'un administrador sin manage_stock no retira en nombre de otra persona (D-24)');

select tests_0099c.as_user('test-db0099c-admin@example.com');
select is(tests_0099c.err_all($$select public.register_withdrawal('[{"supply_id":"f99c0000-0000-0000-0000-0000000000e2","qty":50}]'::jsonb,
    'f99c0000-0000-0000-0000-000000000b01', null, null, 'f99c0000-0000-0000-0000-000000000005')$$),
  'P0001|INSUFFICIENT_STOCK|No alcanza el stock de Test detergente 5 L: hay 2 y se quieren sacar 50.',
  'la administración sí ve cuánto stock hay en el error');
insert into tests_0099c.res (k, r)
select 'ret_adm', public.register_withdrawal(
  '[{"supply_id":"f99c0000-0000-0000-0000-0000000000e1","qty":3},{"supply_id":"f99c0000-0000-0000-0000-0000000000e2","qty":1}]'::jsonb,
  'f99c0000-0000-0000-0000-000000000b03', null, null, 'f99c0000-0000-0000-0000-000000000005', 'f99c0000-0000-0000-0000-0000000000f5');
select ok(
  (select r -> 'movement' ->> 'recorded_by' = 'f99c0000-0000-0000-0000-000000000002'
      and r -> 'movement' ->> 'person_id' = 'f99c0000-0000-0000-0000-000000000005'
   from tests_0099c.res where k = 'ret_adm'),
  'la administración mantiene el retiro en nombre de otra persona con las opciones de administración (turno de hace 2 días)'
);
select is(
  (select r -> 'shortage_report' ->> 'resolution_note' from tests_0099c.res where k = 'ret_adm'),
  'Entregado: 1 × Test detergente 5 L, 3 × Test lavandina 1 L', 'la nota lista todos los artículos con sus cantidades'
);
select is(
  (select array_agg(id::text order by id) from public.v_open_shortage_reports where id::text like 'f99c0000-%'),
  array['f99c0000-0000-0000-0000-0000000000f3'], 'solo queda abierto el aviso cuyo retiro falló'
);

select tests_0099c.as_user('test-db0099c-owner@example.com');
select is(
  (select stock_qty from public.supplies where id = 'f99c0000-0000-0000-0000-0000000000e1'), 2,
  'el stock de la lavandina bajó 2 + 1 + 1 + 1 + 3 = 8 desde 10'
);
select is(
  (select stock_qty from public.supplies where id = 'f99c0000-0000-0000-0000-0000000000e2'), 1,
  'el stock del detergente bajó 1 desde 2 (el retiro de 50 no descontó nada)'
);

-- Personas para el retiro en nombre de otra (v_withdrawal_people, D-21) -----------------------
-- La dueña (01) y las administraciones (02, 03) no son empleadas: no entran. Se suma una persona
-- inactiva y una dueña que también es empleada (P26).

set local role postgres;
insert into auth.users (id, email, raw_user_meta_data) values
  ('f99c0000-0000-0000-0000-000000000008', 'test-db0099c-inactiva@example.com', jsonb_build_object('first_name', 'Ines', 'last_name', 'Inactiva')),
  ('f99c0000-0000-0000-0000-000000000009', 'test-db0099c-dueno-emp@example.com', jsonb_build_object('first_name', 'Dora', 'last_name', 'Dueña y empleada'));
insert into public.user_roles (profile_id, role) values
  ('f99c0000-0000-0000-0000-000000000008', 'employee'),
  ('f99c0000-0000-0000-0000-000000000009', 'owner'),
  ('f99c0000-0000-0000-0000-000000000009', 'employee');
insert into public.employees (profile_id, dni, status) values
  ('f99c0000-0000-0000-0000-000000000008', '99900308', 'active'),
  ('f99c0000-0000-0000-0000-000000000009', '99900309', 'active');
update public.profiles set is_active = false where id = 'f99c0000-0000-0000-0000-000000000008';

select has_view('public', 'v_withdrawal_people', 'existe v_withdrawal_people');
select ok(
  not has_table_privilege('anon', 'public.v_withdrawal_people', 'select')
    and has_table_privilege('authenticated', 'public.v_withdrawal_people', 'select'),
  'v_withdrawal_people: select solo para authenticated'
);

select tests_0099c.as_user('test-db0099c-coord@example.com');
select is(
  (select array_agg(id::text order by id) from public.v_withdrawal_people where id::text like 'f99c0000-%'),
  array[
    'f99c0000-0000-0000-0000-000000000004', 'f99c0000-0000-0000-0000-000000000005',
    'f99c0000-0000-0000-0000-000000000006', 'f99c0000-0000-0000-0000-000000000007',
    'f99c0000-0000-0000-0000-000000000009'
  ],
  'el coordinador ve empleados y coordinadores activos (también quien es dueña y empleada), de todas las sedes'
);
select is(
  (select count(*)::int from public.v_withdrawal_people where id in (
    'f99c0000-0000-0000-0000-000000000001', 'f99c0000-0000-0000-0000-000000000002',
    'f99c0000-0000-0000-0000-000000000003', 'f99c0000-0000-0000-0000-000000000008')),
  0, 'no ve a la dueña ni a las administraciones sin rol de empleado, ni a la persona inactiva'
);
select is(
  (select roles from public.v_withdrawal_people where id = 'f99c0000-0000-0000-0000-000000000004'),
  array['coordinador'], 'los roles salen como coordinador'
);
select is(
  (select roles from public.v_withdrawal_people where id = 'f99c0000-0000-0000-0000-000000000005'),
  array['empleado'], 'los roles salen como empleado'
);
select ok(
  (select employee_number is not null and display_name = 'Ana Empleada'
   from public.v_withdrawal_people where id = 'f99c0000-0000-0000-0000-000000000005'),
  'trae el nombre para mostrar y el legajo'
);

select tests_0099c.as_user('test-db0099c-admin-sin@example.com');
select is((select count(*)::int from public.v_withdrawal_people where id::text like 'f99c0000-%'), 5, 'la administración también la lee');

select tests_0099c.as_user('test-db0099c-emp-a@example.com');
select is((select count(*)::int from public.v_withdrawal_people), 0, 'el empleado no ve a nadie');

select * from finish();

rollback;
