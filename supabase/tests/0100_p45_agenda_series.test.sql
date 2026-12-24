-- pgTAP de la migración 0100_p45_corregir_turnos_agenda_y_coordinador.sql, parte 2 (P45.1):
--   OT-02  series de eventos de la Agenda (D-12 a D-17): preview_agenda_series, create_agenda_series,
--          update_agenda_series_from, delete_agenda_series_from, get_agenda_series y la tarea diaria
--          app.extend_agenda_series.
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f100b000-...'. Las fechas de las series son fijas (2199) salvo la tarea diaria,
-- que se prueba con p_today fijo (2199-01-01), así que nada depende del día ni de la hora.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0100b;
grant usage on schema tests_0100b to authenticated, anon;

create or replace function tests_0100b.as_user(p_email text)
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
    raise exception 'tests_0100b.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0100b.as_user(text) to authenticated, anon;

create or replace function tests_0100b.err(p_sql text)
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

grant execute on function tests_0100b.err(text) to authenticated, anon;

create temporary table r (k text primary key, v jsonb) on commit drop;
grant all on r to authenticated;

select plan(67);

-- Fixtures -------------------------------------------------------------------------------------

insert into auth.users (id, email, raw_user_meta_data) values
  ('f100b000-0000-0000-0000-000000000081', 'test-db0100b-owner@example.com', jsonb_build_object('first_name', 'Dueño', 'last_name', 'Series')),
  ('f100b000-0000-0000-0000-000000000082', 'test-db0100b-admin@example.com', jsonb_build_object('first_name', 'Admin', 'last_name', 'Series')),
  ('f100b000-0000-0000-0000-000000000083', 'test-db0100b-admin2@example.com', jsonb_build_object('first_name', 'Otra', 'last_name', 'Administradora')),
  ('f100b000-0000-0000-0000-000000000091', 'test-db0100b-sup@example.com', jsonb_build_object('first_name', 'Coordinadora', 'last_name', 'Series')),
  ('f100b000-0000-0000-0000-0000000000a1', 'test-db0100b-emp@example.com', jsonb_build_object('first_name', 'Empleada', 'last_name', 'Series'));

insert into public.user_roles (profile_id, role) values
  ('f100b000-0000-0000-0000-000000000081', 'owner'),
  ('f100b000-0000-0000-0000-000000000082', 'admin'),
  ('f100b000-0000-0000-0000-000000000083', 'admin'),
  ('f100b000-0000-0000-0000-000000000091', 'supervisor'),
  ('f100b000-0000-0000-0000-0000000000a1', 'employee');

-- Feriado el lunes 2199-01-07 para ver el salteo (D-16).
insert into public.holidays (holiday_date, name) values ('2199-01-07', 'Feriado de prueba 0100');

-- Estructura -----------------------------------------------------------------------------------

select has_table('public', 'agenda_series', 'existe agenda_series');
select has_column('public', 'agenda_items', 'series_id', 'agenda_items.series_id');
select has_column('public', 'v_agenda_items', 'series_id', 'la vista v_agenda_items trae series_id');
select ok((select relrowsecurity from pg_class where oid = 'public.agenda_series'::regclass), 'agenda_series tiene RLS');
select ok(not has_table_privilege('authenticated', 'public.agenda_series', 'select'), 'authenticated no lee agenda_series directo');
select ok(not has_function_privilege('authenticated', 'app.extend_agenda_series(date)', 'execute'), 'la tarea diaria no es una RPC');
select has_function('public', 'create_agenda_series', 'create_agenda_series');
select has_function('public', 'get_agenda_month', array['date'], 'get_agenda_month sigue con su firma');

-- Permisos --------------------------------------------------------------------------------------

select tests_0100b.as_user('test-db0100b-emp@example.com');
select is(tests_0100b.err($$ select public.preview_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1]::smallint[]) $$) ->> 'hint', 'FORBIDDEN', 'un empleado no previsualiza series');
select tests_0100b.as_user('test-db0100b-sup@example.com');
select is(tests_0100b.err($$ select public.create_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1]::smallint[], null, null, true, '{"work_type":"x"}'::jsonb) $$) ->> 'hint', 'FORBIDDEN', 'un coordinador no crea series');

