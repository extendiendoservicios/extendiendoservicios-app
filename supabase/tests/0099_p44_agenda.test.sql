-- pgTAP de la migración 0099_p44_observaciones_14_dic.sql (P44.1), primera parte: Agenda.
--   Estructura y restricciones (estado, fechas y horario de la nota), los tres estados con
--   set_agenda_item_status (sin tocar colores, resolved y resolved_at sincronizados), el envoltorio
--   set_agenda_item_resolved, save_agenda_item con fechas y horario, get_agenda_month (notas cuyo
--   rango toca el mes), duplicar, vincular cliente, permisos por rol y Realtime.
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f99a0000-...'. Las fechas son fijas (año 2199): nada depende de la hora.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0099a;
grant usage on schema tests_0099a to authenticated, anon;

create or replace function tests_0099a.as_user(p_email text)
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
    raise exception 'tests_0099a.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0099a.as_user(text) to authenticated, anon;

-- Corre una sentencia y devuelve el hint del error (o el SQLSTATE si no trae), null si anduvo.
create or replace function tests_0099a.err(p_sql text)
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

grant execute on function tests_0099a.err(text) to authenticated, anon;

-- Cuerpos de las notas que devuelve get_agenda_month para un mes, ordenados.
create or replace function tests_0099a.month_bodies(p_month date)
returns text
language sql
stable
as $$
  select coalesce(string_agg(coalesce(m.body, m.work_type, m.place_name), ',' order by coalesce(m.body, m.work_type, m.place_name)), '')
  from public.get_agenda_month(p_month) m
$$;

grant execute on function tests_0099a.month_bodies(date) to authenticated, anon;

create table tests_0099a.res (k text primary key, r jsonb);
grant select, insert on tests_0099a.res to authenticated;

select plan(65);

-- Fixtures -------------------------------------------------------------------------------------
-- O dueña, A y B administradores, E empleada.

insert into public.clients (id, legal_name, trade_name, status, calendar_color) values
  ('f99a0000-0000-0000-0000-000000000001', 'Cliente 0099 SA', 'Cliente 0099', 'active', 2);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f99a0000-0000-0000-0000-000000000081', 'test-db0099a-owner@example.com', jsonb_build_object('first_name', 'Olga', 'last_name', 'Dueña')),
  ('f99a0000-0000-0000-0000-000000000082', 'test-db0099a-a@example.com', jsonb_build_object('first_name', 'Ana', 'last_name', 'Admin')),
  ('f99a0000-0000-0000-0000-000000000083', 'test-db0099a-b@example.com', jsonb_build_object('first_name', 'Beto', 'last_name', 'Admin')),
  ('f99a0000-0000-0000-0000-0000000000a1', 'test-db0099a-e@example.com', jsonb_build_object('first_name', 'Elena', 'last_name', 'Empleada'));

insert into public.user_roles (profile_id, role) values
  ('f99a0000-0000-0000-0000-000000000081', 'owner'),
  ('f99a0000-0000-0000-0000-000000000082', 'admin'),
  ('f99a0000-0000-0000-0000-000000000083', 'admin'),
  ('f99a0000-0000-0000-0000-0000000000a1', 'employee');

insert into public.employees (profile_id, dni, status) values
  ('f99a0000-0000-0000-0000-0000000000a1', '99900101', 'active');

-- Estructura -----------------------------------------------------------------------------------

select has_column('public', 'agenda_items', 'status', 'agenda_items.status existe');
select has_column('public', 'agenda_items', 'remind_from', 'agenda_items.remind_from existe');
select has_column('public', 'agenda_items', 'remind_to', 'agenda_items.remind_to existe');
select has_column('public', 'agenda_items', 'time_from', 'agenda_items.time_from existe');
select has_column('public', 'agenda_items', 'time_to', 'agenda_items.time_to existe');
select col_not_null('public', 'agenda_items', 'status', 'status es not null');
select col_default_is('public', 'agenda_items', 'status', 'pending', 'status arranca pendiente');
select has_function('public', 'set_agenda_item_status', array['uuid', 'text'], 'existe set_agenda_item_status');
select has_function('public', 'get_agenda_month', array['date'], 'existe get_agenda_month');
select ok(
  not has_function_privilege('anon', 'public.set_agenda_item_status(uuid, text)', 'execute')
    and has_function_privilege('authenticated', 'public.set_agenda_item_status(uuid, text)', 'execute')
    and not has_function_privilege('anon', 'public.get_agenda_month(date)', 'execute')
    and has_function_privilege('authenticated', 'public.get_agenda_month(date)', 'execute'),
  'grants: anon sin acceso; authenticated ejecuta'
);
select ok(
  exists (select 1 from pg_publication_tables
          where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'agenda_items'),
  'agenda_items sigue en la publicación supabase_realtime (0097)'
);
select ok(
  (select count(*) from information_schema.columns
    where table_schema = 'public' and table_name = 'v_agenda_items'
      and column_name in ('status', 'remind_from', 'remind_to', 'time_from', 'time_to')) = 5,
  'v_agenda_items expone el estado, las fechas y el horario'
);

