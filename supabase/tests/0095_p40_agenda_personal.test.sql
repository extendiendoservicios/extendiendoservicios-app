-- pgTAP de la migración 0095_p40_agenda_personal.sql (P40.1): Agenda personal y compartida.
--   Estructura, RLS, privacidad entre dos administradores y un dueño, compartir (ver, editar y
--   resolver del destinatario), eliminar solo del autor, «quitar de mi pizarra», cascada,
--   destinatarios inválidos, duplicar sin compartir, lista de empleados compartida y backfill.
--
-- Convención (ver supabase/tests/README.md): transacción que termina en `rollback`. Prefijo de
-- fixtures propio: 'f95a0000-...'. Las fechas son fijas (año 2195): nada depende de la hora.

begin;

set local role postgres;
set local search_path = public, extensions, app, pg_temp;

create extension if not exists pgtap with schema extensions;

create schema if not exists tests_0095;
grant usage on schema tests_0095 to authenticated, anon;

create or replace function tests_0095.as_user(p_email text)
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
    raise exception 'tests_0095.as_user: no existe auth.users.email = %', p_email;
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

grant execute on function tests_0095.as_user(text) to authenticated, anon;

-- Corre una sentencia y devuelve {hint, message, state} del error, o null si no falló.
create or replace function tests_0095.err(p_sql text)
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

grant execute on function tests_0095.err(text) to authenticated, anon;

create table tests_0095.res (k text primary key, r jsonb);
grant select, insert on tests_0095.res to authenticated;

select plan(79);

-- Fixtures -------------------------------------------------------------------------------------
-- O dueño, A y B administradores, X administrador inactivo, S coordinador, E empleada.

insert into public.clients (id, legal_name, trade_name, status, calendar_color) values
  ('f95a0000-0000-0000-0000-000000000001', 'Cliente 0095 SA', 'Cliente 0095', 'active', 2);

insert into auth.users (id, email, raw_user_meta_data) values
  ('f95a0000-0000-0000-0000-000000000081', 'test-db0095-owner@example.com', jsonb_build_object('first_name', 'Olga', 'last_name', 'Dueña')),
  ('f95a0000-0000-0000-0000-000000000082', 'test-db0095-a@example.com', jsonb_build_object('first_name', 'Ana', 'last_name', 'Admin')),
  ('f95a0000-0000-0000-0000-000000000083', 'test-db0095-b@example.com', jsonb_build_object('first_name', 'Beto', 'last_name', 'Admin')),
  ('f95a0000-0000-0000-0000-000000000084', 'test-db0095-x@example.com', jsonb_build_object('first_name', 'Xavier', 'last_name', 'Inactivo')),
  ('f95a0000-0000-0000-0000-000000000091', 'test-db0095-sup@example.com', jsonb_build_object('first_name', 'Sofía', 'last_name', 'Supervisora')),
  ('f95a0000-0000-0000-0000-0000000000a1', 'test-db0095-e@example.com', jsonb_build_object('first_name', 'Elena', 'last_name', 'Empleada'));

insert into public.user_roles (profile_id, role) values
  ('f95a0000-0000-0000-0000-000000000081', 'owner'),
  ('f95a0000-0000-0000-0000-000000000082', 'admin'),
  ('f95a0000-0000-0000-0000-000000000083', 'admin'),
  ('f95a0000-0000-0000-0000-000000000084', 'admin'),
  ('f95a0000-0000-0000-0000-000000000091', 'supervisor'),
  ('f95a0000-0000-0000-0000-0000000000a1', 'employee');

insert into public.employees (profile_id, dni, status) values
  ('f95a0000-0000-0000-0000-000000000091', '99505091', 'active'),
  ('f95a0000-0000-0000-0000-0000000000a1', '99505101', 'active');

update public.profiles set is_active = false where id = 'f95a0000-0000-0000-0000-000000000084';

-- Estructura y grants --------------------------------------------------------------------------

