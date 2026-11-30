-- pgTAP de la migración 0094_p39_paleta_32_colores.sql (P39, PC-02, PC-06, PC-07): la paleta de colores
-- de clientes y calendarios pasa de 12 a 32 índices.
--   clients.calendar_color: check 0..31 (acepta 12 y 31; rechaza 32 y -1) y trigger/valor por defecto
--     que elige el menos usado entre 0 y 31 (con 0..11 ya usados asigna un índice mayor a 11).
--   employee_calendar_notes.color: check 0..31 y save_employee_calendar_note (INVALID_COLOR fuera de rango).
--   save_employee_week_board: color_index 0..31 (INVALID_BOARD fuera de rango).
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f94a0000-...'. Dentro de la transacción se llevan todos los clientes existentes
-- al color 11 para que el trigger parta de un estado conocido; el rollback lo deshace.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0094;
grant usage on schema tests_0094 to authenticated, anon;

create or replace function tests_0094.as_user(p_email text)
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
    raise exception 'tests_0094.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0094.as_user(text) to authenticated, anon;

-- Corre una sentencia y devuelve {hint, message} del error, o null si no falló.
create or replace function tests_0094.err(p_sql text)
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
  return jsonb_build_object('hint', v_hint, 'message', v_msg);
end;
$$;

grant execute on function tests_0094.err(text) to authenticated, anon;

select plan(22);

-- Fixtures -------------------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('f94a0000-0000-0000-0000-000000000081', 'test-db0094-owner@example.com', jsonb_build_object('first_name', 'Dueño', 'last_name', 'Noventa')),
  ('f94a0000-0000-0000-0000-0000000000a1', 'test-db0094-a1@example.com', jsonb_build_object('first_name', 'Aldana', 'last_name', 'Acosta'));

insert into public.user_roles (profile_id, role) values
  ('f94a0000-0000-0000-0000-000000000081', 'owner'),
  ('f94a0000-0000-0000-0000-0000000000a1', 'employee');

insert into public.employees (profile_id, dni, status) values
  ('f94a0000-0000-0000-0000-0000000000a1', '99402101', 'active');

-- 1. clients.calendar_color: check 0..31 -------------------------------------------------------

insert into public.clients (id, legal_name, status, calendar_color) values
  ('f94a0000-0000-0000-0000-000000000101', 'Cliente 94 color 12', 'active', 12),
  ('f94a0000-0000-0000-0000-000000000102', 'Cliente 94 color 31', 'active', 31);
select is(
  (select array_agg(calendar_color::integer order by calendar_color) from public.clients where id in ('f94a0000-0000-0000-0000-000000000101', 'f94a0000-0000-0000-0000-000000000102')),
  array[12, 31], 'clientes: se aceptan los colores 12 y 31'
);
select throws_ok(
  $$insert into public.clients (id, legal_name, status, calendar_color) values ('f94a0000-0000-0000-0000-000000000103', 'Cliente 94 color 32', 'active', 32)$$,
  '23514', null, 'clientes: 32 no es un color válido'
);
select throws_ok(
  $$insert into public.clients (id, legal_name, status, calendar_color) values ('f94a0000-0000-0000-0000-000000000104', 'Cliente 94 color -1', 'active', -1)$$,
  '23514', null, 'clientes: -1 no es un color válido'
);
select throws_ok(
  $$update public.clients set calendar_color = 32 where id = 'f94a0000-0000-0000-0000-000000000101'$$,
  '23514', null, 'clientes: update a 32 rechazado'
);

-- 2. Trigger y valor por defecto entre 0 y 31 --------------------------------------------------

update public.clients set calendar_color = 11;
insert into public.clients (id, legal_name, status, calendar_color)
select ('f94a0000-0000-0000-0000-0000000002' || lpad(n::text, 2, '0'))::uuid, 'Cliente 94 relleno ' || n, 'active', n
from generate_series(0, 10) as n;

insert into public.clients (id, legal_name, status) values
  ('f94a0000-0000-0000-0000-000000000301', 'Cliente 94 por defecto 1', 'active');
select is(
  (select calendar_color::integer from public.clients where id = 'f94a0000-0000-0000-0000-000000000301'),
  12, 'valor por defecto: con 0..11 usados toma el 12 (el más bajo sin usar)'
);
insert into public.clients (id, legal_name, status, calendar_color) values
  ('f94a0000-0000-0000-0000-000000000302', 'Cliente 94 null explícito', 'active', null);
select is(
  (select calendar_color::integer from public.clients where id = 'f94a0000-0000-0000-0000-000000000302'),
  13, 'trigger: un null explícito toma el 13'
);
insert into public.clients (id, legal_name, status)
select ('f94a0000-0000-0000-0000-0000000004' || lpad(n::text, 2, '0'))::uuid, 'Cliente 94 por defecto ' || n, 'active'
from generate_series(2, 19) as n;
select is(
  (select max(calendar_color)::integer from public.clients where legal_name like 'Cliente 94 por defecto %' or legal_name = 'Cliente 94 null explícito'),
  31, 'trigger: las altas siguientes recorren hasta el 31'
);
insert into public.clients (id, legal_name, status) values
  ('f94a0000-0000-0000-0000-000000000501', 'Cliente 94 vuelta', 'active');