-- Restricciones (como postgres, sin pasar por las RPC) -----------------------------------------

select throws_ok(
  $$insert into public.agenda_items (kind, month, body, owner_id, status)
    values ('nota', '2199-01-01', 'x', 'f99a0000-0000-0000-0000-000000000081', 'otro')$$,
  '23514', null, 'el estado tiene que ser pending, done o cancelled'
);
select throws_ok(
  $$insert into public.agenda_items (kind, month, body, owner_id, remind_from, remind_to)
    values ('nota', '2199-01-01', 'x', 'f99a0000-0000-0000-0000-000000000081', '2199-01-20', '2199-01-19')$$,
  '23514', null, 'remind_to no puede ser anterior a remind_from'
);
select throws_ok(
  $$insert into public.agenda_items (kind, month, body, owner_id, remind_to)
    values ('nota', '2199-01-01', 'x', 'f99a0000-0000-0000-0000-000000000081', '2199-01-20')$$,
  '23514', null, 'remind_to exige remind_from'
);
select throws_ok(
  $$insert into public.agenda_items (kind, month, body, owner_id, time_from, time_to)
    values ('nota', '2199-01-01', 'x', 'f99a0000-0000-0000-0000-000000000081', '10:00', '10:00')$$,
  '23514', null, 'time_to tiene que ser posterior a time_from'
);
select throws_ok(
  $$insert into public.agenda_items (kind, month, body, owner_id, time_to)
    values ('nota', '2199-01-01', 'x', 'f99a0000-0000-0000-0000-000000000081', '10:00')$$,
  '23514', null, 'time_to exige time_from'
);
select throws_ok(
  $$insert into public.agenda_items (kind, month, day, work_type, owner_id, remind_from)
    values ('evento', '2199-01-01', '2199-01-05', 'x', 'f99a0000-0000-0000-0000-000000000081', '2199-01-05')$$,
  '23514', null, 'las fechas y el horario son solo de las notas'
);
select throws_ok(
  $$insert into public.agenda_items (kind, month, body, owner_id, fill_color)
    values ('nota', '2199-01-01', 'x', 'f99a0000-0000-0000-0000-000000000081', 20)$$,
  '23514', null, 'el relleno 20 (verde resuelto) ya no existe'
);

-- Trigger: resolved y resolved_at siguen a status.
insert into public.agenda_items (id, kind, month, body, owner_id, status)
values ('f99a0000-0000-0000-0000-0000000000d1', 'nota', '2199-01-01', 'directa', 'f99a0000-0000-0000-0000-000000000081', 'done');
select ok(
  (select resolved and resolved_at is not null from public.agenda_items where id = 'f99a0000-0000-0000-0000-0000000000d1'),
  'el trigger deriva resolved y resolved_at de status = done al insertar'
);
update public.agenda_items set status = 'cancelled' where id = 'f99a0000-0000-0000-0000-0000000000d1';
select ok(
  (select not resolved and resolved_at is not null from public.agenda_items where id = 'f99a0000-0000-0000-0000-0000000000d1'),
  'cancelado: resolved es false y resolved_at queda con la marca'
);
update public.agenda_items set status = 'pending' where id = 'f99a0000-0000-0000-0000-0000000000d1';
select ok(
  (select not resolved and resolved_at is null from public.agenda_items where id = 'f99a0000-0000-0000-0000-0000000000d1'),
  'pendiente: resolved false y sin resolved_at'
);
delete from public.agenda_items where id = 'f99a0000-0000-0000-0000-0000000000d1';

-- save_agenda_item con fechas y horario --------------------------------------------------------

select tests_0099a.as_user('test-db0099a-owner@example.com');

insert into tests_0099a.res (k, r)
select 'n1', to_jsonb(i) from public.save_agenda_item(
  null, 'nota', '2199-02-01', null, null, null,
  jsonb_build_object('body', 'N1', 'remind_from', '2199-01-20', 'remind_to', '2199-03-05', 'time_from', '09:00', 'time_to', '11:00'),
  3::smallint, 5::smallint) i;
