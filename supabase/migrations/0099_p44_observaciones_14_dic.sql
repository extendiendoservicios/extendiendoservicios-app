-- 0099_p44_observaciones_14_dic.sql
-- P44.1: observaciones del 14 dic 2026 (OS-01 a OS-06, D-01 a D-24).
--
--   1. Agenda (OS-01, OS-02, OS-03): las notas suman «Recordar desde/hasta» y horario; los tres
--      tipos de elemento pasan a tener tres estados (pendiente, resuelto, cancelado) en vez del
--      «verde resuelto». RPC nueva set_agenda_item_status, set_agenda_item_resolved queda como
--      envoltorio, save_agenda_item acepta las fechas y el horario y get_agenda_month lee el mes
--      incluyendo las notas cuyo rango lo toca.
--   2. Avisos y anuncios (OS-04): video de YouTube (announcements.video_id), hasta 3 imágenes por
--      aviso (announcement_images + bucket privado announcement-media) y las RPC
--      add_announcement_image / remove_announcement_image. create_announcement y
--      update_announcement reciben p_video_id. Las vistas de lectura exponen video_id e imágenes.
--   3. Insumos (OS-06): el coordinador ve todos los avisos de faltante abiertos (sin precios ni
--      stock), los resuelve y registra retiros en nombre de otra persona; el retiro puede resolver
--      un aviso en la misma transacción (p_shortage_report_id).
--
-- La publicación supabase_realtime de 0097 sigue cubriendo la Agenda: Realtime manda la fila
-- completa de agenda_items, así que las columnas nuevas llegan sin cambios y la RLS no cambia.

-- =============================================================================================
-- 1. AGENDA
-- =============================================================================================

alter table public.agenda_items
  add column remind_from date,
  add column remind_to date,
  add column time_from time,
  add column time_to time,
  add column status text not null default 'pending';

-- Backfill (D-07, D-09). Se hace ANTES de crear el trigger de sincronización, así resolved_at
-- conserva el instante real en que se resolvió cada elemento.
update public.agenda_items set status = 'done' where resolved;

-- D-09: lo que hoy está en «verde resuelto» (fill_color = 20) vuelve a su color anterior.
update public.agenda_items
set fill_color = fill_before_resolved
where fill_color = 20;

-- El valor 20 deja de usarse; fill_before_resolved queda sin uso (se conserva la columna para no
-- romper los tipos del frontend).
update public.agenda_items set fill_before_resolved = null where fill_before_resolved is not null;

alter table public.agenda_items drop constraint agenda_items_fill_color_check;
alter table public.agenda_items
  add constraint agenda_items_fill_color_check check (fill_color is null or fill_color between 0 and 19);

alter table public.agenda_items
  add constraint agenda_items_status_check check (status in ('pending', 'done', 'cancelled')),
  add constraint agenda_items_remind_range_check check (
    remind_to is null or (remind_from is not null and remind_to >= remind_from)
  ),
  add constraint agenda_items_time_range_check check (
    time_to is null or (time_from is not null and time_to > time_from)
  ),
  add constraint agenda_items_note_schedule_check check (
    kind = 'nota'
    or (remind_from is null and remind_to is null and time_from is null and time_to is null)
  );

comment on column public.agenda_items.status is
  'Estado del elemento (0099, D-07): pending (pendiente), done (resuelto, tilde verde) o cancelled (cancelado, cruz roja). Es la fuente de verdad; resolved y resolved_at se derivan de él con el trigger trg_agenda_sync_status. Cambiarlo no toca los colores (D-08). Lo escribe set_agenda_item_status.';
comment on column public.agenda_items.resolved is
  'Derivado de status (0099): true si status = done. No se escribe a mano: lo fija el trigger trg_agenda_sync_status. Se conserva para quien ya lo lee.';
comment on column public.agenda_items.resolved_at is
  'Instante en que el elemento dejó de estar pendiente, ya sea resuelto o cancelado (0099); null si está pendiente. Lo fija el trigger trg_agenda_sync_status con now() al cambiar el estado.';
comment on column public.agenda_items.fill_color is
  'Color de relleno: índice 0 a 19 de la paleta de la Agenda; null = sin color. Desde 0099 (D-09) el valor 20 («verde resuelto») ya no existe: resolver o cancelar no cambia los colores.';
comment on column public.agenda_items.fill_before_resolved is
  'Sin uso desde 0099 (D-09): antes guardaba el relleno previo al «verde resuelto». Queda siempre en null; se conserva la columna para no romper los tipos.';
comment on column public.agenda_items.remind_from is
  'Nota: «Recordar desde» (0099, D-01). Opcional. Con esta fecha la nota aparece en cada mes que toca su rango (get_agenda_month, D-02) y month se deriva de ella.';
comment on column public.agenda_items.remind_to is
  'Nota: «Recordar hasta» (0099, D-01). Opcional; exige remind_from y no puede ser anterior. Sin «hasta», la nota se recuerda desde remind_from en adelante mientras siga pendiente (D-02).';
comment on column public.agenda_items.time_from is 'Nota: hora de inicio del horario (0099, D-01). Opcional.';
comment on column public.agenda_items.time_to is 'Nota: hora de fin del horario (0099, D-01). Opcional; exige time_from y tiene que ser posterior.';

-- Mantiene resolved y resolved_at sincronizados con status (0099).
create function app.agenda_sync_status()
returns trigger
language plpgsql
set search_path = public, app, pg_temp
as $$
begin
  new.resolved := (new.status = 'done');

  if tg_op = 'INSERT' then
    new.resolved_at := case when new.status = 'pending' then null else coalesce(new.resolved_at, now()) end;
  elsif new.status is distinct from old.status then
    new.resolved_at := case when new.status = 'pending' then null else now() end;
  elsif new.status = 'pending' then
    new.resolved_at := null;
  end if;

  return new;
end;
$$;

comment on function app.agenda_sync_status() is
  'Trigger de agenda_items (0099): deriva resolved = (status = done) y fija resolved_at = now() al pasar a resuelto o cancelado (null si vuelve a pendiente).';

revoke execute on function app.agenda_sync_status() from public, anon, authenticated;

create trigger trg_agenda_sync_status
before insert or update on public.agenda_items
for each row execute function app.agenda_sync_status();

-- Aplica un estado a un elemento ya bloqueado. Sin cambios de color (D-08).
create function app.agenda_apply_status(p_item public.agenda_items, p_status text)
returns public.agenda_items
language plpgsql
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
begin
  if p_item.status = p_status then
    return p_item;
  end if;

  update public.agenda_items
  set status = p_status, updated_by = auth.uid()
  where id = p_item.id
  returning * into v_item;

  return v_item;
end;
$$;

comment on function app.agenda_apply_status(public.agenda_items, text) is
  'Uso interno (0099): cambia el estado de un elemento de la Agenda sin tocar los colores (D-08). Si ya tiene ese estado no escribe nada.';

revoke execute on function app.agenda_apply_status(public.agenda_items, text) from public, anon, authenticated;

