-- 0095_p40_agenda_personal.sql
-- P40.1: la Agenda pasa a ser personal y se puede compartir (AP-01..AP-16).
--
--   1. agenda_items.owner_id: cada elemento es de una persona. Se completa con created_by y,
--      si no hay, con updated_by (AP-04). Si queda alguna fila sin dueño, la migración aborta.
--   2. Tabla agenda_item_shares (qué elementos se comparten con quién) y funciones auxiliares de
--      acceso (security definer, para que las políticas de las dos tablas no se llamen en círculo).
--   3. Políticas de lectura: agenda_items = autor o destinatario; agenda_item_shares = el autor del
--      elemento o el propio destinatario.
--   4. Vista v_agenda_items (security_invoker): el elemento con el nombre del autor y los
--      destinatarios (id y nombre), para el indicador de AP-14. Es la lectura que usa el front.
--   5. RPC recreadas: save_agenda_item, delete_agenda_item, set_agenda_item_resolved,
--      duplicate_agenda_item_to_next_month, mark_agenda_item_client.
--   6. RPC nuevas: share_agenda_item, unshare_agenda_item.
--
-- agenda_employee_colors, agenda_staff_lines y sus RPC no cambian (AP-03).

-- ---------------------------------------------------------------------------------------------
-- 1. owner_id y backfill
-- ---------------------------------------------------------------------------------------------

alter table public.agenda_items add column owner_id uuid references public.profiles (id);

-- Asigna el dueño a los elementos que no lo tienen: created_by y, si falta, updated_by (AP-04).
-- Devuelve cuántos siguen sin dueño. Uso interno de esta migración y de su pgTAP.
create function app.agenda_backfill_owner()
returns integer
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_missing integer;
begin
  update public.agenda_items
  set owner_id = coalesce(created_by, updated_by)
  where owner_id is null;

  select count(*)::integer into v_missing from public.agenda_items where owner_id is null;
  return v_missing;
end;
$$;

comment on function app.agenda_backfill_owner() is
  'Uso interno (0095, AP-04): completa agenda_items.owner_id con coalesce(created_by, updated_by) y devuelve cuántas filas siguen sin dueño. No tiene grants.';

revoke execute on function app.agenda_backfill_owner() from public, anon, authenticated;

do $$
declare
  v_missing integer;
begin
  v_missing := app.agenda_backfill_owner();
  if v_missing > 0 then
    raise exception 'Migración 0095 abortada: % elemento(s) de agenda_items no tienen created_by ni updated_by y no se les puede asignar un dueño. Revisalos a mano antes de aplicarla.', v_missing;
  end if;
end;
$$;

alter table public.agenda_items alter column owner_id set not null;

create index agenda_items_owner_month_idx on public.agenda_items (owner_id, month);

comment on column public.agenda_items.owner_id is
  'Autor y dueño del elemento (0095, AP-01): quien lo creó. Solo él lo elimina; los destinatarios de agenda_item_shares lo ven, lo editan y lo resuelven. Lo fija save_agenda_item (auth.uid()) y no cambia.';
comment on table public.agenda_items is
  'Pizarra mensual de la Agenda (0092, P37; personal desde 0095, P40): eventos del calendario, bloques de «Nuevos» y notas, en una sola tabla con kind. Cada elemento es de su autor (owner_id) y solo lo ve él y las personas con las que lo comparte (agenda_item_shares). Efímera: el borrado es físico (AG-14). Solo se lee por RLS (owner o admin, autor o destinatario) y se escribe con las RPC.';

-- ---------------------------------------------------------------------------------------------
-- 2. agenda_item_shares y funciones de acceso
-- ---------------------------------------------------------------------------------------------

create table public.agenda_item_shares (
  item_id uuid not null references public.agenda_items (id) on delete cascade,
  profile_id uuid not null references public.profiles (id),
  shared_by uuid not null references public.profiles (id),
  shared_at timestamptz not null default now(),
  primary key (item_id, profile_id)
);

comment on table public.agenda_item_shares is
  'Elementos de la Agenda compartidos con otras personas (0095, P40, AP-10..AP-13). Es el mismo elemento, no una copia: una fila por destinatario. Se borra en cascada con el elemento. Solo se lee por RLS (el autor del elemento y el propio destinatario) y se escribe con share_agenda_item y unshare_agenda_item.';