select is((select r ->> 'month' from tests_0099a.res where k = 'n1'), '2199-01-01', 'con «desde», el mes de la nota es el de esa fecha');
select is((select r ->> 'remind_from' from tests_0099a.res where k = 'n1'), '2199-01-20', 'guarda remind_from');
select is((select r ->> 'remind_to' from tests_0099a.res where k = 'n1'), '2199-03-05', 'guarda remind_to');
select is((select r ->> 'time_from' from tests_0099a.res where k = 'n1'), '09:00:00', 'guarda time_from');
select is((select r ->> 'time_to' from tests_0099a.res where k = 'n1'), '11:00:00', 'guarda time_to');
select is((select r ->> 'status' from tests_0099a.res where k = 'n1'), 'pending', 'la nota nueva está pendiente');

insert into tests_0099a.res (k, r)
select 'n2', to_jsonb(i) from public.save_agenda_item(
  null, 'nota', '2199-02-01', null, null, null,
  jsonb_build_object('body', 'N2', 'remind_from', '2199-02-10'), null, null) i;
insert into tests_0099a.res (k, r)
select 'n3', to_jsonb(i) from public.save_agenda_item(
  null, 'nota', '2199-02-01', null, null, null, jsonb_build_object('body', 'N3'), null, null) i;
insert into tests_0099a.res (k, r)
select 'n4', to_jsonb(i) from public.save_agenda_item(
  null, 'nota', '2199-01-01', null, null, null,
  jsonb_build_object('body', 'N4', 'remind_from', '2199-01-05', 'remind_to', '2199-01-06', 'time_from', '08:30'), null, null) i;
insert into tests_0099a.res (k, r)
select 'ev', to_jsonb(i) from public.save_agenda_item(
  null, 'evento', null, '2199-02-12', null, null,
  jsonb_build_object('work_type', 'EV', 'remind_from', '2199-02-12', 'time_from', '10:00'), 4::smallint, 6::smallint) i;
select ok(
  (select r ->> 'remind_from' is null and r ->> 'time_from' is null from tests_0099a.res where k = 'ev'),
  'un evento ignora las fechas y el horario de la nota'
);
select is((select r ->> 'time_to' from tests_0099a.res where k = 'n4'), null, 'se puede cargar solo el «de» del horario');

select is(tests_0099a.err($$select public.save_agenda_item(null, 'nota', '2199-02-01', null, null, null, '{"body":"x","remind_from":"2199-02-10","remind_to":"2199-02-09"}'::jsonb, null, null)$$),
  'INVALID_DATE_RANGE', 'hasta anterior a desde: INVALID_DATE_RANGE');
select is(tests_0099a.err($$select public.save_agenda_item(null, 'nota', '2199-02-01', null, null, null, '{"body":"x","remind_to":"2199-02-09"}'::jsonb, null, null)$$),
  'INVALID_DATE_RANGE', 'hasta sin desde: INVALID_DATE_RANGE');
select is(tests_0099a.err($$select public.save_agenda_item(null, 'nota', '2199-02-01', null, null, null, '{"body":"x","time_from":"10:00","time_to":"09:00"}'::jsonb, null, null)$$),
  'INVALID_TIME_RANGE', 'hora de fin anterior al inicio: INVALID_TIME_RANGE');
select is(tests_0099a.err($$select public.save_agenda_item(null, 'nota', '2199-02-01', null, null, null, '{"body":"x","time_to":"09:00"}'::jsonb, null, null)$$),
  'INVALID_TIME_RANGE', 'fin sin inicio: INVALID_TIME_RANGE');
select is(tests_0099a.err($$select public.save_agenda_item(null, 'nota', '2199-02-01', null, null, null, '{"body":"x","remind_from":"no es fecha"}'::jsonb, null, null)$$),
  'INVALID_DATE', 'fecha ilegible: INVALID_DATE');
select is(tests_0099a.err($$select public.save_agenda_item(null, 'nota', '2199-02-01', null, null, null, '{"body":"x"}'::jsonb, null, 20::smallint)$$),
  'INVALID_COLOR', 'el relleno 20 ya no es válido: INVALID_COLOR');

-- get_agenda_month -----------------------------------------------------------------------------
-- N1: 20 ene a 5 mar; N2: desde el 10 feb sin «hasta»; N3: sin fecha, de feb; N4: 5 a 6 ene; EV: evento de feb.