-- Misma firma que en 0092: la usan set_agenda_item_resolved (envoltorio) y mark_agenda_item_client.
-- true = resuelto; false = vuelve a pendiente solo si estaba resuelto (un cancelado sigue cancelado).
create or replace function app.agenda_apply_resolved(p_item public.agenda_items, p_resolved boolean)
returns public.agenda_items
language plpgsql
set search_path = public, app, pg_temp
as $$
begin
  if p_resolved then
    return app.agenda_apply_status(p_item, 'done');
  elsif p_item.status = 'done' then
    return app.agenda_apply_status(p_item, 'pending');
  end if;
  return p_item;
end;
$$;

comment on function app.agenda_apply_resolved(public.agenda_items, boolean) is
  'Uso interno (0092; reescrita en 0099): true pasa el elemento a resuelto (done), false lo devuelve a pendiente si estaba resuelto. Ya no toca colores (D-08).';

-- Vista de lectura: se recrea para que i.* incluya las columnas nuevas (el orden de columnas de
-- una vista no admite insertar en el medio).
drop view public.v_agenda_items;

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
  'Lectura de la Agenda para el front (0095, P40, AP-14; recreada en 0099): todas las columnas de agenda_items (incluidas status, remind_from, remind_to, time_from, time_to) más owner_name (nombre del autor) y shared_with (jsonb: arreglo de {id, name} de los destinatarios, vacío si no se compartió). security_invoker: aplica la RLS de las tablas, así que cada persona ve solo lo suyo y lo que le compartieron. Para leer un mes usá get_agenda_month, que además trae las notas cuyo rango toca el mes.';

revoke all on public.v_agenda_items from public, anon, authenticated;
grant select on public.v_agenda_items to authenticated;

-- Lectura del mes (D-02). Un elemento entra en el mes si:
--   * no es nota: su month es ese mes;
--   * es nota sin remind_from: su month es ese mes (como hoy);
--   * es nota con remind_from: su rango toca el mes, es decir remind_from <= último día del mes y
--     el fin del rango >= primer día del mes. El fin del rango es remind_to; sin remind_to, una
--     nota pendiente se recuerda sin tope (de remind_from en adelante), y una resuelta o cancelada
--     llega hasta el mes en que se resolvió o canceló (resolved_at en hora de Buenos Aires), y
--     como mínimo hasta el mes de remind_from.
-- security invoker: aplica la RLS (cada persona ve lo suyo y lo que le compartieron).
create function public.get_agenda_month(p_month date)
returns setof public.v_agenda_items
language sql
stable
security invoker
set search_path = public, app, pg_temp
as $$
  with m as (
    select date_trunc('month', p_month)::date as first_day,
           (date_trunc('month', p_month) + interval '1 month - 1 day')::date as last_day
  )
  select v.*
  from public.v_agenda_items v
  cross join m
  where p_month is not null
    and (
      (v.kind <> 'nota' and v.month = m.first_day)
      or (v.kind = 'nota' and v.remind_from is null and v.month = m.first_day)
      or (
        v.kind = 'nota' and v.remind_from is not null
        and v.remind_from <= m.last_day
        and coalesce(
              v.remind_to,
              case when v.status = 'pending' then 'infinity'::date
                   else greatest(v.remind_from, (v.resolved_at at time zone 'America/Argentina/Buenos_Aires')::date)
              end
            ) >= m.first_day
      )
    );
$$;

comment on function public.get_agenda_month(date) is
  'Elementos de la Agenda de un mes para el front (0099, D-02). p_month: cualquier fecha del mes. Devuelve filas de v_agenda_items (mismas columnas y misma RLS: lo propio y lo compartido). Eventos y Nuevos: los de ese month. Notas sin fecha: las de ese month. Notas con remind_from: las cuyo rango toca el mes; sin remind_to, una nota pendiente aparece en todos los meses desde remind_from, y una resuelta o cancelada hasta el mes en que se resolvió o canceló (mínimo el mes de remind_from). Sin orden garantizado: el front ordena (D-03). p_month null devuelve cero filas.';

revoke execute on function public.get_agenda_month(date) from public, anon;
grant execute on function public.get_agenda_month(date) to authenticated;