-- Vista previa (D-14, D-16) -------------------------------------------------------------------------

select tests_0100b.as_user('test-db0100b-admin@example.com');
-- Lunes y miércoles de enero de 2199 (el 1/1 es martes): lunes 7, 14, 21, 28; miércoles 2, 9, 16, 23, 30.
insert into r values ('p1', public.preview_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1, 3]::smallint[]));
insert into r values ('p2', public.preview_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1, 3]::smallint[], null, null, false));
insert into r values ('p3', public.preview_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1]::smallint[], array[2]::smallint[]));
insert into r values ('p4', public.preview_agenda_series('days', null, null, null, null, array['2199-02-10', '2199-02-03', '2199-02-10']::date[]));
insert into r values ('p5', public.preview_agenda_series('weekly', '2199-01-01', null, array[1]::smallint[]));
set local role postgres;

select is((select (v ->> 'count')::int from r where k = 'p1'), 9, 'lunes y miércoles de enero: 9 fechas');
select is((select (v #>> '{dates,0,date}') from r where k = 'p1'), '2199-01-02', 'la primera es el miércoles 2');
select is((select count(*)::int from r, jsonb_array_elements(r.v -> 'dates') d where r.k = 'p1' and (d ->> 'is_holiday')::boolean), 1, 'el feriado no se saltea y se marca');
select is((select (v ->> 'count')::int from r where k = 'p2'), 8, 'con «Incluir feriados» destildado se saltea el feriado');
select is((select v #>> '{holidays_skipped,0,name}' from r where k = 'p2'), 'Feriado de prueba 0100', 'y se informa cuál');
select is((select (v ->> 'count')::int from r where k = 'p3'), 1, 'solo la segunda semana del mes: el lunes 14');
select is((select (v ->> 'count')::int from r where k = 'p4'), 2, 'días sueltos: sin repetidos');
select is((select (v ->> 'open_ended')::boolean from r where k = 'p5'), true, 'sin fecha de fin');
select ok((select (v ->> 'count')::int between 600 and 700 from r where k = 'p5') is not true, 'sin fin, la vista previa no pasa de los 12 meses');

select tests_0100b.as_user('test-db0100b-admin@example.com');
select is(tests_0100b.err($$ select public.preview_agenda_series('weekly', '2199-01-01', '2199-01-01', array[1]::smallint[], array[9]::smallint[]) $$) ->> 'hint', 'INVALID_WEEKS_OF_MONTH', 'semanas del mes inválidas');
select is(tests_0100b.err($$ select public.preview_agenda_series('weekly', '2199-01-01', '2199-01-31', array[8]::smallint[]) $$) ->> 'hint', 'INVALID_WEEKDAYS', 'días de la semana inválidos');
select is(tests_0100b.err($$ select public.preview_agenda_series('weekly', '2199-02-01', '2199-01-01', array[1]::smallint[]) $$) ->> 'hint', 'SERIES_RANGE_INVALID', 'hasta anterior a desde');
select is(tests_0100b.err($$ select public.preview_agenda_series('weekly', '2199-01-01', '2201-02-01', array[1]::smallint[]) $$) ->> 'hint', 'SERIES_RANGE_TOO_LONG', 'con fin, hasta 24 meses');
select is(tests_0100b.err($$ select public.preview_agenda_series('weekly', '2199-01-01', '2200-12-31', array[0,1,2,3,4,5,6]::smallint[]) $$) ->> 'hint', 'SERIES_TOO_MANY', 'tope de 400 fechas');
select is(tests_0100b.err($$ select public.preview_agenda_series('mensual', '2199-01-01') $$) ->> 'hint', 'INVALID_SERIES_MODE', 'modo inválido');
select is(tests_0100b.err($$ select public.preview_agenda_series('days', null, null, null, null, array[]::date[]) $$) ->> 'hint', 'INVALID_DATES', 'sin días marcados');

-- Alta desde cero (D-12, D-13) ---------------------------------------------------------------------------

select tests_0100b.as_user('test-db0100b-admin@example.com');
select is(tests_0100b.err($$ select public.create_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1]::smallint[], null, null, true, '{}'::jsonb) $$) ->> 'hint', 'EMPTY_AGENDA_ITEM', 'el evento necesita al menos un dato');
select is(tests_0100b.err($$ select public.create_agenda_series('weekly', '2199-01-02', '2199-01-03', array[0]::smallint[], null, null, true, '{"work_type":"x"}'::jsonb) $$) ->> 'hint', 'SERIES_EMPTY', 'ninguna fecha cumple');
select is(tests_0100b.err($$ select public.create_agenda_series('weekly', '2199-01-01', '2199-01-31', array[1]::smallint[], null, null, true, '{"work_type":"x"}'::jsonb, null, null, null, array['f100b000-0000-0000-0000-0000000000a1']::uuid[]) $$) ->> 'hint', 'AGENDA_SHARE_INVALID_RECIPIENT', 'solo se comparte con dueños o administradores');
insert into r values ('c1', public.create_agenda_series(
  'weekly', '2199-01-01', '2199-01-31', array[1]::smallint[], null, null, false,
  '{"work_type":"Limpieza profunda","place":"Sede Central"}'::jsonb, 2::smallint, 4::smallint, null,
  array['f100b000-0000-0000-0000-000000000083']::uuid[]));
set local role postgres;

select is((select (v ->> 'count')::int from r where k = 'c1'), 3, 'lunes de enero sin el feriado: 14, 21 y 28');
select is((select count(*)::int from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1')), 3, 'tres eventos creados');
select ok((select bool_and(kind = 'evento' and month = '2199-01-01' and owner_id = 'f100b000-0000-0000-0000-000000000082' and work_type = 'Limpieza profunda' and border_color = 2 and fill_color = 4)
           from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1')), 'cada repetición es un evento propio con sus campos y colores');
select is((select count(*)::int from public.agenda_item_shares s join public.agenda_items i on i.id = s.item_id
           where i.series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and s.profile_id = 'f100b000-0000-0000-0000-000000000083'), 3, 'las repeticiones se comparten con los destinatarios (D-17)');
select is((select count(*)::int from public.shifts where created_at > now() - interval '1 minute' and shift_date between '2199-01-01' and '2199-01-31'), 0, 'no crea turnos (D-12)');

-- Lectura (RLS del autor y los destinatarios) ------------------------------------------------------------------

select tests_0100b.as_user('test-db0100b-admin2@example.com');
select is((select count(*)::int from public.get_agenda_month('2199-01-15') where series_id is not null), 3, 'la destinataria ve las repeticiones en el mes');
select is(public.get_agenda_series((select (v ->> 'series_id')::uuid from public.agenda_items i, r where i.series_id = (r.v ->> 'series_id')::uuid and r.k = 'c1' limit 1)) ->> 'mode', 'weekly', 'y puede leer el resumen de la serie');
select tests_0100b.as_user('test-db0100b-owner@example.com');
select is((select count(*)::int from public.get_agenda_month('2199-01-15') where series_id is not null), 0, 'quien no es autor ni destinatario no ve nada');
select is(tests_0100b.err(format($$ select public.get_agenda_series(%L) $$, (select v ->> 'series_id' from r where k = 'c1'))) ->> 'hint', 'AGENDA_SERIES_NOT_FOUND', 'ni el resumen de la serie');
select is(tests_0100b.err(format($$ select public.delete_agenda_series_from(%L) $$, (select id from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') order by day limit 1))) ->> 'hint', 'AGENDA_ITEM_NOT_FOUND', 'ni borrar las repeticiones ajenas');

-- Editar «este y los siguientes» (D-15) ---------------------------------------------------------------------------

select tests_0100b.as_user('test-db0100b-admin@example.com');
-- Se resuelve la repetición del 21: esa no se toca al editar desde la del 14.
select public.set_agenda_item_status((select id from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-21'), 'done');
insert into r values ('u1', public.update_agenda_series_from(
  (select id from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-14'),
  '{"work_type":"Limpieza de vidrios"}'::jsonb, 1::smallint, 3::smallint));
set local role postgres;

select is((select (v ->> 'updated')::int from r where k = 'u1'), 2, 'se editan el elegido y el siguiente pendiente');
select is((select work_type from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-21'), 'Limpieza profunda', 'la resuelta no se toca');
select is((select work_type from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-28'), 'Limpieza de vidrios', 'la siguiente pendiente sí');
select is((select template ->> 'work_type' from public.agenda_series where id = (select (v ->> 'series_id')::uuid from r where k = 'c1')), 'Limpieza de vidrios', 'y la serie queda con los datos nuevos para lo que se genere después');
select is((select (v ->> 'skipped')::int from r where k = 'u1'), 1, 'se informa cuántas no se tocaron');

select tests_0100b.as_user('test-db0100b-admin2@example.com');
select is(tests_0100b.err(format($$ select public.update_agenda_series_from(%L, '{"work_type":"Cambio ajeno"}'::jsonb) $$, (select id from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-28'))) is null, 'true', 'una destinataria también puede editar «este y los siguientes» de lo que le compartieron');
set local role postgres;
select is((select count(*)::int from public.agenda_series where template ->> 'work_type' = 'Cambio ajeno'), 0, 'pero no cambia la regla de la serie (solo el autor)');
select tests_0100b.as_user('test-db0100b-admin2@example.com');
select is(tests_0100b.err($$ select public.update_agenda_series_from('00000000-0000-0000-0000-000000000000', '{"work_type":"x"}'::jsonb) $$) ->> 'hint', 'AGENDA_ITEM_NOT_FOUND', 'elemento inexistente');

-- Eliminar «este y los siguientes» (D-15) ----------------------------------------------------------------------------

select is(tests_0100b.err(format($$ select public.delete_agenda_series_from(%L) $$, (select id from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-14'))) ->> 'hint', 'FORBIDDEN', 'una destinataria no elimina la serie');
select tests_0100b.as_user('test-db0100b-admin@example.com');
insert into r values ('d1', public.delete_agenda_series_from(
  (select id from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1') and day = '2199-01-14')));
set local role postgres;

select is((select (v ->> 'deleted')::int from r where k = 'd1'), 2, 'se borran el elegido y el pendiente posterior');
select is((select (v ->> 'kept')::int from r where k = 'd1'), 1, 'la resuelta posterior se conserva');
select is((select count(*)::int from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c1')), 1, 'queda solo la resuelta');
select is((select ends_on from public.agenda_series where id = (select (v ->> 'series_id')::uuid from r where k = 'c1')), '2199-01-13'::date, 'la serie queda cortada el día anterior');

-- A partir de un evento existente (D-13, D-17) -------------------------------------------------------------------------

insert into public.agenda_items (id, kind, month, day, position, work_type, owner_id, created_by, border_color) values
  ('f100b000-0000-0000-0000-000000000501', 'evento', '2199-03-01', '2199-03-04', 0, 'Visita técnica', 'f100b000-0000-0000-0000-000000000082', 'f100b000-0000-0000-0000-000000000082', 6);
insert into public.agenda_item_shares (item_id, profile_id, shared_by) values
  ('f100b000-0000-0000-0000-000000000501', 'f100b000-0000-0000-0000-000000000083', 'f100b000-0000-0000-0000-000000000082');

select tests_0100b.as_user('test-db0100b-admin2@example.com');
select is(tests_0100b.err($$ select public.create_agenda_series('weekly', null, '2199-03-31', array[1]::smallint[], null, null, true, null, null, null, 'f100b000-0000-0000-0000-000000000501') $$) ->> 'hint', 'FORBIDDEN', 'solo el autor repite un evento existente');
select tests_0100b.as_user('test-db0100b-admin@example.com');
insert into r values ('c2', public.create_agenda_series(
  'weekly', null, '2199-03-25', array[1]::smallint[], null, null, true, null, null, null, 'f100b000-0000-0000-0000-000000000501'));
set local role postgres;

select is((select (v ->> 'count')::int from r where k = 'c2'), 3, 'lunes 11, 18 y 25 (el existente no se duplica)');
select is((select series_id from public.agenda_items where id = 'f100b000-0000-0000-0000-000000000501'), (select (v ->> 'series_id')::uuid from r where k = 'c2'), 'el evento existente queda en la serie');
select is((select count(*)::int from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c2') and work_type = 'Visita técnica' and border_color = 6), 4, 'las repeticiones heredan campos y colores');
select is((select count(*)::int from public.agenda_item_shares s join public.agenda_items i on i.id = s.item_id
           where i.series_id = (select (v ->> 'series_id')::uuid from r where k = 'c2') and s.profile_id = 'f100b000-0000-0000-0000-000000000083' and i.id <> 'f100b000-0000-0000-0000-000000000501'), 3, 'y los destinatarios del evento (D-17)');
select tests_0100b.as_user('test-db0100b-admin@example.com');
select is(tests_0100b.err($$ select public.create_agenda_series('weekly', null, '2199-03-31', array[1]::smallint[], null, null, true, null, null, null, 'f100b000-0000-0000-0000-000000000501') $$) ->> 'hint', 'AGENDA_ITEM_ALREADY_REPEATED', 'un evento no se repite dos veces');
set local role postgres;

-- Tarea diaria (D-14) ---------------------------------------------------------------------------------------------------

-- Serie sin fin: lunes desde 2199-01-01, con una repetición borrada a mano.
select tests_0100b.as_user('test-db0100b-admin@example.com');
insert into r values ('c3', public.create_agenda_series(
  'weekly', app.today(), null, array[1]::smallint[], null, null, true, '{"work_type":"Sin fin"}'::jsonb));
set local role postgres;

select is((select (v ->> 'open_ended')::boolean from r where k = 'c3'), true, 'serie sin fin');
select ok((select (v ->> 'count')::int from r where k = 'c3') >= 52, 'se cargan los próximos 12 meses (al menos 52 lunes)');
select ok((select generated_until >= app.today() + 360 from public.agenda_series where id = (select (v ->> 'series_id')::uuid from r where k = 'c3')), 'generated_until llega al horizonte de 12 meses');

-- Con p_today en 2199: la serie nació hoy (año actual), así que se la mueve al pasado para probar la extensión.
update public.agenda_series
set starts_on = '2199-01-01', generated_until = '2199-01-31'
where id = (select (v ->> 'series_id')::uuid from r where k = 'c3');
delete from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c3');
insert into public.agenda_items (kind, month, day, position, work_type, owner_id, created_by, series_id)
select 'evento', date_trunc('month', d)::date, d, 0, 'Sin fin', 'f100b000-0000-0000-0000-000000000082', 'f100b000-0000-0000-0000-000000000082', (select (v ->> 'series_id')::uuid from r where k = 'c3')
from generate_series('2199-01-01'::date, '2199-01-31'::date, interval '1 day') d where extract(dow from d) = 1 and d <> '2199-01-14';

select is(app.extend_agenda_series('2199-01-01'), 48, 'la tarea agrega las fechas hasta 12 meses después (lunes de febrero de 2199 a 2200-01-01, sin recrear el 14/1)');
select is(app.extend_agenda_series('2199-01-01'), 0, 'es idempotente');
select is((select count(*)::int from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c3') and day = '2199-01-14'), 0, 'no recrea la fecha borrada a mano');
select is((select max(day) from public.agenda_items where series_id = (select (v ->> 'series_id')::uuid from r where k = 'c3')), '2199-12-30'::date, 'carga hasta el último lunes dentro de los 12 meses');
select is(app.extend_agenda_series('2199-01-31'), 4, 'al día siguiente suma las fechas nuevas del horizonte');

-- Una serie cortada no se extiende.
update public.agenda_series set ends_on = '2199-02-01' where id = (select (v ->> 'series_id')::uuid from r where k = 'c3');
select is(app.extend_agenda_series('2199-06-01'), 0, 'la serie cortada (con fin) no se extiende');

select * from finish();

rollback;