select has_table('public', 'agenda_item_shares', 'existe agenda_item_shares');
select col_not_null('public', 'agenda_items', 'owner_id', 'agenda_items.owner_id es not null');
select has_index('public', 'agenda_items', 'agenda_items_owner_month_idx', array['owner_id', 'month'], 'índice (owner_id, month)');
select col_is_pk('public', 'agenda_item_shares', array['item_id', 'profile_id'], 'clave primaria (item_id, profile_id)');
select ok(
  (select relrowsecurity from pg_class where oid = 'public.agenda_item_shares'::regclass),
  'RLS habilitada en agenda_item_shares'
);
select ok(
  not has_table_privilege('anon', 'public.agenda_item_shares', 'select')
    and has_table_privilege('authenticated', 'public.agenda_item_shares', 'select')
    and not has_table_privilege('authenticated', 'public.agenda_item_shares', 'insert')
    and not has_table_privilege('authenticated', 'public.agenda_item_shares', 'update')
    and not has_table_privilege('authenticated', 'public.agenda_item_shares', 'delete'),
  'grants de agenda_item_shares: authenticated solo select, anon nada'
);
select ok(
  (select coalesce('security_invoker=true' = any (reloptions), false) from pg_class where oid = 'public.v_agenda_items'::regclass)
    and has_table_privilege('authenticated', 'public.v_agenda_items', 'select')
    and not has_table_privilege('anon', 'public.v_agenda_items', 'select'),
  'v_agenda_items: security_invoker, authenticated lee, anon no'
);
select ok(
  has_function_privilege('authenticated', 'public.share_agenda_item(uuid, uuid[])', 'execute')
    and has_function_privilege('authenticated', 'public.unshare_agenda_item(uuid, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.share_agenda_item(uuid, uuid[])', 'execute')
    and not has_function_privilege('anon', 'public.unshare_agenda_item(uuid, uuid)', 'execute')
    and not has_function_privilege('anon', 'public.save_agenda_item(uuid, text, date, date, smallint, int, jsonb, smallint, smallint)', 'execute')
    and not has_function_privilege('anon', 'public.delete_agenda_item(uuid)', 'execute'),
  'grants de las RPC: authenticated sí, anon no'
);

-- Cada uno carga lo suyo -----------------------------------------------------------------------

select tests_0095.as_user('test-db0095-owner@example.com');

insert into tests_0095.res (k, r)
select 'o_ev', to_jsonb(i) from public.save_agenda_item(
  null, 'evento', null, '2195-10-12', null, null, '{"work_type": "Reunión del dueño"}'::jsonb, 3::smallint, null) i;
insert into tests_0095.res (k, r)
select 'o_nu', to_jsonb(i) from public.save_agenda_item(
  null, 'nuevo', '2195-10-01', null, 2::smallint, null, '{"place_name": "Edificio del dueño"}'::jsonb, null, null) i;
insert into tests_0095.res (k, r)
select 'o_no', to_jsonb(i) from public.save_agenda_item(
  null, 'nota', '2195-10-01', null, null, null, '{"body": "Nota del dueño"}'::jsonb, null, null) i;

select is((select r ->> 'owner_id' from tests_0095.res where k = 'o_ev'), 'f95a0000-0000-0000-0000-000000000081', 'el alta fija owner_id = quien la hace');

-- Color por empleado: la lista de empleados sigue compartida (AP-03).
select public.set_agenda_employee_color('f95a0000-0000-0000-0000-0000000000a1', 4::smallint, 6::smallint);

select tests_0095.as_user('test-db0095-a@example.com');

insert into tests_0095.res (k, r)
select 'a_no', to_jsonb(i) from public.save_agenda_item(
  null, 'nota', '2195-10-01', null, null, null, '{"body": "Nota de Ana"}'::jsonb, null, null) i;

-- Privacidad -----------------------------------------------------------------------------------

select is((select count(*)::int from public.agenda_items where month = '2195-10-01' or day >= '2195-10-01'), 1, 'A lee solo lo suyo (tabla)');
select is((select count(*)::int from public.v_agenda_items where month = '2195-10-01'), 1, 'A lee solo lo suyo (vista)');
select is((select count(*)::int from public.agenda_item_shares), 0, 'A no ve ninguna invitación');
select is(
  (select count(*)::int from public.agenda_employee_colors where employee_id = 'f95a0000-0000-0000-0000-0000000000a1'), 1,
  'la lista de empleados es compartida: A ve el color que puso el dueño'
);