select is(
  (select calendar_color::integer from public.clients where id = 'f94a0000-0000-0000-0000-000000000501'),
  0, 'trigger: con 0..31 usados al menos una vez, el siguiente vuelve al 0'
);
select is(
  app.next_client_calendar_color()::integer,
  1, 'app.next_client_calendar_color(): el siguiente empate más bajo es el 1'
);

-- 3. employee_calendar_notes.color -------------------------------------------------------------

select tests_0094.as_user('test-db0094-owner@example.com');

select is(
  (select color::integer from public.save_employee_calendar_note(null, 'f94a0000-0000-0000-0000-0000000000a1', '2199-09-10', 'Color 12', 12::smallint)),
  12, 'observación: se acepta el color 12'
);
select is(
  (select color::integer from public.save_employee_calendar_note(null, 'f94a0000-0000-0000-0000-0000000000a1', '2199-09-11', 'Color 31', 31::smallint)),
  31, 'observación: se acepta el color 31'
);
select is(
  tests_0094.err($$select * from public.save_employee_calendar_note(null, 'f94a0000-0000-0000-0000-0000000000a1', '2199-09-12', 'Color 32', 32::smallint)$$) ->> 'hint',
  'INVALID_COLOR', 'observación: 32 da INVALID_COLOR'
);
select is(
  tests_0094.err($$select * from public.save_employee_calendar_note(null, 'f94a0000-0000-0000-0000-0000000000a1', '2199-09-12', 'Color -1', (-1)::smallint)$$) ->> 'hint',
  'INVALID_COLOR', 'observación: -1 da INVALID_COLOR'
);
select is(
  (select color::integer from public.save_employee_calendar_note(null, 'f94a0000-0000-0000-0000-0000000000a1', '2199-09-13', 'Sin color', null)),
  null, 'observación: el color null sigue permitido'
);

set local role postgres;
select throws_ok(
  $$update public.employee_calendar_notes set color = 32 where employee_id = 'f94a0000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'observación: el check de la tabla rechaza 32'
);
select throws_ok(
  $$update public.employee_calendar_notes set color = -1 where employee_id = 'f94a0000-0000-0000-0000-0000000000a1'$$,
  '23514', null, 'observación: el check de la tabla rechaza -1'
);
select lives_ok(
  $$update public.employee_calendar_notes set color = 31 where employee_id = 'f94a0000-0000-0000-0000-0000000000a1' and note_date = '2199-09-10'$$,
  'observación: el check de la tabla acepta 31'
);

-- 4. save_employee_week_board ------------------------------------------------------------------

select tests_0094.as_user('test-db0094-owner@example.com');

select is(
  (public.save_employee_week_board('f94a0000-0000-0000-0000-0000000000a1', '[{"id":"a","weekday":1,"start":"09:00","color_index":12},{"id":"b","weekday":2,"start":"09:00","color_index":31}]') -> 'blocks' -> 1 ->> 'color_index')::int,
  31, 'pizarra: se aceptan los colores 12 y 31'
);
select is(
  tests_0094.err($$select public.save_employee_week_board('f94a0000-0000-0000-0000-0000000000a1', '[{"id":"a","weekday":1,"start":"09:00","color_index":32}]')$$) ->> 'hint',
  'INVALID_BOARD', 'pizarra: color 32 da INVALID_BOARD'
);
select is(
  tests_0094.err($$select public.save_employee_week_board('f94a0000-0000-0000-0000-0000000000a1', '[{"id":"a","weekday":1,"start":"09:00","color_index":-1}]')$$) ->> 'hint',
  'INVALID_BOARD', 'pizarra: color -1 da INVALID_BOARD'
);
select is(
  tests_0094.err($$select public.save_employee_week_board('f94a0000-0000-0000-0000-0000000000a1', '[{"id":"a","weekday":1,"start":"09:00","color_index":100}]')$$) ->> 'hint',
  'INVALID_BOARD', 'pizarra: color 100 da INVALID_BOARD'
);

set local role postgres;
select ok(
  has_function_privilege('authenticated', 'public.save_employee_week_board(uuid, jsonb)', 'execute')
    and not has_function_privilege('anon', 'public.save_employee_week_board(uuid, jsonb)', 'execute')
    and has_function_privilege('authenticated', 'public.save_employee_calendar_note(uuid, uuid, date, text, smallint)', 'execute')
    and not has_function_privilege('anon', 'public.save_employee_calendar_note(uuid, uuid, date, text, smallint)', 'execute'),
  'grants: las RPC conservan authenticated sí y anon no'
);

select * from finish();

rollback;