-- Alta o cambio. Misma firma que en 0095; en la nota suma remind_from, remind_to, time_from y
-- time_to dentro de p_fields (claves ausentes = null, como el resto del cambio). Con remind_from,
-- month se deriva de esa fecha. Los colores van de 0 a 19 (el 20 ya no existe). No toca status.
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
  v_remind_from date;
  v_remind_to date;
  v_time_from time;
  v_time_to time;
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
     or (p_fill_color is not null and (p_fill_color < 0 or p_fill_color > 19)) then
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
    -- Fechas y horario de la nota (D-01).
    begin
      v_remind_from := nullif(btrim(v_f ->> 'remind_from'), '')::date;
      v_remind_to := nullif(btrim(v_f ->> 'remind_to'), '')::date;
    exception when others then
      raise exception using errcode = 'P0001',
        message = 'Las fechas de la nota no son válidas.', hint = 'INVALID_DATE';
    end;
    begin
      v_time_from := nullif(btrim(v_f ->> 'time_from'), '')::time;
      v_time_to := nullif(btrim(v_f ->> 'time_to'), '')::time;
    exception when others then
      raise exception using errcode = 'P0001',
        message = 'El horario de la nota no es válido.', hint = 'INVALID_TIME_RANGE';
    end;
    if v_remind_to is not null and v_remind_from is null then
      raise exception using errcode = 'P0001',
        message = 'Indicá desde qué día se recuerda la nota.', hint = 'INVALID_DATE_RANGE';
    end if;
    if v_remind_to is not null and v_remind_to < v_remind_from then
      raise exception using errcode = 'P0001',
        message = 'La fecha «hasta» no puede ser anterior a «desde».', hint = 'INVALID_DATE_RANGE';
    end if;
    if v_time_to is not null and v_time_from is null then
      raise exception using errcode = 'P0001',
        message = 'Indicá a qué hora empieza.', hint = 'INVALID_TIME_RANGE';
    end if;
    if v_time_to is not null and v_time_to <= v_time_from then
      raise exception using errcode = 'P0001',
        message = 'La hora de fin tiene que ser posterior a la de inicio.', hint = 'INVALID_TIME_RANGE';
    end if;

    -- Con «desde», el mes de la nota es el de esa fecha.
    v_month := coalesce(date_trunc('month', v_remind_from)::date, date_trunc('month', p_month)::date, v_item.month);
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
      remind_from, remind_to, time_from, time_to,
      border_color, fill_color, owner_id, created_by, updated_by
    ) values (
      v_kind, v_month, v_day, v_slot, v_position, v_work_type, v_time_text, v_place, v_client_person, v_people,
      v_place_name, v_client_name, v_address, v_days_hours, v_budget, v_observation, v_body,
      v_remind_from, v_remind_to, v_time_from, v_time_to,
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
        remind_from = v_remind_from, remind_to = v_remind_to, time_from = v_time_from, time_to = v_time_to,
        border_color = p_border_color, fill_color = p_fill_color,
        updated_by = auth.uid()
    where id = p_id
    returning * into v_item;
  end if;

  return v_item;
end;
$$;

comment on function public.save_agenda_item(uuid, text, date, date, smallint, int, jsonb, smallint, smallint) is
  'Alta (p_id null) o cambio de un elemento de la Agenda (0092, AG-04/05/08/10/11; personal desde 0095, P40; fechas y horario de la nota en 0099, P44). Solo O, A (FORBIDDEN si no). Alta: owner_id = auth.uid(). Cambio: lo puede hacer el autor o un destinatario con quien se compartió (AP-12); para cualquier otra persona AGENDA_ITEM_NOT_FOUND. En el cambio no se modifica kind ni owner_id. Evento: p_day obligatorio (INVALID_DATE), month se deriva de p_day; Nuevo: p_slot de 0 a 6 (INVALID_SLOT), p_month; Nota: p_month, o el mes de remind_from si lo trae. p_fields (jsonb) trae los textos según el tipo (evento: work_type, time_text, place, client_person, people, observation; nuevo: place_name, client_name, address, days_hours, budget, observation; nota: body y, opcionales, remind_from y remind_to (fechas yyyy-mm-dd) y time_from y time_to (horas HH:MM)); las claves ausentes quedan en null y el cambio reemplaza todos los campos. Errores: EMPTY_AGENDA_ITEM, INVALID_BUDGET, INVALID_AGENDA_KIND, INVALID_COLOR (borde y relleno de 0 a 19: el 20 ya no existe), INVALID_DATE (fecha ilegible o evento sin día), INVALID_DATE_RANGE (hasta sin desde, o anterior a desde), INVALID_TIME_RANGE (hora ilegible, fin sin inicio o fin no posterior al inicio). Las fechas y el horario solo se guardan en las notas. p_position null: al final de la pizarra propia en el alta, sin cambio en la edición. No toca el estado (status). Devuelve la fila.';

-- Cambia el estado de cualquier elemento (D-07): pending, done o cancelled. Mismos permisos que
-- tenía set_agenda_item_resolved: el autor o un destinatario con quien se compartió.
create function public.set_agenda_item_status(p_id uuid, p_status text)
returns public.agenda_items
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
begin
  perform app.require_role('owner', 'admin');

  if p_status is null or p_status not in ('pending', 'done', 'cancelled') then
    raise exception using errcode = 'P0001',
      message = 'El estado tiene que ser pendiente, resuelto o cancelado.', hint = 'INVALID_STATUS';
  end if;

  select * into v_item from public.agenda_items i
  where i.id = p_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;
  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  return app.agenda_apply_status(v_item, p_status);
end;
$$;

comment on function public.set_agenda_item_status(uuid, text) is
  'Cambia el estado de un elemento de la Agenda (0099, D-07): pending (pendiente), done (resuelto, tilde verde) o cancelled (cancelado, cruz roja). Solo O, A; el autor o un destinatario (AP-12), para el resto AGENDA_ITEM_NOT_FOUND. INVALID_STATUS si el estado no es uno de los tres. No cambia los colores (D-08). Mantiene resolved (= status done) y resolved_at (instante del cambio a resuelto o cancelado; null si vuelve a pendiente). Pedir el estado que ya tiene no cambia nada. Devuelve la fila.';

revoke execute on function public.set_agenda_item_status(uuid, text) from public, anon;
grant execute on function public.set_agenda_item_status(uuid, text) to authenticated;

-- Envoltorio de compatibilidad: true = resuelto, false = pendiente (solo si estaba resuelto).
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
  'Envoltorio de set_agenda_item_status (0092, AG-12; 0095, P40; reescrita en 0099, P44): true pasa a resuelto (done); false vuelve a pendiente si estaba resuelto (un cancelado sigue cancelado). Ya no toca colores. Mismos permisos y errores: solo O, A; autor o destinatario; AGENDA_ITEM_NOT_FOUND. Devuelve la fila.';

-- La copia sale pendiente y sin compartir. En las notas se copia el horario pero no las fechas
-- (la copia es de otro mes; las fechas no se trasladan). Ya no hay regla del verde.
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

  insert into public.agenda_items (
    kind, month, day, slot, position, work_type, time_text, place, client_person, people,
    place_name, client_name, address, days_hours, budget, observation, body,
    time_from, time_to,
    border_color, fill_color,
    client_id, copied_from, owner_id, created_by, updated_by
  ) values (
    v_src.kind, v_next, v_day, v_src.slot,
    (select coalesce(max(i.position), -1) + 1 from public.agenda_items i
      where i.month = v_next and i.kind = v_src.kind and i.owner_id = auth.uid()),
    v_src.work_type, v_src.time_text, v_src.place, v_src.client_person, v_src.people,
    v_src.place_name, v_src.client_name, v_src.address, v_src.days_hours, v_src.budget, v_src.observation, v_src.body,
    v_src.time_from, v_src.time_to,
    v_src.border_color, v_src.fill_color,
    null, v_src.id, auth.uid(), auth.uid(), auth.uid()
  ) returning * into v_new;

  return v_new;
end;
$$;

comment on function public.duplicate_agenda_item_to_next_month(uuid) is
  'Copia un elemento al mes siguiente (0092, AG-13; 0095, P40, AP-05/AP-15; reescrita en 0099, P44). Solo O, A; el autor o un destinatario, para el resto AGENDA_ITEM_NOT_FOUND. La copia es de quien duplica (owner_id = auth.uid()), sin compartir; sale pendiente (status pending), con los mismos colores del original (sin regla del verde), sin client_id, con copied_from = original y position al final de su pizarra. Evento: mismo número de día o el último del mes siguiente (31 oct a 30 nov). Nuevo: misma columna. Nota: copia el horario (time_from y time_to) pero no remind_from ni remind_to. Devuelve la fila nueva.';

comment on function public.mark_agenda_item_client(uuid, uuid) is
  'Vincula un bloque de Nuevos con el cliente creado a partir de él y lo marca como resuelto (status done) (0092, AG-09; 0095, P40; 0099: ya no cambia colores). Solo O, A; el autor o un destinatario, para el resto AGENDA_ITEM_NOT_FOUND. INVALID_AGENDA_KIND si no es kind nuevo, CLIENT_NOT_FOUND. Devuelve la fila.';

-- =============================================================================================
-- 2. AVISOS Y ANUNCIOS: VIDEO E IMÁGENES
-- =============================================================================================

alter table public.announcements add column video_id text;

alter table public.announcements
  add constraint announcements_video_id_check check (video_id is null or video_id ~ '^[A-Za-z0-9_-]{11}$');

comment on column public.announcements.video_id is
  'Identificador de 11 caracteres de un video de YouTube (0099, D-13). Opcional; se guarda solo el identificador, no el enlace. Cambiarlo cuenta como cambio del aviso (content_updated_at, D-15).';

create table public.announcement_images (
  id uuid primary key default gen_random_uuid(),
  announcement_id uuid not null references public.announcements (id),
  storage_path text not null,
  thumb_path text,
  width integer not null,
  height integer not null,
  size_bytes integer not null,
  position smallint not null,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  constraint announcement_images_position_check check (position between 0 and 2),
  constraint announcement_images_size_check check (width > 0 and height > 0 and size_bytes > 0),
  constraint announcement_images_position_unique unique (announcement_id, position),
  constraint announcement_images_path_unique unique (storage_path)
);

comment on table public.announcement_images is
  'Imágenes de un aviso o anuncio (0099, D-10 a D-12): hasta 3 por aviso (position 0 a 2, única por aviso), comprimidas en el dispositivo, en el bucket privado announcement-media. Se leen con la misma RLS que el aviso (la persona destinataria o dueño/administrador) y se escriben solo con add_announcement_image y remove_announcement_image. Se conservan mientras exista el aviso (D-16).';
comment on column public.announcement_images.storage_path is 'Ruta en el bucket announcement-media: {announcement_id}/{nombre}.{jpg|png|webp}.';
comment on column public.announcement_images.thumb_path is 'Ruta de la miniatura en el mismo bucket (D-12), opcional; el celular la usa en la tarjeta y baja la imagen completa solo al tocarla.';
comment on column public.announcement_images.size_bytes is 'Tamaño en bytes de la imagen completa (no incluye la miniatura).';
comment on column public.announcement_images.position is 'Orden de la imagen en el aviso: 0, 1 o 2.';

alter table public.announcement_images enable row level security;

-- Lectura: dueño/administrador, o quien puede ver el aviso (la RLS de announcements decide: el
-- aviso tiene que estar vigente y no archivado y la persona tiene que ser su destinataria, 0042).
create policy announcement_images_select
  on public.announcement_images for select to authenticated
  using (
    (select app.is_admin())
    or exists (select 1 from public.announcements a where a.id = announcement_images.announcement_id)
  );

revoke all on public.announcement_images from public, anon, authenticated;
grant select on public.announcement_images to authenticated;

-- Bucket privado (D-11). 5 MB por archivo (la app los comprime a unos 300 KB); jpg, png y webp.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('announcement-media', 'announcement-media', false, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;

-- Lectura de objetos: dueño/administrador, o quien ve la imagen en announcement_images (se
-- evalúa con la RLS de esa tabla, que a su vez usa la del aviso).
create policy announcement_media_select
  on storage.objects for select to authenticated
  using (
    bucket_id = 'announcement-media'
    and (
      (select app.is_admin())
      or exists (
        select 1 from public.announcement_images i
        where name in (i.storage_path, i.thumb_path)
      )
    )
  );

-- Escritura: quienes administran avisos (hoy dueño y administradores, como create_announcement).
-- Sin política de update: no se pisan archivos.
create policy announcement_media_insert
  on storage.objects for insert to authenticated
  with check (bucket_id = 'announcement-media' and (select app.is_admin()));

create policy announcement_media_delete
  on storage.objects for delete to authenticated
  using (bucket_id = 'announcement-media' and (select app.is_admin()));

-- Altas y cambios con video. Se reemplazan las funciones de 0042 (cambia la firma): se eliminan las
-- viejas para no dejar dos versiones y evitar la ambigüedad en PostgREST.
drop function public.create_announcement(text, text, public.announcement_audience, date, uuid[]);
drop function public.update_announcement(uuid, text, text, public.announcement_audience, date, uuid[]);

-- Normaliza y valida el video: null o vacío = sin video; si no, 11 caracteres de YouTube.
create function app.normalize_video_id(p_video_id text)
returns text
language plpgsql
immutable
set search_path = public, app, pg_temp
as $$
declare
  v text := nullif(btrim(p_video_id), '');
begin
  if v is not null and v !~ '^[A-Za-z0-9_-]{11}$' then
    raise exception using errcode = 'P0001',
      message = 'Por ahora solo se aceptan videos de YouTube.', hint = 'INVALID_VIDEO_ID';
  end if;
  return v;
end;
$$;

comment on function app.normalize_video_id(text) is
  'Auxiliar de create/update_announcement (0099, D-13): devuelve null si el texto es null o vacío; si no, exige exactamente 11 caracteres [A-Za-z0-9_-] (INVALID_VIDEO_ID).';

revoke execute on function app.normalize_video_id(text) from public, anon, authenticated;

create function public.create_announcement(
  p_title text,
  p_body text,
  p_audience public.announcement_audience,
  p_visible_until date default null,
  p_recipient_ids uuid[] default null,
  p_video_id text default null
)
returns public.announcements
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_title text := btrim(p_title);
  v_body text := btrim(p_body);
  v_video text;
  v_row public.announcements;
begin
  perform app.require_admin();

  if v_title is null or v_title = '' then
    raise exception using errcode = 'P0001', message = 'Escribí un título para el anuncio.', hint = 'TITLE_REQUIRED';
  end if;
  if char_length(v_title) > 120 then
    raise exception using errcode = 'P0001', message = 'El título puede tener hasta 120 caracteres.', hint = 'TITLE_TOO_LONG';
  end if;
  if v_body is null or v_body = '' then
    raise exception using errcode = 'P0001', message = 'Escribí el texto del anuncio.', hint = 'BODY_REQUIRED';
  end if;
  if char_length(v_body) > 2000 then
    raise exception using errcode = 'P0001', message = 'El texto puede tener hasta 2000 caracteres.', hint = 'BODY_TOO_LONG';
  end if;
  if p_audience is null then
    raise exception using errcode = 'P0001', message = 'Elegí a quién va dirigido el anuncio.', hint = 'AUDIENCE_REQUIRED';
  end if;
  if p_visible_until is not null and p_visible_until < app.today() then
    raise exception using errcode = 'P0001', message = 'La fecha «hasta» no puede ser anterior a hoy.', hint = 'VISIBLE_UNTIL_IN_PAST';
  end if;
  v_video := app.normalize_video_id(p_video_id);

  insert into public.announcements (title, body, audience, visible_until, video_id, created_by, updated_by)
  values (v_title, v_body, p_audience, p_visible_until, v_video, auth.uid(), auth.uid())
  returning * into v_row;

  perform app.set_announcement_recipients(v_row.id, p_audience, p_recipient_ids);

  return v_row;
end;
$$;

comment on function public.create_announcement(text, text, public.announcement_audience, date, uuid[], text) is
  'Publica un anuncio (0042, AJ2-03; p_video_id desde 0099, D-13). O, A; FORBIDDEN si no. TITLE_REQUIRED/TITLE_TOO_LONG (120), BODY_REQUIRED/BODY_TOO_LONG (2000), AUDIENCE_REQUIRED, VISIBLE_UNTIL_IN_PAST (anterior a hoy en Buenos Aires), RECIPIENTS_REQUIRED (custom sin personas), RECIPIENT_INVALID (inactiva o sin rol employee/supervisor), INVALID_VIDEO_ID (p_video_id no es null/vacío ni exactamente 11 caracteres de YouTube). Fuera de custom se ignoran los destinatarios. Las imágenes se agregan después con add_announcement_image. Devuelve la fila.';

create function public.update_announcement(
  p_id uuid,
  p_title text,
  p_body text,
  p_audience public.announcement_audience,
  p_visible_until date default null,
  p_recipient_ids uuid[] default null,
  p_video_id text default null
)
returns public.announcements
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_title text := btrim(p_title);
  v_body text := btrim(p_body);
  v_video text;
  v_old public.announcements;
  v_row public.announcements;
begin
  perform app.require_admin();

  select * into v_old from public.announcements where id = p_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'No encontramos ese anuncio.', hint = 'ANNOUNCEMENT_NOT_FOUND';
  end if;
  if v_old.archived_at is not null then
    raise exception using errcode = 'P0001', message = 'El anuncio está archivado y no se puede editar.', hint = 'ANNOUNCEMENT_ARCHIVED';
  end if;

  if v_title is null or v_title = '' then
    raise exception using errcode = 'P0001', message = 'Escribí un título para el anuncio.', hint = 'TITLE_REQUIRED';
  end if;
  if char_length(v_title) > 120 then
    raise exception using errcode = 'P0001', message = 'El título puede tener hasta 120 caracteres.', hint = 'TITLE_TOO_LONG';
  end if;
  if v_body is null or v_body = '' then
    raise exception using errcode = 'P0001', message = 'Escribí el texto del anuncio.', hint = 'BODY_REQUIRED';
  end if;
  if char_length(v_body) > 2000 then
    raise exception using errcode = 'P0001', message = 'El texto puede tener hasta 2000 caracteres.', hint = 'BODY_TOO_LONG';
  end if;
  if p_audience is null then
    raise exception using errcode = 'P0001', message = 'Elegí a quién va dirigido el anuncio.', hint = 'AUDIENCE_REQUIRED';
  end if;
  -- Al editar solo se rechaza una fecha pasada si cambió (se puede corregir un anuncio vencido sin tocar la fecha).
  if p_visible_until is not null and p_visible_until < app.today()
     and p_visible_until is distinct from v_old.visible_until then
    raise exception using errcode = 'P0001', message = 'La fecha «hasta» no puede ser anterior a hoy.', hint = 'VISIBLE_UNTIL_IN_PAST';
  end if;
  v_video := app.normalize_video_id(p_video_id);

  update public.announcements
  set title = v_title,
      body = v_body,
      audience = p_audience,
      visible_until = p_visible_until,
      video_id = v_video,
      content_updated_at = case
        when v_title is distinct from v_old.title or v_body is distinct from v_old.body
             or v_video is distinct from v_old.video_id
          then clock_timestamp() else v_old.content_updated_at end,
      updated_by = auth.uid()
  where id = p_id
  returning * into v_row;

  perform app.set_announcement_recipients(p_id, p_audience, p_recipient_ids);

  return v_row;
end;
$$;

comment on function public.update_announcement(uuid, text, text, public.announcement_audience, date, uuid[], text) is
  'Edita un anuncio reemplazando todos sus campos (0042, AJ2-03; p_video_id desde 0099, D-13/D-15). O, A. ANNOUNCEMENT_NOT_FOUND, ANNOUNCEMENT_ARCHIVED y las validaciones de create_announcement (VISIBLE_UNTIL_IN_PAST solo si la fecha cambia; INVALID_VIDEO_ID). Como reemplaza todo, omitir p_video_id quita el video. Si cambia el título, el texto o el video, las lecturas anteriores dejan de contar (content_updated_at) pero se conservan. No toca las imágenes (add_announcement_image / remove_announcement_image). Devuelve la fila.';

revoke execute on function public.create_announcement(text, text, public.announcement_audience, date, uuid[], text) from public, anon;
grant execute on function public.create_announcement(text, text, public.announcement_audience, date, uuid[], text) to authenticated;
revoke execute on function public.update_announcement(uuid, text, text, public.announcement_audience, date, uuid[], text) from public, anon;
grant execute on function public.update_announcement(uuid, text, text, public.announcement_audience, date, uuid[], text) to authenticated;

-- Agrega una imagen ya subida al bucket announcement-media (el front sube el archivo con su
-- sesión y después llama a esta RPC). Máximo 3 por aviso; ocupa la primera posición libre.
create function public.add_announcement_image(
  p_announcement_id uuid,
  p_storage_path text,
  p_width integer,
  p_height integer,
  p_size_bytes integer,
  p_thumb_path text default null
)
returns public.announcement_images
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_a public.announcements;
  v_path text := btrim(p_storage_path);
  v_thumb text := nullif(btrim(p_thumb_path), '');
  v_pos smallint;
  v_row public.announcement_images;
begin
  perform app.require_admin();

  select * into v_a from public.announcements where id = p_announcement_id for update;
  if not found then
    raise exception using errcode = 'P0001', message = 'No encontramos ese anuncio.', hint = 'ANNOUNCEMENT_NOT_FOUND';
  end if;
  if v_a.archived_at is not null then
    raise exception using errcode = 'P0001', message = 'El anuncio está archivado y no se puede editar.', hint = 'ANNOUNCEMENT_ARCHIVED';
  end if;

  if v_path is null or v_path = ''
     or v_path not like p_announcement_id::text || '/%'
     or (v_thumb is not null and v_thumb not like p_announcement_id::text || '/%') then
    raise exception using errcode = 'P0001',
      message = 'La ruta de la imagen no corresponde a este anuncio.', hint = 'INVALID_IMAGE_PATH';
  end if;

  if p_width is null or p_height is null or p_size_bytes is null
     or p_width <= 0 or p_height <= 0 or p_size_bytes <= 0 then
    raise exception using errcode = 'P0001',
      message = 'Faltan el ancho, el alto o el tamaño de la imagen.', hint = 'INVALID_IMAGE';
  end if;

  if not exists (
    select 1 from storage.objects o where o.bucket_id = 'announcement-media' and o.name = v_path
  ) then
    raise exception using errcode = 'P0001',
      message = 'La imagen todavía no está subida. Probá de nuevo.', hint = 'IMAGE_NOT_UPLOADED';
  end if;

  select min(g.p)::smallint into v_pos
  from generate_series(0, 2) as g(p)
  where not exists (
    select 1 from public.announcement_images i where i.announcement_id = p_announcement_id and i.position = g.p
  );
  if v_pos is null then
    raise exception using errcode = 'P0001',
      message = 'Cada anuncio puede tener hasta 3 imágenes.', hint = 'IMAGES_LIMIT_REACHED';
  end if;

  begin
    insert into public.announcement_images (
      announcement_id, storage_path, thumb_path, width, height, size_bytes, position, created_by
    )
    values (p_announcement_id, v_path, v_thumb, p_width, p_height, p_size_bytes, v_pos, auth.uid())
    returning * into v_row;
  exception when unique_violation then
    raise exception using errcode = 'P0001',
      message = 'Esa imagen ya está en un anuncio.', hint = 'IMAGE_ALREADY_ADDED';
  end;

  update public.announcements
  set content_updated_at = clock_timestamp(), updated_by = auth.uid()
  where id = p_announcement_id;

  return v_row;
end;
$$;

comment on function public.add_announcement_image(uuid, text, integer, integer, integer, text) is
  'Agrega una imagen a un anuncio (0099, D-10, D-15). O, A (FORBIDDEN si no). El archivo (y la miniatura p_thumb_path, opcional) ya tienen que estar subidos al bucket announcement-media con la ruta {announcement_id}/{nombre}.{jpg|png|webp}. Ocupa la primera posición libre de 0 a 2. Cuenta como cambio del anuncio: actualiza content_updated_at (todos vuelven a tocar «Entendido»). Errores: ANNOUNCEMENT_NOT_FOUND, ANNOUNCEMENT_ARCHIVED, INVALID_IMAGE_PATH (la ruta no empieza con el id del anuncio), INVALID_IMAGE (ancho, alto o tamaño faltantes o no positivos), IMAGE_NOT_UPLOADED (el objeto no está en el bucket), IMAGES_LIMIT_REACHED (ya tiene 3), IMAGE_ALREADY_ADDED. Devuelve la fila de announcement_images.';

revoke execute on function public.add_announcement_image(uuid, text, integer, integer, integer, text) from public, anon;
grant execute on function public.add_announcement_image(uuid, text, integer, integer, integer, text) to authenticated;

-- Quita una imagen del anuncio. El archivo del bucket lo borra el front con la API de Storage
-- (política announcement_media_delete): borrar filas de storage.objects por SQL dejaría el archivo
-- físico huérfano. Devuelve la fila con las rutas para que el front sepa qué borrar.
create function public.remove_announcement_image(p_image_id uuid)
returns public.announcement_images
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_row public.announcement_images;
  v_a public.announcements;
begin
  perform app.require_admin();

  select * into v_row from public.announcement_images where id = p_image_id for update;
  if v_row.id is null then
    raise exception using errcode = 'P0001', message = 'No encontramos esa imagen.', hint = 'IMAGE_NOT_FOUND';
  end if;

  select * into v_a from public.announcements where id = v_row.announcement_id for update;
  if v_a.archived_at is not null then
    raise exception using errcode = 'P0001', message = 'El anuncio está archivado y no se puede editar.', hint = 'ANNOUNCEMENT_ARCHIVED';
  end if;

  delete from public.announcement_images where id = p_image_id;

  update public.announcements
  set content_updated_at = clock_timestamp(), updated_by = auth.uid()
  where id = v_row.announcement_id;

  return v_row;
end;
$$;

comment on function public.remove_announcement_image(uuid) is
  'Quita una imagen de un anuncio (0099, D-10, D-15). O, A (FORBIDDEN si no). Borra la fila de announcement_images y actualiza content_updated_at. Devuelve la fila borrada (storage_path y thumb_path) para que el front elimine los archivos del bucket announcement-media con la API de Storage. Errores: IMAGE_NOT_FOUND, ANNOUNCEMENT_ARCHIVED.';

revoke execute on function public.remove_announcement_image(uuid) from public, anon;
grant execute on function public.remove_announcement_image(uuid) to authenticated;

-- Vistas de lectura: se suman al final video_id e images (arreglo jsonb ordenado por position con
-- {id, storage_path, thumb_path, width, height, size_bytes, position}). Siguen siendo
-- security_invoker: la RLS de announcement_images aplica a quien lee.
create or replace view public.v_my_announcements
with (security_invoker = true)
as
select
  a.id,
  a.title,
  a.body,
  a.audience,
  a.visible_until,
  a.created_at,
  a.content_updated_at,
  case when r.read_at >= a.content_updated_at then r.read_at end as read_at,
  (r.read_at is not null and r.read_at < a.content_updated_at) as was_edited,
  a.video_id,
  coalesce((
    select jsonb_agg(
             jsonb_build_object(
               'id', i.id, 'storage_path', i.storage_path, 'thumb_path', i.thumb_path,
               'width', i.width, 'height', i.height, 'size_bytes', i.size_bytes, 'position', i.position
             ) order by i.position)
    from public.announcement_images i
    where i.announcement_id = a.id
  ), '[]'::jsonb) as images
from public.announcements a
left join public.announcement_reads r
  on r.announcement_id = a.id and r.profile_id = app.current_uid()
where a.archived_at is null
  and (a.visible_until is null or a.visible_until >= app.today())
  and app.announcement_targets_me(a.id, a.audience);

comment on view public.v_my_announcements is
  'Anuncios vigentes y no archivados que le corresponden a la persona de la sesión, con su read_at (null = falta el «Entendido»). Portada del celular: where read_at is null (0042, AJ2-03). Un administrador solo ve acá los que le corresponden como empleado/supervisor. Desde 0099: video_id (YouTube, 11 caracteres o null) e images (jsonb: arreglo de {id, storage_path, thumb_path, width, height, size_bytes, position} por position; se firman con la sesión de la persona en el bucket announcement-media).';

create or replace view public.v_announcements_admin
with (security_invoker = true)
as
select
  a.id,
  a.title,
  a.body,
  a.audience,
  a.visible_until,
  a.created_at,
  a.updated_at,
  a.content_updated_at,
  a.archived_at,
  a.created_by,
  nullif(btrim(coalesce(cp.first_name, '') || ' ' || coalesce(cp.last_name, '')), '') as created_by_name,
  case
    when a.archived_at is not null then 'archived'
    when a.visible_until is not null and a.visible_until < app.today() then 'expired'
    else 'active'
  end as status,
  c.recipient_count,
  c.read_count,
  a.video_id,
  coalesce((
    select jsonb_agg(
             jsonb_build_object(
               'id', i.id, 'storage_path', i.storage_path, 'thumb_path', i.thumb_path,
               'width', i.width, 'height', i.height, 'size_bytes', i.size_bytes, 'position', i.position
             ) order by i.position)
    from public.announcement_images i
    where i.announcement_id = a.id
  ), '[]'::jsonb) as images
from public.announcements a
left join public.profiles cp on cp.id = a.created_by
cross join lateral (
  select count(*)::int as recipient_count, count(vr.read_at)::int as read_count
  from public.v_announcement_recipients vr
  where vr.announcement_id = a.id
) c
where app.is_admin();

comment on view public.v_announcements_admin is
  'Anuncios para administración (todos, también archivados y vencidos) con status, cantidad de destinatarios y de lecturas (0042, AJ2-03). Destinatarios = personas activas en este momento. Solo dueño/administrador. Desde 0099: video_id e images (como en v_my_announcements).';

-- storage_usage (0047) suma storage.objects de todos los buckets: las imágenes de avisos ya entran
-- en el medidor de espacio sin cambios (D-16).

-- =============================================================================================
-- 3. INSUMOS: EL COORDINADOR VE Y RESUELVE LOS AVISOS DE FALTANTE (OS-06)
-- =============================================================================================

-- Avisos de faltante abiertos de TODAS las personas (D-19), sin precios ni stock. Solo
-- coordinador, dueño y administradores; para el resto devuelve cero filas. Definidor: lee
-- supplies, que es solo de administración.
create function app.open_shortage_reports()
returns table (
  id uuid,
  supply_id uuid,
  supply_code text,
  supply_label text,
  description text,
  reported_by uuid,
  reported_by_name text,
  shift_id uuid,
  shift_date date,
  start_time time,
  end_time time,
  site_id uuid,
  site_name text,
  client_name text,
  comment text,
  status public.supply_shortage_status,
  created_at timestamptz
)
language sql
stable
security definer
set search_path = public, app, pg_temp
as $$
  select
    r.id,
    r.supply_id,
    s.code,
    s.name || coalesce(' ' || nullif(btrim(s.presentation), ''), ''),
    r.description,
    r.reported_by,
    nullif(btrim(coalesce(rp.first_name, '') || ' ' || coalesce(rp.last_name, '')), ''),
    r.shift_id,
    sh.shift_date,
    sh.start_time,
    sh.end_time,
    r.site_id,
    si.name,
    coalesce(nullif(cl.trade_name, ''), cl.legal_name),
    r.comment,
    r.status,
    r.created_at
  from public.supply_shortage_reports r
  left join public.supplies s on s.id = r.supply_id
  left join public.shifts sh on sh.id = r.shift_id
  left join public.sites si on si.id = r.site_id
  left join public.clients cl on cl.id = si.client_id
  left join public.profiles rp on rp.id = r.reported_by
  where r.status = 'open'
    and app.current_uid() is not null
    and (app.has_role('supervisor') or app.is_admin())
  order by r.created_at desc;
$$;

comment on function app.open_shortage_reports() is
  'Avisos de faltante abiertos de todas las personas (0099, OS-06, D-19), sin precios ni stock. Solo coordinador, dueño y administradores; el resto recibe cero filas. Definidor (lee supplies, que es solo de administración). Interna: la lee v_open_shortage_reports.';

revoke execute on function app.open_shortage_reports() from public, anon;
grant execute on function app.open_shortage_reports() to authenticated, service_role;

create view public.v_open_shortage_reports with (security_invoker = true) as
select * from app.open_shortage_reports();

comment on view public.v_open_shortage_reports is
  'Avisos de faltante ABIERTOS de todas las personas para la pestaña Insumos del coordinador (0099, OS-06, D-19): id, artículo (supply_id, supply_code, supply_label) o texto libre (description), quién avisó (reported_by, reported_by_name), turno (shift_id, shift_date, start_time, end_time) o sede (site_id, site_name, client_name), comentario, status y created_at, del más nuevo al más viejo. Sin precios ni stock (IS-20). Solo coordinador, dueño y administradores; el resto, cero filas. Para «Entregar»: register_withdrawal con p_person_id = reported_by y p_shortage_report_id = id.';

revoke all on public.v_open_shortage_reports from public, anon, authenticated;
grant select on public.v_open_shortage_reports to authenticated;

-- Resolución común (la usan resolve_supply_shortage y register_withdrawal). Sin permisos: los
-- validan quienes la llaman. La fila ya tiene que estar bloqueada.
create function app.shortage_resolve(p_report_id uuid, p_note text)
returns public.supply_shortage_reports
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_row public.supply_shortage_reports;
begin
  select * into v_row from public.supply_shortage_reports where id = p_report_id for update;
  if v_row.id is null then
    raise exception using errcode = 'P0001', message = 'El aviso no existe.', hint = 'SHORTAGE_NOT_FOUND';
  end if;
  if v_row.status = 'resolved' then
    raise exception using errcode = 'P0001', message = 'Ese aviso ya está resuelto.', hint = 'SHORTAGE_ALREADY_RESOLVED';
  end if;

  update public.supply_shortage_reports
  set status = 'resolved', resolved_by = auth.uid(), resolved_at = now(),
      resolution_note = btrim(p_note), updated_by = auth.uid()
  where id = p_report_id
  returning * into v_row;

  return v_row;
end;
$$;

comment on function app.shortage_resolve(uuid, text) is
  'Uso interno (0099): resuelve un aviso de faltante abierto con una nota ya validada (SHORTAGE_NOT_FOUND, SHORTAGE_ALREADY_RESOLVED). No valida permisos.';

revoke execute on function app.shortage_resolve(uuid, text) from public, anon, authenticated;

-- D-20: ahora también el coordinador.
create or replace function public.resolve_supply_shortage(p_report_id uuid, p_note text)
returns public.supply_shortage_reports
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.require_role('owner', 'admin', 'supervisor');

  if nullif(btrim(p_note), '') is null then
    raise exception using errcode = 'P0001',
      message = 'Escribí una nota de resolución (por ejemplo, «Se compró» o «Hay en el depósito»).',
      hint = 'NOTE_REQUIRED';
  end if;
  perform app.check_text_max(p_note, 500, 'Nota de resolución');

  return app.shortage_resolve(p_report_id, p_note);
end;
$$;

comment on function public.resolve_supply_shortage(uuid, text) is
  'Resuelve un aviso de faltante con una nota (0070, IS-21, IS-29; tope en 0073; coordinador desde 0099, D-20). Dueño, administradores (sin exigir manage_stock) y coordinadores; el empleado recibe FORBIDDEN. La nota tiene hasta 500 caracteres. Devuelve la fila. Errores: FORBIDDEN, NOTE_REQUIRED, TEXT_TOO_LONG, SHORTAGE_NOT_FOUND, SHORTAGE_ALREADY_RESOLVED.';

-- register_withdrawal: suma p_shortage_report_id y el retiro en nombre de otra persona del
-- coordinador. Cambia la firma (6 parámetros): se elimina la de 5 para no dejar ambigüedad.
-- El parámetro del retiro en nombre de otra persona sigue llamándose p_person_id (así lo usa el
-- front desde 0070).
drop function public.register_withdrawal(jsonb, uuid, uuid, text, uuid);

create function public.register_withdrawal(
  p_lines jsonb,
  p_shift_id uuid default null,
  p_site_id uuid default null,
  p_note text default null,
  p_person_id uuid default null,
  p_shortage_report_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_uid uuid := app.current_uid();
  v_self boolean;
  v_restricted boolean;
  v_person uuid;
  v_site uuid;
  v_id uuid;
  v_report public.supply_shortage_reports;
  v_note text;
  v_result jsonb;
begin
  if v_uid is null then
    raise exception using errcode = 'P0001', message = 'No tenés permiso para hacer esto.', hint = 'FORBIDDEN';
  end if;

  v_self := (p_person_id is null or p_person_id = v_uid);

  if v_self then
    if not (app.has_role('employee') or app.has_role('supervisor')) then
      if app.is_admin() then
        raise exception using errcode = 'P0001', message = 'Indicá quién retira.', hint = 'PERSON_REQUIRED';
      end if;
      raise exception using errcode = 'P0001', message = 'No tenés permiso para hacer esto.', hint = 'FORBIDDEN';
    end if;
    v_person := v_uid;
    v_restricted := true;
  else
    -- En nombre de otra persona: la administración con manage_stock (opciones de administración,
    -- IS-35) o el coordinador (sus propias opciones: todos los turnos de hoy a +7 y todas las
    -- sedes activas, IS-12; D-21).
    if app.has_capability('manage_stock') then
      v_restricted := false;
    elsif app.has_role('supervisor') then
      v_restricted := true;
    else
      raise exception using errcode = 'P0001', message = 'No tenés permiso para hacer esto.', hint = 'FORBIDDEN';
    end if;

    if not exists (
      select 1
      from public.profiles p
      where p.id = p_person_id and p.is_active and p.deleted_at is null
        and exists (
          select 1 from public.user_roles ur
          where ur.profile_id = p.id and ur.role in ('employee', 'supervisor')
        )
    ) then
      raise exception using errcode = 'P0001',
        message = 'La persona no existe, está inactiva o no es empleado ni coordinador.',
        hint = 'PERSON_NOT_FOUND';
    end if;
    v_person := p_person_id;
  end if;

  -- Resolver un aviso de faltante es del coordinador y de la administración (D-20, D-21).
  if p_shortage_report_id is not null then
    if not (app.has_role('supervisor') or app.is_admin()) then
      raise exception using errcode = 'P0001', message = 'No tenés permiso para hacer esto.', hint = 'FORBIDDEN';
    end if;
    select * into v_report from public.supply_shortage_reports where id = p_shortage_report_id for update;
    if v_report.id is null then
      raise exception using errcode = 'P0001', message = 'El aviso no existe.', hint = 'SHORTAGE_NOT_FOUND';
    end if;
    if v_report.status = 'resolved' then
      raise exception using errcode = 'P0001', message = 'Ese aviso ya está resuelto.', hint = 'SHORTAGE_ALREADY_RESOLVED';
    end if;
  end if;

  if p_shift_id is null and p_site_id is null then
    raise exception using errcode = 'P0001', message = 'Elegí el turno o la sede para la que retirás.', hint = 'SHIFT_OR_SITE_REQUIRED';
  end if;

  v_site := app.resolve_stock_place(p_shift_id, p_site_id, v_restricted);

  if p_shift_id is null and nullif(btrim(p_note), '') is null then
    raise exception using errcode = 'P0001',
      message = 'Si no elegís un turno, escribí una observación (por ejemplo, «reposición de la semana»).',
      hint = 'NOTE_REQUIRED';
  end if;

  -- recorded_by = quien carga (D-23); person_id = quien retira.
  v_id := app.stock_post_movement(
    'withdrawal', v_uid, app.stock_lines_normalize(p_lines, -1, false),
    p_person_id => v_person, p_shift_id => p_shift_id, p_site_id => v_site, p_note => p_note
  );

  -- Sin precios ni stock resultante: lo que vuelve lo ve también el celular (IS-20).
  v_result := app.stock_movement_json(v_id, false);

  if p_shortage_report_id is not null then
    select 'Entregado: ' || string_agg(
             (-l.qty_delta)::text || ' × ' || s.name || coalesce(' ' || nullif(btrim(s.presentation), ''), ''),
             ', ' order by s.name, s.id)
      into v_note
    from public.stock_movement_lines l
    join public.supplies s on s.id = l.supply_id
    where l.movement_id = v_id;

    v_report := app.shortage_resolve(p_shortage_report_id, left(v_note, 500));
    v_result := v_result || jsonb_build_object('shortage_report', to_jsonb(v_report));
  end if;

  return v_result;
end;
$$;

comment on function public.register_withdrawal(jsonb, uuid, uuid, text, uuid, uuid) is
  'Registra un retiro de insumos y descuenta el stock en el momento (0070, 0072; IS-11 a IS-13, IS-28, IS-35; coordinador y aviso de faltante desde 0099, D-19 a D-23). Sin p_person_id (o el propio): retira la sesión, que tiene que ser empleado o coordinador (FORBIDDEN si no; PERSON_REQUIRED si es administración sin esos roles) y elige entre las opciones de su rol (v_withdrawal_shift_options / v_withdrawal_site_options). Con p_person_id de otra persona (empleado o coordinador activo, PERSON_NOT_FOUND si no): carga la administración con manage_stock (cualquier turno de -30 a +7 días, v_withdrawal_shift_options_admin) o el coordinador (sus opciones: todos los turnos de hoy a +7 días y todas las sedes activas); quien no es ninguno de los dos recibe FORBIDDEN. recorded_by = quien carga; person_id = quien retira. p_shortage_report_id (opcional; solo coordinador, dueño o administrador, FORBIDDEN si no): en la misma transacción resuelve ese aviso de faltante, que tiene que estar abierto (SHORTAGE_NOT_FOUND, SHORTAGE_ALREADY_RESOLVED), con la nota «Entregado: <cantidad × artículo>, ...» y lo devuelve en la clave shortage_report. p_lines: [{supply_id, qty (entero > 0)}]. Sin turno, p_note es obligatoria. Devuelve {"movement", "lines": [{supply_id, code, name, presentation, qty, qty_delta}], "shortage_report"?}, sin precios ni stock. Errores: FORBIDDEN, PERSON_REQUIRED, PERSON_NOT_FOUND, SHIFT_OR_SITE_REQUIRED, SHIFT_NOT_FOUND, SHIFT_NOT_AVAILABLE, SHIFT_NOT_ALLOWED, SITE_SHIFT_MISMATCH, SITE_NOT_FOUND, SITE_NOT_ALLOWED, NOTE_REQUIRED, INVALID_LINES, INVALID_QTY, DUPLICATE_SUPPLY, SUPPLY_NOT_FOUND, SUPPLY_INACTIVE, INSUFFICIENT_STOCK («No alcanza el stock de X. Consultá en la oficina.», sin la cantidad para quien no es administración), SHORTAGE_NOT_FOUND, SHORTAGE_ALREADY_RESOLVED.';

revoke execute on function public.register_withdrawal(jsonb, uuid, uuid, text, uuid, uuid) from public, anon;
grant execute on function public.register_withdrawal(jsonb, uuid, uuid, text, uuid, uuid) to authenticated, service_role;

-- ---------------------------------------------------------------------------------------------
-- Personas a las que el coordinador puede entregar insumos (D-21)
-- ---------------------------------------------------------------------------------------------
-- Lista para el selector «en nombre de» del retiro: exactamente las personas que
-- register_withdrawal acepta como p_person_id (activas, no borradas y con rol employee o
-- supervisor). El coordinador solo ve en profiles a los empleados de sus turnos (v_people_basic),
-- por eso la lectura va en una función de definidor que no expone nada más que lo listado.
create function app.withdrawal_people()
returns table (
  id uuid,
  display_name text,
  employee_number integer,
  roles text[]
)
language sql
stable
security definer
set search_path = public, app, pg_temp
as $$
  select
    p.id,
    coalesce(nullif(btrim(coalesce(p.first_name, '') || ' ' || coalesce(p.last_name, '')), ''), 'Sin nombre'),
    e.employee_number,
    array_agg(distinct case ur.role when 'supervisor' then 'coordinador' else 'empleado' end
              order by case ur.role when 'supervisor' then 'coordinador' else 'empleado' end)
  from public.profiles p
  join public.user_roles ur on ur.profile_id = p.id and ur.role in ('employee', 'supervisor')
  left join public.employees e on e.profile_id = p.id
  where p.is_active and p.deleted_at is null
    and app.current_uid() is not null
    and (app.has_role('supervisor') or app.is_admin())
  group by p.id, p.first_name, p.last_name, e.employee_number
  order by 2, p.id;
$$;

comment on function app.withdrawal_people() is
  'Personas a las que se les puede registrar un retiro en nombre de ellas (0099, D-21): activas, no borradas y con rol empleado o coordinador, igual que la validación de register_withdrawal. Solo coordinador, dueño y administradores; el resto recibe cero filas. Definidor. Interna: la lee v_withdrawal_people.';

revoke execute on function app.withdrawal_people() from public, anon;
grant execute on function app.withdrawal_people() to authenticated, service_role;

create view public.v_withdrawal_people with (security_invoker = true) as
select * from app.withdrawal_people();

comment on view public.v_withdrawal_people is
  'Personas a las que el coordinador (o la administración) puede entregarles insumos (0099, D-21): id, display_name, employee_number (legajo, null si no tiene ficha) y roles (empleado / coordinador). Solo activas con rol empleado o coordinador, las mismas que acepta register_withdrawal como p_person_id. Solo coordinador, dueño y administradores; el resto, cero filas.';

revoke all on public.v_withdrawal_people from public, anon, authenticated;
grant select on public.v_withdrawal_people to authenticated;