select is(tests_0099a.month_bodies('2199-01-17'), 'N1,N4', 'enero: las notas cuyo rango toca enero');
select is(tests_0099a.month_bodies('2199-02-01'), 'EV,N1,N2,N3', 'febrero: evento, nota sin fecha y las de rango');
select is(tests_0099a.month_bodies('2199-03-31'), 'N1,N2', 'marzo: N1 (hasta el 5) y N2 (sin «hasta»)');
select is(tests_0099a.month_bodies('2199-04-01'), 'N2', 'abril: solo la nota sin «hasta», que sigue pendiente');
select is(tests_0099a.month_bodies('2198-12-01'), '', 'diciembre anterior: nada');
select is((select count(*)::int from public.get_agenda_month(null)), 0, 'mes nulo: cero filas');

-- Estados: no tocan colores --------------------------------------------------------------------

insert into tests_0099a.res (k, r)
select 'n2_done', to_jsonb(i) from public.set_agenda_item_status((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n2'), 'done') i;
select ok(
  (select r ->> 'status' = 'done' and (r ->> 'resolved')::boolean and r ->> 'resolved_at' is not null from tests_0099a.res where k = 'n2_done'),
  'resuelto: status done, resolved true y resolved_at con la marca'
);
select is(tests_0099a.month_bodies('2199-04-01'), '', 'una nota resuelta sin «hasta» deja de aparecer pasado el mes en que se resolvió');
select is(tests_0099a.month_bodies('2199-02-01'), 'EV,N1,N2,N3', 'la resuelta sigue en el mes de su rango');

insert into tests_0099a.res (k, r)
select 'n1_done', to_jsonb(i) from public.set_agenda_item_status((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n1'), 'done') i;
select ok(
  (select r ->> 'fill_color' = '5' and r ->> 'border_color' = '3' and r ->> 'fill_before_resolved' is null from tests_0099a.res where k = 'n1_done'),
  'resolver no cambia los colores'
);

insert into tests_0099a.res (k, r)
select 'n1_cancel', to_jsonb(i) from public.set_agenda_item_status((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n1'), 'cancelled') i;
select ok(
  (select r ->> 'status' = 'cancelled' and not (r ->> 'resolved')::boolean and r ->> 'resolved_at' is not null and r ->> 'fill_color' = '5'
   from tests_0099a.res where k = 'n1_cancel'),
  'cancelado: resolved false, resolved_at con la marca y colores intactos'
);

insert into tests_0099a.res (k, r)
select 'n1_pend', to_jsonb(i) from public.set_agenda_item_status((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n1'), 'pending') i;
select ok(
  (select r ->> 'status' = 'pending' and not (r ->> 'resolved')::boolean and r ->> 'resolved_at' is null from tests_0099a.res where k = 'n1_pend'),
  'volver a pendiente limpia resolved_at'
);

insert into tests_0099a.res (k, r)
select 'ev_cancel', to_jsonb(i) from public.set_agenda_item_status((select (r ->> 'id')::uuid from tests_0099a.res where k = 'ev'), 'cancelled') i;
select is((select r ->> 'status' from tests_0099a.res where k = 'ev_cancel'), 'cancelled', 'también se cancelan los eventos');

select is(tests_0099a.err(format($e$select public.set_agenda_item_status(%L, 'terminado')$e$, (select r ->> 'id' from tests_0099a.res where k = 'n1'))),
  'INVALID_STATUS', 'estado inválido: INVALID_STATUS');
select is(tests_0099a.err(format($e$select public.set_agenda_item_status(%L, null)$e$, (select r ->> 'id' from tests_0099a.res where k = 'n1'))),
  'INVALID_STATUS', 'estado nulo: INVALID_STATUS');
select is(tests_0099a.err($e$select public.set_agenda_item_status(gen_random_uuid(), 'done')$e$),
  'AGENDA_ITEM_NOT_FOUND', 'elemento inexistente: AGENDA_ITEM_NOT_FOUND');

-- Envoltorio set_agenda_item_resolved ----------------------------------------------------------

insert into tests_0099a.res (k, r)
select 'w_true', to_jsonb(i) from public.set_agenda_item_resolved((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n1'), true) i;
select ok(
  (select r ->> 'status' = 'done' and r ->> 'fill_color' = '5' from tests_0099a.res where k = 'w_true'),
  'set_agenda_item_resolved(true) deja done sin tocar colores'
);
insert into tests_0099a.res (k, r)
select 'w_false', to_jsonb(i) from public.set_agenda_item_resolved((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n1'), false) i;
select is((select r ->> 'status' from tests_0099a.res where k = 'w_false'), 'pending', 'set_agenda_item_resolved(false) vuelve a pendiente');
insert into tests_0099a.res (k, r)
select 'w_false2', to_jsonb(i) from public.set_agenda_item_resolved((select (r ->> 'id')::uuid from tests_0099a.res where k = 'ev'), false) i;
select is((select r ->> 'status' from tests_0099a.res where k = 'w_false2'), 'cancelled', 'set_agenda_item_resolved(false) no descancela un cancelado');

-- Vincular cliente y duplicar ------------------------------------------------------------------

insert into tests_0099a.res (k, r)
select 'nuevo', to_jsonb(i) from public.save_agenda_item(
  null, 'nuevo', '2199-02-01', null, 2::smallint, null, jsonb_build_object('place_name', 'Lugar 0099'), 4::smallint, 7::smallint) i;
insert into tests_0099a.res (k, r)
select 'vinculado', to_jsonb(i) from public.mark_agenda_item_client(
  (select (r ->> 'id')::uuid from tests_0099a.res where k = 'nuevo'), 'f99a0000-0000-0000-0000-000000000001') i;
select ok(
  (select r ->> 'status' = 'done' and (r ->> 'resolved')::boolean and r ->> 'fill_color' = '7'
   from tests_0099a.res where k = 'vinculado'),
  'mark_agenda_item_client: vincula, resuelve (done) y conserva el relleno'
);

insert into tests_0099a.res (k, r)
select 'dup', to_jsonb(i) from public.duplicate_agenda_item_to_next_month((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n1')) i;
select ok(
  (select r ->> 'status' = 'pending' and r ->> 'remind_from' is null and r ->> 'remind_to' is null
          and r ->> 'time_from' = '09:00:00' and r ->> 'fill_color' = '5' and r ->> 'month' = '2199-02-01'
   from tests_0099a.res where k = 'dup'),
  'duplicar una nota: sale pendiente, con el horario y los colores, sin las fechas'
);
insert into tests_0099a.res (k, r)
select 'dup_done', to_jsonb(i) from public.duplicate_agenda_item_to_next_month((select (r ->> 'id')::uuid from tests_0099a.res where k = 'vinculado')) i;
select ok(
  (select r ->> 'status' = 'pending' and r ->> 'fill_color' = '7' and not (r ->> 'resolved')::boolean from tests_0099a.res where k = 'dup_done'),
  'duplicar un resuelto: la copia sale pendiente y con el mismo relleno'
);

-- Editar no cambia el estado -------------------------------------------------------------------

insert into tests_0099a.res (k, r)
select 'edit', to_jsonb(i) from public.save_agenda_item(
  (select (r ->> 'id')::uuid from tests_0099a.res where k = 'vinculado'), null, '2199-02-01', null, 2::smallint, null,
  jsonb_build_object('place_name', 'Lugar 0099 editado'), 4::smallint, 8::smallint) i;
select is((select r ->> 'status' from tests_0099a.res where k = 'edit'), 'done', 'editar un elemento no cambia su estado');

-- Permisos por rol -----------------------------------------------------------------------------

select tests_0099a.as_user('test-db0099a-b@example.com');
select is(tests_0099a.err(format($e$select public.set_agenda_item_status(%L, 'done')$e$, (select r ->> 'id' from tests_0099a.res where k = 'n3'))),
  'AGENDA_ITEM_NOT_FOUND', 'otro administrador no ve ni cambia lo ajeno');
select is((select count(*)::int from public.get_agenda_month('2199-02-01')), 0, 'otro administrador: get_agenda_month no trae lo ajeno');

select tests_0099a.as_user('test-db0099a-owner@example.com');
select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n3'), array['f99a0000-0000-0000-0000-000000000083'::uuid]);

select tests_0099a.as_user('test-db0099a-b@example.com');
select is(tests_0099a.month_bodies('2199-02-01'), 'N3', 'el destinatario ve en get_agenda_month lo que le compartieron');
insert into tests_0099a.res (k, r)
select 'b_cancel', to_jsonb(i) from public.set_agenda_item_status((select (r ->> 'id')::uuid from tests_0099a.res where k = 'n3'), 'cancelled') i;
select is((select r ->> 'status' from tests_0099a.res where k = 'b_cancel'), 'cancelled', 'el destinatario cambia el estado de lo compartido');

select tests_0099a.as_user('test-db0099a-e@example.com');
select is(tests_0099a.err(format($e$select public.set_agenda_item_status(%L, 'done')$e$, (select r ->> 'id' from tests_0099a.res where k = 'n3'))),
  'FORBIDDEN', 'una empleada no cambia estados: FORBIDDEN');
select is((select count(*)::int from public.get_agenda_month('2199-02-01')), 0, 'una empleada no lee la Agenda');

select * from finish();

rollback;