select is(
  tests_0095.err(format($e$select public.save_agenda_item(%L, 'evento', null, '2195-10-12', null, null, '{"work_type": "Pisado"}'::jsonb, null, null)$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no edita lo del dueño: es como si no existiera'
);
select is(
  tests_0095.err(format($e$select public.set_agenda_item_resolved(%L, true)$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no resuelve lo del dueño'
);
select is(
  tests_0095.err(format($e$select public.duplicate_agenda_item_to_next_month(%L)$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no duplica lo del dueño'
);
select is(
  tests_0095.err(format($e$select public.mark_agenda_item_client(%L, 'f95a0000-0000-0000-0000-000000000001')$e$, (select r ->> 'id' from tests_0095.res where k = 'o_nu'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no vincula clientes en lo del dueño'
);
select is(
  tests_0095.err(format($e$select public.delete_agenda_item(%L)$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no elimina lo del dueño'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-000000000083']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no comparte lo del dueño'
);
select is(
  tests_0095.err(format($e$select public.unshare_agenda_item(%L, 'f95a0000-0000-0000-0000-000000000082')$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'A no saca gente de lo del dueño'
);

select tests_0095.as_user('test-db0095-b@example.com');
select is((select count(*)::int from public.agenda_items where month = '2195-10-01' or day >= '2195-10-01'), 0, 'B (administrador sin nada propio) no ve lo de A ni lo del dueño');
select is(
  tests_0095.err(format($e$select public.set_agenda_item_resolved(%L, true)$e$, (select r ->> 'id' from tests_0095.res where k = 'a_no'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'B no resuelve lo de A'
);
select is(
  tests_0095.err(format($e$select public.duplicate_agenda_item_to_next_month(%L)$e$, (select r ->> 'id' from tests_0095.res where k = 'a_no'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'B no duplica lo de A'
);

select tests_0095.as_user('test-db0095-owner@example.com');
select is((select count(*)::int from public.agenda_items where month = '2195-10-01' or day >= '2195-10-01'), 3, 'el dueño lee solo lo suyo (3 elementos), no la nota de A');
select is(
  tests_0095.err(format($e$select public.delete_agenda_item(%L)$e$, (select r ->> 'id' from tests_0095.res where k = 'a_no'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'el dueño no elimina lo de A'
);

-- Destinatarios inválidos ----------------------------------------------------------------------

select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-000000000091']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'no se comparte con un coordinador'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-0000000000a1']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'no se comparte con una empleada'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-000000000081']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'no se comparte con uno mismo'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-000000000084']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'no se comparte con un administrador inactivo'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-0000000000ff']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'no se comparte con alguien que no existe'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array[]::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'la lista vacía se rechaza'
);
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-000000000082', 'f95a0000-0000-0000-0000-000000000091']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_SHARE_INVALID_RECIPIENT', 'una lista con un destinatario inválido no comparte con ninguno'
);
select is(
  (select count(*)::int from public.agenda_item_shares), 0, 'los intentos inválidos no dejan invitaciones'
);

-- Compartir ------------------------------------------------------------------------------------

select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), array['f95a0000-0000-0000-0000-000000000082']::uuid[]);
select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_nu'), array['f95a0000-0000-0000-0000-000000000082']::uuid[]);
-- Compartir dos veces con la misma persona no falla ni duplica.
select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), array['f95a0000-0000-0000-0000-000000000082']::uuid[]);

select is((select count(*)::int from public.agenda_item_shares), 2, 'el autor ve sus 2 invitaciones (una por elemento)');
select is(
  (select shared_with -> 0 ->> 'name' from public.v_agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')),
  'Ana Admin', 'el autor ve el nombre del destinatario en shared_with'
);
select is(
  (select owner_name from public.v_agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')),
  'Olga Dueña', 'la vista trae el nombre del autor'
);

select tests_0095.as_user('test-db0095-a@example.com');

select is(
  (select count(*)::int from public.agenda_items where id in (select (r ->> 'id')::uuid from tests_0095.res where k in ('o_ev', 'o_nu'))), 2,
  'el destinatario ve los elementos compartidos'
);
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_no')), 0,
  'el destinatario no ve lo que no se le compartió'
);
select is(
  (select owner_name from public.v_agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')),
  'Olga Dueña', 'el destinatario ve de quién es'
);
select is(
  (select jsonb_array_length(shared_with) from public.v_agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 1,
  'el destinatario ve su propia invitación'
);

-- Edita: el mismo elemento, lo ven todos.
insert into tests_0095.res (k, r)
select 'a_edita', to_jsonb(i) from public.save_agenda_item(
  (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), 'evento', null, '2195-10-14', null, null,
  '{"work_type": "Reunión movida por Ana"}'::jsonb, 3::smallint, 8::smallint) i;
select is((select r ->> 'work_type' from tests_0095.res where k = 'a_edita'), 'Reunión movida por Ana', 'el destinatario edita el texto');
select is((select r ->> 'day' from tests_0095.res where k = 'a_edita'), '2195-10-14', 'el destinatario mueve el día');
select is((select r ->> 'owner_id' from tests_0095.res where k = 'a_edita'), 'f95a0000-0000-0000-0000-000000000081', 'editar no cambia al dueño');
select is((select r ->> 'updated_by' from tests_0095.res where k = 'a_edita'), 'f95a0000-0000-0000-0000-000000000082', 'updated_by es quien editó');

-- Resuelve.
insert into tests_0095.res (k, r)
select 'a_resuelve', to_jsonb(i) from public.set_agenda_item_resolved((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), true) i;
select is((select r ->> 'status' from tests_0095.res where k = 'a_resuelve'), 'done', 'el destinatario resuelve (status done desde 0099)');

-- Vincula un cliente en un Nuevo compartido.
insert into tests_0095.res (k, r)
select 'a_vincula', to_jsonb(i) from public.mark_agenda_item_client(
  (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_nu'), 'f95a0000-0000-0000-0000-000000000001') i;
select is((select r ->> 'client_id' from tests_0095.res where k = 'a_vincula'), 'f95a0000-0000-0000-0000-000000000001', 'el destinatario vincula el cliente');

-- No elimina.
select is(
  tests_0095.err(format($e$select public.delete_agenda_item(%L)$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'FORBIDDEN', 'el destinatario no elimina'
);
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 1,
  'el elemento sigue ahí después del intento'
);

-- Suma gente (AP-13): B recibe, y B no puede sacar a otros.
select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), array['f95a0000-0000-0000-0000-000000000083']::uuid[]);
-- Incluir al autor en la lista no falla ni crea una invitación para él.
select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), array['f95a0000-0000-0000-0000-000000000081']::uuid[]);
select is(
  (select count(*)::int from public.agenda_item_shares where item_id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 1,
  'A (destinatario) ve su invitación y no las demás'
);
select is(
  tests_0095.err(format($e$select public.unshare_agenda_item(%L, 'f95a0000-0000-0000-0000-000000000083')$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'FORBIDDEN', 'un destinatario no saca a otra persona'
);

select tests_0095.as_user('test-db0095-b@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 1,
  'B ve lo que Ana le compartió'
);
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_nu')), 0,
  'B no ve lo que no le llegó (tercero)'
);
insert into tests_0095.res (k, r)
select 'b_edita', to_jsonb(i) from public.save_agenda_item(
  (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), 'evento', null, '2195-10-14', null, null,
  '{"work_type": "Reunión movida por Ana"}'::jsonb, 3::smallint, 8::smallint) i;
select is((select r ->> 'updated_by' from tests_0095.res where k = 'b_edita'), 'f95a0000-0000-0000-0000-000000000083', 'B (segundo destinatario) también edita');

-- Duplicar: la copia es de quien duplica y sale sin compartir (AP-15).
insert into tests_0095.res (k, r)
select 'b_dup', to_jsonb(i) from public.duplicate_agenda_item_to_next_month((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')) i;
select is((select r ->> 'owner_id' from tests_0095.res where k = 'b_dup'), 'f95a0000-0000-0000-0000-000000000083', 'la copia es de quien duplica');
select is((select r ->> 'month' from tests_0095.res where k = 'b_dup'), '2195-11-01', 'la copia va al mes siguiente');
select is(
  (select count(*)::int from public.agenda_item_shares where item_id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'b_dup')), 0,
  'la copia sale sin compartir'
);

select tests_0095.as_user('test-db0095-owner@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'b_dup')), 0,
  'el autor del original no ve la copia de B'
);
select is(
  (select count(*)::int from public.agenda_item_shares where item_id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 2,
  'el autor ve las dos invitaciones (A y B)'
);
select is(
  (select v.work_type from public.v_agenda_items v where v.id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')),
  'Reunión movida por Ana', 'el autor ve lo que editó el destinatario'
);

-- Quitar de mi pizarra / sacar ------------------------------------------------------------------

select tests_0095.as_user('test-db0095-b@example.com');
select public.unshare_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), 'f95a0000-0000-0000-0000-000000000083');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 0,
  'B se quita de su pizarra y deja de verlo'
);
select is(
  tests_0095.err(format($e$select public.set_agenda_item_resolved(%L, false)$e$, (select r ->> 'id' from tests_0095.res where k = 'o_ev'))) ->> 'hint',
  'AGENDA_ITEM_NOT_FOUND', 'después de quitarlo, B ya no puede tocarlo'
);

select tests_0095.as_user('test-db0095-owner@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 1,
  'quitar de mi pizarra no lo borra para el autor'
);
select tests_0095.as_user('test-db0095-a@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 1,
  'quitar de mi pizarra no lo borra para los demás destinatarios'
);

-- El autor saca a A; A lo pierde. Después vuelve a compartir.
select tests_0095.as_user('test-db0095-owner@example.com');
select public.unshare_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), 'f95a0000-0000-0000-0000-000000000082');
select tests_0095.as_user('test-db0095-a@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 0,
  'el autor saca a A y A deja de verlo'
);
select tests_0095.as_user('test-db0095-owner@example.com');
select public.share_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'), array['f95a0000-0000-0000-0000-000000000082', 'f95a0000-0000-0000-0000-000000000083']::uuid[]);

-- Duplicar del lado del autor: sin compartir.
insert into tests_0095.res (k, r)
select 'o_dup', to_jsonb(i) from public.duplicate_agenda_item_to_next_month((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')) i;
select is(
  (select count(*)::int from public.agenda_item_shares where item_id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_dup')), 0,
  'duplicar un elemento compartido no copia las invitaciones'
);

-- Eliminar: solo el autor, y desaparece para todos (cascada).
select public.delete_agenda_item((select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev'));
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 0,
  'el autor elimina el elemento'
);
select tests_0095.as_user('test-db0095-b@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 0,
  'desaparece también para los destinatarios'
);
select tests_0095.as_user('test-db0095-a@example.com');
select is(
  (select count(*)::int from public.agenda_items where id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 0,
  'desaparece también para A'
);

-- Coordinador y empleada -----------------------------------------------------------------------

select tests_0095.as_user('test-db0095-sup@example.com');
select is((select count(*)::int from public.agenda_items), 0, 'el coordinador no lee la agenda');
select is((select count(*)::int from public.agenda_item_shares), 0, 'el coordinador no lee las invitaciones');
select is(
  tests_0095.err(format($e$select public.share_agenda_item(%L, array['f95a0000-0000-0000-0000-000000000082']::uuid[])$e$, (select r ->> 'id' from tests_0095.res where k = 'o_nu'))) ->> 'hint',
  'FORBIDDEN', 'el coordinador no comparte'
);
select tests_0095.as_user('test-db0095-e@example.com');
select is((select count(*)::int from public.v_agenda_items), 0, 'la empleada no lee la vista');
select is(
  tests_0095.err(format($e$select public.unshare_agenda_item(%L, 'f95a0000-0000-0000-0000-0000000000a1')$e$, (select r ->> 'id' from tests_0095.res where k = 'o_nu'))) ->> 'hint',
  'FORBIDDEN', 'la empleada no deja de compartir'
);

-- Cascada con la baja de un perfil no aplica (nada se borra); al eliminar el elemento cayeron las invitaciones.
set local role postgres;
select is(
  (select count(*)::int from public.agenda_item_shares where item_id = (select (r ->> 'id')::uuid from tests_0095.res where k = 'o_ev')), 0,
  'eliminar el elemento borra sus invitaciones en cascada'
);

-- Backfill (AP-04): created_by y después updated_by; sin ninguno, queda sin dueño -----------------

alter table public.agenda_items alter column owner_id drop not null;

insert into public.agenda_items (id, kind, month, body, created_by, updated_by, owner_id) values
  ('f95a0000-0000-0000-0000-0000000000b1', 'nota', '2195-12-01', 'Con created_by', 'f95a0000-0000-0000-0000-000000000082', 'f95a0000-0000-0000-0000-000000000083', null),
  ('f95a0000-0000-0000-0000-0000000000b2', 'nota', '2195-12-01', 'Solo updated_by', null, 'f95a0000-0000-0000-0000-000000000083', null),
  ('f95a0000-0000-0000-0000-0000000000b3', 'nota', '2195-12-01', 'Sin ninguno', null, null, null);

select is(app.agenda_backfill_owner(), 1, 'el backfill deja 1 fila sin dueño (la que no tiene created_by ni updated_by)');
select is((select owner_id from public.agenda_items where id = 'f95a0000-0000-0000-0000-0000000000b1'), 'f95a0000-0000-0000-0000-000000000082'::uuid, 'el backfill toma created_by');
select is((select owner_id from public.agenda_items where id = 'f95a0000-0000-0000-0000-0000000000b2'), 'f95a0000-0000-0000-0000-000000000083'::uuid, 'el backfill toma updated_by si no hay created_by');
select is((select owner_id from public.agenda_items where id = 'f95a0000-0000-0000-0000-0000000000b3'), null, 'sin created_by ni updated_by no se asigna nada a ciegas');
delete from public.agenda_items where id = 'f95a0000-0000-0000-0000-0000000000b3';
select is(app.agenda_backfill_owner(), 0, 'sin filas huérfanas el backfill devuelve 0');

select * from finish();

rollback;