comment on column public.agenda_item_shares.profile_id is 'Destinatario: dueño o administrador activo, distinto del autor.';
comment on column public.agenda_item_shares.shared_by is 'Quien lo compartió (el autor o un destinatario, AP-13).';

create index agenda_item_shares_profile_idx on public.agenda_item_shares (profile_id);

-- ¿El elemento es del usuario actual? security definer para no encadenar las RLS de las dos tablas.
create function app.agenda_is_author(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app, pg_temp
as $$
  select exists (
    select 1 from public.agenda_items i where i.id = p_item_id and i.owner_id = auth.uid()
  );
$$;

-- ¿El elemento fue compartido con el usuario actual?
create function app.agenda_is_recipient(p_item_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app, pg_temp
as $$
  select exists (
    select 1 from public.agenda_item_shares s
    where s.item_id = p_item_id and s.profile_id = auth.uid()
  );
$$;

comment on function app.agenda_is_author(uuid) is 'Uso en políticas RLS (0095): true si el elemento de la Agenda es del usuario actual.';
comment on function app.agenda_is_recipient(uuid) is 'Uso en políticas RLS (0095): true si el elemento de la Agenda fue compartido con el usuario actual.';

revoke execute on function app.agenda_is_author(uuid) from public, anon;
revoke execute on function app.agenda_is_recipient(uuid) from public, anon;
grant execute on function app.agenda_is_author(uuid) to authenticated;
grant execute on function app.agenda_is_recipient(uuid) to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 3. RLS
-- ---------------------------------------------------------------------------------------------

drop policy agenda_items_select_admin on public.agenda_items;

create policy agenda_items_select_author_or_recipient
  on public.agenda_items
  for select
  to authenticated
  using (
    (select app.is_admin())
    and (owner_id = (select auth.uid()) or (select app.agenda_is_recipient(id)))
  );

alter table public.agenda_item_shares enable row level security;

create policy agenda_item_shares_select_author_or_recipient
  on public.agenda_item_shares
  for select
  to authenticated
  using (
    (select app.is_admin())
    and (profile_id = (select auth.uid()) or (select app.agenda_is_author(item_id)))
  );

revoke all on public.agenda_item_shares from public, anon, authenticated;
grant select on public.agenda_item_shares to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 4. Vista de lectura con autor y destinatarios
-- ---------------------------------------------------------------------------------------------

create view public.v_agenda_items
with (security_invoker = true)
as
select
  i.*,
  (select nullif(btrim(p.first_name || ' ' || p.last_name), '')
     from public.profiles p where p.id = i.owner_id) as owner_name,
  coalesce(
    (select jsonb_agg(
              jsonb_build_object('id', s.profile_id, 'name', btrim(p.first_name || ' ' || p.last_name))
              order by p.first_name, p.last_name, s.profile_id)
       from public.agenda_item_shares s
       join public.profiles p on p.id = s.profile_id
      where s.item_id = i.id),
    '[]'::jsonb
  ) as shared_with
from public.agenda_items i;

comment on view public.v_agenda_items is
  'Lectura de la Agenda para el front (0095, P40, AP-14): todas las columnas de agenda_items más owner_name (nombre del autor) y shared_with (jsonb: arreglo de {id, name} de los destinatarios, vacío si no se compartió). security_invoker: aplica la RLS de las tablas, así que cada persona ve solo lo suyo y lo que le compartieron; un destinatario ve en shared_with solo su propia fila, el autor las ve todas.';

revoke all on public.v_agenda_items from public, anon, authenticated;
grant select on public.v_agenda_items to authenticated;

-- ---------------------------------------------------------------------------------------------
-- 5. RPC recreadas (partiendo de 0092)
-- ---------------------------------------------------------------------------------------------

-- Alta (p_id null) o cambio. Alta: owner_id = auth.uid(). Cambio: el autor o un destinatario.
-- Para quien no tiene acceso el elemento no existe (AGENDA_ITEM_NOT_FOUND).
create or replace function public.save_agenda_item(
  p_id uuid,
  p_kind text,
  p_month date,
  p_day date,
  p_slot smallint,
  p_position int,
  p_fields jsonb,
  p_border_color smallint,
  p_fill_color smallint
)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
  v_kind text;
  v_f jsonb := coalesce(p_fields, '{}'::jsonb);
  v_month date;
  v_day date;
  v_slot smallint;
  v_position int;
  v_work_type text := nullif(btrim(v_f ->> 'work_type'), '');
  v_time_text text := nullif(btrim(v_f ->> 'time_text'), '');
  v_place text := nullif(btrim(v_f ->> 'place'), '');
  v_client_person text := nullif(btrim(v_f ->> 'client_person'), '');
  v_people text := nullif(btrim(v_f ->> 'people'), '');
  v_observation text := nullif(btrim(v_f ->> 'observation'), '');
  v_place_name text := nullif(btrim(v_f ->> 'place_name'), '');
  v_client_name text := nullif(btrim(v_f ->> 'client_name'), '');
  v_address text := nullif(btrim(v_f ->> 'address'), '');
  v_days_hours text := nullif(btrim(v_f ->> 'days_hours'), '');
  v_budget numeric(14,2);
  v_body text := nullif(btrim(v_f ->> 'body'), '');
begin
  perform app.require_role('owner', 'admin');

  if p_id is null then
    v_kind := p_kind;
  else
    select * into v_item from public.agenda_items i
    where i.id = p_id
      and (i.owner_id = auth.uid()
           or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
    for update;
    if v_item.id is null then
      raise exception using errcode = 'P0001',
        message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
    end if;
    v_kind := v_item.kind;
  end if;

  if v_kind is null or v_kind not in ('evento', 'nuevo', 'nota') then
    raise exception using errcode = 'P0001',
      message = 'El tipo de elemento tiene que ser evento, nuevo o nota.', hint = 'INVALID_AGENDA_KIND';
  end if;

  if (p_border_color is not null and (p_border_color < 0 or p_border_color > 19))
     or (p_fill_color is not null and (p_fill_color < 0 or p_fill_color > 20)) then
    raise exception using errcode = 'P0001',
      message = 'El color tiene que ser un número de 0 a 19.', hint = 'INVALID_COLOR';
  end if;

  begin
    v_budget := nullif(btrim(v_f ->> 'budget'), '')::numeric(14,2);
  exception when others then
    raise exception using errcode = 'P0001',
      message = 'El presupuesto no es un importe válido.', hint = 'INVALID_BUDGET';
  end;
  if v_budget is not null and v_budget < 0 then
    raise exception using errcode = 'P0001',
      message = 'El presupuesto no puede ser negativo.', hint = 'INVALID_BUDGET';
  end if;

  -- Fecha, columna y vacíos según el tipo.
  if v_kind = 'evento' then
    if p_day is null then
      raise exception using errcode = 'P0001',
        message = 'Elegí el día del evento.', hint = 'INVALID_DATE';
    end if;
    v_day := p_day;
    v_month := date_trunc('month', p_day)::date;
    if v_work_type is null and v_time_text is null and v_place is null and v_client_person is null
       and v_people is null and v_observation is null then
      raise exception using errcode = 'P0001',
        message = 'Completá al menos un dato del evento.', hint = 'EMPTY_AGENDA_ITEM';
    end if;
    v_budget := null;
    v_body := null;
    v_place_name := null; v_client_name := null; v_address := null; v_days_hours := null;
  elsif v_kind = 'nuevo' then
    if p_slot is null or p_slot < 0 or p_slot > 6 then
      raise exception using errcode = 'P0001',
        message = 'La columna de Nuevos tiene que ser de 0 a 6.', hint = 'INVALID_SLOT';
    end if;
    v_slot := p_slot;
    v_month := coalesce(date_trunc('month', p_month)::date, v_item.month);
    if v_month is null then
      raise exception using errcode = 'P0001',
        message = 'Elegí el mes.', hint = 'INVALID_DATE';
    end if;
    if v_place_name is null and v_client_name is null and v_address is null and v_days_hours is null
       and v_budget is null and v_observation is null then
      raise exception using errcode = 'P0001',
        message = 'Completá al menos un dato del bloque.', hint = 'EMPTY_AGENDA_ITEM';
    end if;
    v_body := null;
    v_work_type := null; v_time_text := null; v_place := null; v_client_person := null; v_people := null;
  else
    v_month := coalesce(date_trunc('month', p_month)::date, v_item.month);
    if v_month is null then
      raise exception using errcode = 'P0001',
        message = 'Elegí el mes.', hint = 'INVALID_DATE';
    end if;
    if v_body is null or char_length(v_body) > 1000 then
      raise exception using errcode = 'P0001',
        message = 'La nota tiene que tener entre 1 y 1000 caracteres.', hint = 'EMPTY_AGENDA_ITEM';
    end if;
    v_observation := null; v_budget := null;
    v_work_type := null; v_time_text := null; v_place := null; v_client_person := null; v_people := null;
    v_place_name := null; v_client_name := null; v_address := null; v_days_hours := null;
  end if;

  if p_id is null then
    v_position := coalesce(
      p_position,
      (select coalesce(max(i.position), -1) + 1 from public.agenda_items i
        where i.month = v_month and i.kind = v_kind and i.owner_id = auth.uid())
    );
    insert into public.agenda_items (
      kind, month, day, slot, position, work_type, time_text, place, client_person, people,
      place_name, client_name, address, days_hours, budget, observation, body,
      border_color, fill_color, owner_id, created_by, updated_by
    ) values (
      v_kind, v_month, v_day, v_slot, v_position, v_work_type, v_time_text, v_place, v_client_person, v_people,
      v_place_name, v_client_name, v_address, v_days_hours, v_budget, v_observation, v_body,
      p_border_color, p_fill_color, auth.uid(), auth.uid(), auth.uid()
    ) returning * into v_item;
  else
    update public.agenda_items
    set month = v_month, day = v_day, slot = v_slot,
        position = coalesce(p_position, position),
        work_type = v_work_type, time_text = v_time_text, place = v_place,
        client_person = v_client_person, people = v_people,
        place_name = v_place_name, client_name = v_client_name, address = v_address,
        days_hours = v_days_hours, budget = v_budget, observation = v_observation, body = v_body,
        border_color = p_border_color, fill_color = p_fill_color,
        updated_by = auth.uid()
    where id = p_id
    returning * into v_item;
  end if;

  return v_item;
end;
$$;

comment on function public.save_agenda_item(uuid, text, date, date, smallint, int, jsonb, smallint, smallint) is
  'Alta (p_id null) o cambio de un elemento de la Agenda (0092, AG-04/05/08/10/11; personal desde 0095, P40). Solo O, A (FORBIDDEN si no). Alta: owner_id = auth.uid(). Cambio: lo puede hacer el autor o un destinatario con quien se compartió (AP-12); para cualquier otra persona AGENDA_ITEM_NOT_FOUND. En el cambio no se modifica kind ni owner_id. Evento: p_day obligatorio (INVALID_DATE), month se deriva de p_day (así se mueve a otro día); Nuevo: p_slot de 0 a 6 (INVALID_SLOT), p_month; Nota: p_month. p_fields (jsonb) trae los textos según el tipo (evento: work_type, time_text, place, client_person, people, observation; nuevo: place_name, client_name, address, days_hours, budget, observation; nota: body); las claves ausentes quedan en null y el cambio reemplaza todos los campos. EMPTY_AGENDA_ITEM si el elemento queda vacío, INVALID_BUDGET, INVALID_AGENDA_KIND, INVALID_COLOR (borde 0 a 19; relleno 0 a 19, o 20 = verde resuelto). p_position null: al final de la pizarra propia en el alta, sin cambio en la edición. No toca resolved. Devuelve la fila.';

-- Eliminar es solo del autor (AP-12). Un destinatario ve el elemento: recibe FORBIDDEN y usa
-- «Quitar de mi pizarra» (unshare_agenda_item). Quien no tiene acceso recibe NOT_FOUND.
create or replace function public.delete_agenda_item(p_id uuid)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;

  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  if v_item.owner_id <> auth.uid() then
    raise exception using errcode = 'P0001',
      message = 'Solo quien creó el elemento puede eliminarlo. Podés quitarlo de tu pizarra.', hint = 'FORBIDDEN';
  end if;

  delete from public.agenda_items where id = p_id;

  return v_item;
end;
$$;

comment on function public.delete_agenda_item(uuid) is
  'Borra de forma definitiva un elemento de la Agenda (0092, AG-14; 0095, P40, AP-12). Solo O, A, y solo el autor: desaparece para todos (los agenda_item_shares caen en cascada). Un destinatario recibe FORBIDDEN (tiene unshare_agenda_item para quitarlo de su pizarra); quien no tiene acceso, AGENDA_ITEM_NOT_FOUND. Los duplicados que lo tenían como origen quedan con copied_from null. Devuelve la fila borrada.';

create or replace function public.set_agenda_item_resolved(p_id uuid, p_resolved boolean)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;
  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  return app.agenda_apply_resolved(v_item, coalesce(p_resolved, false));
end;
$$;

comment on function public.set_agenda_item_resolved(uuid, boolean) is
  'Marca o desmarca «Resuelto» (0092, AG-12; 0095, P40). Solo O, A; el autor o un destinatario (AP-12), para el resto AGENDA_ITEM_NOT_FOUND. Al marcar: fill_before_resolved = fill_color, fill_color = 20 (verde resuelto), resolved_at = now(). Al desmarcar: si fill_color sigue en 20 vuelve a fill_before_resolved (si lo cambiaron a mano, se respeta); limpia resolved_at. Marcar uno ya resuelto no cambia nada. Devuelve la fila.';

-- La copia es de quien duplica y sale sin compartir (AP-05, AP-15).
create or replace function public.duplicate_agenda_item_to_next_month(p_id uuid)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_src public.agenda_items;
  v_new public.agenda_items;
  v_next date;
  v_day date;
  v_fill smallint;
begin
  perform app.require_role('owner', 'admin');

  select * into v_src from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()));
  if v_src.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  v_next := (v_src.month + interval '1 month')::date;

  if v_src.kind = 'evento' then
    -- Mismo número de día, o el último del mes siguiente si ese día no existe (31 oct a 30 nov).
    v_day := v_next + (least(
      extract(day from v_src.day)::int,
      extract(day from (v_next + interval '1 month - 1 day'))::int
    ) - 1);
  end if;

  v_fill := case when v_src.resolved and v_src.fill_color = 20 then v_src.fill_before_resolved else v_src.fill_color end;

  insert into public.agenda_items (
    kind, month, day, slot, position, work_type, time_text, place, client_person, people,
    place_name, client_name, address, days_hours, budget, observation, body,
    resolved, resolved_at, border_color, fill_color, fill_before_resolved,
    client_id, copied_from, owner_id, created_by, updated_by
  ) values (
    v_src.kind, v_next, v_day, v_src.slot,
    (select coalesce(max(i.position), -1) + 1 from public.agenda_items i
      where i.month = v_next and i.kind = v_src.kind and i.owner_id = auth.uid()),
    v_src.work_type, v_src.time_text, v_src.place, v_src.client_person, v_src.people,
    v_src.place_name, v_src.client_name, v_src.address, v_src.days_hours, v_src.budget, v_src.observation, v_src.body,
    false, null, v_src.border_color, v_fill, null,
    null, v_src.id, auth.uid(), auth.uid(), auth.uid()
  ) returning * into v_new;

  return v_new;
end;
$$;

comment on function public.duplicate_agenda_item_to_next_month(uuid) is
  'Copia un elemento al mes siguiente (0092, AG-13; 0095, P40, AP-05/AP-15). Solo O, A; el autor o un destinatario, para el resto AGENDA_ITEM_NOT_FOUND. La copia es de quien duplica (owner_id = auth.uid()), sin compartir; sale sin resolver (resolved false, sin resolved_at), con el relleno de antes de resolver si el original estaba en verde, sin client_id, con copied_from = original y position al final de su pizarra. Evento: mismo número de día o el último del mes siguiente (31 oct a 30 nov). Nuevo: misma columna. Devuelve la fila nueva.';

create or replace function public.mark_agenda_item_client(p_id uuid, p_client_id uuid)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;
  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  if v_item.kind <> 'nuevo' then
    raise exception using errcode = 'P0001',
      message = 'Solo los bloques de Nuevos se pueden vincular a un cliente.', hint = 'INVALID_AGENDA_KIND';
  end if;

  if not exists (select 1 from public.clients c where c.id = p_client_id and c.deleted_at is null) then
    raise exception using errcode = 'P0001',
      message = 'No encontramos a ese cliente.', hint = 'CLIENT_NOT_FOUND';
  end if;

  update public.agenda_items set client_id = p_client_id, updated_by = auth.uid()
  where id = p_id returning * into v_item;

  return app.agenda_apply_resolved(v_item, true);
end;
$$;

comment on function public.mark_agenda_item_client(uuid, uuid) is
  'Vincula un bloque de Nuevos con el cliente creado a partir de él y lo marca como resuelto, con la regla del verde (0092, AG-09; 0095, P40). Solo O, A; el autor o un destinatario, para el resto AGENDA_ITEM_NOT_FOUND. INVALID_AGENDA_KIND si no es kind nuevo, CLIENT_NOT_FOUND. Devuelve la fila.';

-- ---------------------------------------------------------------------------------------------
-- 6. RPC nuevas
-- ---------------------------------------------------------------------------------------------

-- Suma destinatarios (AP-10, AP-13). Lo usan el autor y los destinatarios. Quien ya lo recibió
-- se ignora, y si la lista incluye al autor (lo manda un destinatario) también: él ya lo tiene.
create function public.share_agenda_item(p_id uuid, p_profile_ids uuid[])
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
  v_ids uuid[];
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;
  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  select coalesce(array_agg(distinct t.x), array[]::uuid[]) into v_ids
  from unnest(coalesce(p_profile_ids, array[]::uuid[])) as t(x)
  where t.x is not null;

  if cardinality(v_ids) = 0 then
    raise exception using errcode = 'P0001',
      message = 'Elegí al menos una persona para compartir.', hint = 'AGENDA_SHARE_INVALID_RECIPIENT';
  end if;

  -- Cada destinatario: dueño o administrador activo y distinto de quien comparte.
  if auth.uid() = any (v_ids)
     or exists (
       select 1 from unnest(v_ids) as t(x)
       where not exists (
         select 1
         from public.profiles p
         join public.user_roles ur on ur.profile_id = p.id and ur.role in ('owner', 'admin')
         where p.id = t.x and p.is_active and p.deleted_at is null
       )
     ) then
    raise exception using errcode = 'P0001',
      message = 'Solo podés compartir con dueños o administradores activos, y no con vos.',
      hint = 'AGENDA_SHARE_INVALID_RECIPIENT';
  end if;

  insert into public.agenda_item_shares (item_id, profile_id, shared_by)
  select p_id, t.x, auth.uid() from unnest(v_ids) as t(x)
  where t.x <> v_item.owner_id
  on conflict (item_id, profile_id) do nothing;

  return v_item;
end;
$$;

comment on function public.share_agenda_item(uuid, uuid[]) is
  'Comparte un elemento de la Agenda con otras personas (0095, P40, AP-10/AP-13). Solo O, A; lo usan el autor y los destinatarios, para el resto AGENDA_ITEM_NOT_FOUND. Cada p_profile_ids tiene que ser dueño o administrador activo y distinto de quien comparte, y la lista no puede estar vacía: si no, AGENDA_SHARE_INVALID_RECIPIENT. Los que ya lo tenían y el autor (si lo incluye un destinatario) se ignoran. Es el mismo elemento, no una copia. Devuelve la fila del elemento.';

revoke execute on function public.share_agenda_item(uuid, uuid[]) from public, anon;
grant execute on function public.share_agenda_item(uuid, uuid[]) to authenticated;

-- Saca a alguien (solo el autor, AP-13) o a uno mismo, «Quitar de mi pizarra» (AP-12).
create function public.unshare_agenda_item(p_id uuid, p_profile_id uuid)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;
  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  if v_item.owner_id <> auth.uid() and p_profile_id is distinct from auth.uid() then
    raise exception using errcode = 'P0001',
      message = 'Solo quien creó el elemento puede sacar a otra persona.', hint = 'FORBIDDEN';
  end if;

  delete from public.agenda_item_shares where item_id = p_id and profile_id = p_profile_id;

  return v_item;
end;
$$;

comment on function public.unshare_agenda_item(uuid, uuid) is
  'Deja de compartir un elemento con una persona (0095, P40, AP-12/AP-13). Solo O, A. El autor saca a cualquiera; un destinatario solo puede sacarse a sí mismo (p_profile_id = auth.uid(), «Quitar de mi pizarra»), y si intenta sacar a otro, FORBIDDEN. Quien no tiene acceso al elemento, AGENDA_ITEM_NOT_FOUND. Sacar a alguien que no lo tenía no hace nada. Devuelve la fila del elemento.';

revoke execute on function public.unshare_agenda_item(uuid, uuid) from public, anon;
grant execute on function public.unshare_agenda_item(uuid, uuid) to authenticated;
