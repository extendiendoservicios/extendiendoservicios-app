-- 0094_p39_paleta_32_colores.sql
-- P39 (30 nov 2026), PC-02, PC-06 y PC-07: la paleta de colores de clientes y calendarios pasa de 12 a
-- 32 índices. Los índices 0 a 11 siguen siendo los 12 de siempre (ningún dato cambia) y los 12 a 31 son
-- los 20 colores de la Agenda. Esta migración hace:
--   1. clients.calendar_color: el check pasa a 0..31 y se ajusta su comentario.
--   2. app.next_client_calendar_color (0067): elige el índice menos usado entre 0 y 31 y, ante empate,
--      el más bajo (con el mismo advisory lock). El trigger app.assign_client_calendar_color (0067)
--      delega en ella y no cambia.
--   3. employee_calendar_notes.color: el check pasa a 0..31.
--   4. save_employee_calendar_note (0088): acepta color de 0 a 31.
--   5. save_employee_week_board (0087): color_index acepta de 0 a 31 (sigue sin uso desde 0088, D-05).
-- Los grants no cambian (create or replace conserva los de cada función).

-- ---------------------------------------------------------------------------------------------
-- 1. clients.calendar_color
-- ---------------------------------------------------------------------------------------------

alter table public.clients drop constraint clients_calendar_color_check;
alter table public.clients
  add constraint clients_calendar_color_check check (calendar_color between 0 and 31);

comment on column public.clients.calendar_color is
  'Índice (0..31) del color del cliente en los calendarios (0066, P24.8; paleta de 32 colores desde 0094, P39): 0 a 11 son los clásicos y 12 a 31 los de la Agenda. La paleta vive en el frontend. Es la ÚNICA fuente de color: el cronograma semanal de la ficha y el calendario del mes lo usan. Se asigna al crear el cliente (el menos usado, ante empate el más bajo) y dueño y administradores lo actualizan con update sobre clients (política clients_write_admin).';

-- ---------------------------------------------------------------------------------------------
-- 2. Asignación automática entre 0 y 31
-- ---------------------------------------------------------------------------------------------

create or replace function app.next_client_calendar_color()
returns smallint
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_color smallint;
begin
  -- Evita que dos altas simultáneas elijan el mismo índice.
  perform pg_advisory_xact_lock(hashtext('clients.calendar_color'));

  select g.i::smallint into v_color
  from generate_series(0, 31) as g(i)
  left join (
    select c.calendar_color as color, count(*) as n
    from public.clients c
    group by c.calendar_color
  ) u on u.color = g.i
  order by coalesce(u.n, 0), g.i
  limit 1;

  return v_color;
end;
$$;

comment on function app.next_client_calendar_color() is
  'Índice 0..31 de color de calendario menos usado entre todos los clientes (activos, inactivos y dados de baja) y, ante empate, el más bajo (0067, P24.8; 0..31 desde 0094, P39). Es el valor por defecto de clients.calendar_color y lo usa el trigger de asignación.';

comment on function app.assign_client_calendar_color() is
  'Trigger before insert de clients (0066, P24.8): si calendar_color viene null (explícito), asigna app.next_client_calendar_color() (índice 0..31 menos usado desde 0094, P39). Desde 0067 la columna ya tiene ese valor por defecto, así que el trigger solo cubre el null explícito. Un valor explícito se respeta.';

-- ---------------------------------------------------------------------------------------------
-- 3. employee_calendar_notes.color
-- ---------------------------------------------------------------------------------------------

alter table public.employee_calendar_notes drop constraint employee_calendar_notes_color_check;
alter table public.employee_calendar_notes
  add constraint employee_calendar_notes_color_check check (color is null or color between 0 and 31);

comment on column public.employee_calendar_notes.color is
  'Color de la celda, índice 0 a 31 (el mismo rango que clients.calendar_color; 0 a 11 hasta 0088, 0 a 31 desde 0094, P39); null = sin color.';

-- ---------------------------------------------------------------------------------------------
-- 4. save_employee_calendar_note (versión de 0088, rango 0 a 31)
-- ---------------------------------------------------------------------------------------------

create or replace function public.save_employee_calendar_note(
  p_note_id uuid,
  p_employee_id uuid,
  p_date date,
  p_body text,
  p_color smallint default null
)
returns public.employee_calendar_notes
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_note public.employee_calendar_notes;
  v_body text := nullif(btrim(p_body), '');
begin
  perform app.require_role('owner', 'admin');

  if not exists (
    select 1 from public.employees e where e.profile_id = p_employee_id and e.deleted_at is null
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a esa persona.',
      hint = 'EMPLOYEE_NOT_FOUND';
  end if;

  if p_date is null then
    raise exception using
      errcode = 'P0001',
      message = 'Elegí el día de la observación.',
      hint = 'INVALID_DATE';
  end if;

  if v_body is null or char_length(v_body) > 500 then
    raise exception using
      errcode = 'P0001',
      message = 'La observación tiene que tener entre 1 y 500 caracteres.',
      hint = 'INVALID_NOTE_BODY';
  end if;

  if p_color is not null and (p_color < 0 or p_color > 31) then
    raise exception using
      errcode = 'P0001',
      message = 'El color tiene que ser un número de 0 a 31.',
      hint = 'INVALID_COLOR';
  end if;

  if p_note_id is null then
    insert into public.employee_calendar_notes (employee_id, note_date, body, color, created_by, updated_by)
    values (p_employee_id, p_date, v_body, p_color, auth.uid(), auth.uid())
    returning * into v_note;
  else
    update public.employee_calendar_notes
    set note_date = p_date, body = v_body, color = p_color, updated_by = auth.uid()
    where id = p_note_id and employee_id = p_employee_id and deleted_at is null
    returning * into v_note;

    if v_note.id is null then
      raise exception using
        errcode = 'P0001',
        message = 'No encontramos esa observación.',
        hint = 'NOTE_NOT_FOUND';
    end if;
  end if;

  return v_note;
end;
$$;

comment on function public.save_employee_calendar_note(uuid, uuid, date, text, smallint) is
  'Alta o cambio de una observación del calendario de una persona (0088, D-08). Solo O, A (FORBIDDEN si no). p_note_id null = alta; con id = cambio de día, texto y color (NOTE_NOT_FOUND si no existe, está dada de baja o no es de esa persona). p_color null = sin color; 0 a 31 (INVALID_COLOR; 0088 aceptaba 0 a 11, 0094 lo amplía). EMPLOYEE_NOT_FOUND, INVALID_DATE (sin día), INVALID_NOTE_BODY (vacía o de más de 500 caracteres; se recorta el espacio de los bordes). Fija created_by / updated_by con quien llama. Devuelve la fila.';

-- ---------------------------------------------------------------------------------------------
-- 5. save_employee_week_board (versión de 0087 con los comentarios de 0088, rango 0 a 31)
-- ---------------------------------------------------------------------------------------------

create or replace function public.save_employee_week_board(p_employee_id uuid, p_blocks jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_block jsonb;
  v_clean jsonb := '[]'::jsonb;
  v_ids text[] := array[]::text[];
  v_pos integer := 0;
  v_id text;
  v_label text;
  v_end text;
  v_service text;
  v_color text;
begin
  perform app.require_role('owner', 'admin');

  if not exists (
    select 1 from public.employees e where e.profile_id = p_employee_id and e.deleted_at is null
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a esa persona.',
      hint = 'EMPLOYEE_NOT_FOUND';
  end if;

  if p_blocks is null or jsonb_typeof(p_blocks) <> 'array' then
    raise exception using
      errcode = 'P0001',
      message = 'El cronograma no tiene un formato válido: tiene que ser una lista de bloques.',
      hint = 'INVALID_BOARD';
  end if;

  if jsonb_array_length(p_blocks) > 60 then
    raise exception using
      errcode = 'P0001',
      message = 'El cronograma admite hasta 60 bloques.',
      hint = 'INVALID_BOARD';
  end if;

  for v_block in select e from jsonb_array_elements(p_blocks) e
  loop
    v_pos := v_pos + 1;

    if jsonb_typeof(v_block) <> 'object' then
      raise exception using
        errcode = 'P0001',
        message = 'El bloque ' || v_pos || ' no tiene un formato válido.',
        hint = 'INVALID_BOARD';
    end if;

    -- id: texto no vacío, hasta 64 caracteres, sin repetirse.
    if jsonb_typeof(v_block -> 'id') is distinct from 'string'
       or btrim(v_block ->> 'id') = '' or length(v_block ->> 'id') > 64 then
      raise exception using
        errcode = 'P0001',
        message = 'El bloque ' || v_pos || ' necesita un identificador (texto de hasta 64 caracteres).',
        hint = 'INVALID_BOARD';
    end if;
    v_id := v_block ->> 'id';
    if v_id = any (v_ids) then
      raise exception using
        errcode = 'P0001',
        message = 'El bloque ' || v_pos || ' repite el identificador de otro bloque.',
        hint = 'INVALID_BOARD';
    end if;
    v_ids := array_append(v_ids, v_id);

    -- weekday: entero de 0 (domingo) a 6 (sábado), como services.weekdays.
    if jsonb_typeof(v_block -> 'weekday') is distinct from 'number'
       or (v_block ->> 'weekday') !~ '^[0-6]$' then
      raise exception using
        errcode = 'P0001',
        message = 'El día del bloque ' || v_pos || ' tiene que ser un número de 0 (domingo) a 6 (sábado).',
        hint = 'INVALID_BOARD';
    end if;

    -- start: HH:MM; end: HH:MM o null.
    if jsonb_typeof(v_block -> 'start') is distinct from 'string'
       or (v_block ->> 'start') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception using
        errcode = 'P0001',
        message = 'La hora de inicio del bloque ' || v_pos || ' tiene que tener el formato HH:MM.',
        hint = 'INVALID_BOARD';
    end if;

    v_end := case when jsonb_typeof(v_block -> 'end') = 'string' then v_block ->> 'end' else null end;
    if (v_block ? 'end') and jsonb_typeof(v_block -> 'end') not in ('string', 'null') then
      raise exception using
        errcode = 'P0001',
        message = 'La hora de fin del bloque ' || v_pos || ' tiene que tener el formato HH:MM (o quedar vacía).',
        hint = 'INVALID_BOARD';
    end if;
    if v_end is not null and v_end !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then
      raise exception using
        errcode = 'P0001',
        message = 'La hora de fin del bloque ' || v_pos || ' tiene que tener el formato HH:MM (o quedar vacía).',
        hint = 'INVALID_BOARD';
    end if;

    -- label: texto de hasta 80 caracteres (ausente o null = vacío).
    if (v_block ? 'label') and jsonb_typeof(v_block -> 'label') not in ('string', 'null') then
      raise exception using
        errcode = 'P0001',
        message = 'El texto del bloque ' || v_pos || ' tiene que ser un texto.',
        hint = 'INVALID_BOARD';
    end if;
    v_label := coalesce(v_block ->> 'label', '');
    if length(v_label) > 80 then
      raise exception using
        errcode = 'P0001',
        message = 'El texto del bloque ' || v_pos || ' admite hasta 80 caracteres.',
        hint = 'INVALID_BOARD';
    end if;

    -- color_index: 0 a 31 o null.
    v_color := case when jsonb_typeof(v_block -> 'color_index') = 'number' then v_block ->> 'color_index' else null end;
    if (v_block ? 'color_index') and jsonb_typeof(v_block -> 'color_index') not in ('number', 'null') then
      raise exception using
        errcode = 'P0001',
        message = 'El color del bloque ' || v_pos || ' tiene que ser un número de 0 a 31.',
        hint = 'INVALID_BOARD';
    end if;
    if v_color is not null and v_color !~ '^([0-9]|[12][0-9]|3[01])$' then
      raise exception using
        errcode = 'P0001',
        message = 'El color del bloque ' || v_pos || ' tiene que ser un número de 0 a 31.',
        hint = 'INVALID_BOARD';
    end if;

    -- service_id: uuid o null.
    if (v_block ? 'service_id') and jsonb_typeof(v_block -> 'service_id') not in ('string', 'null') then
      raise exception using
        errcode = 'P0001',
        message = 'El servicio del bloque ' || v_pos || ' no es válido.',
        hint = 'INVALID_BOARD';
    end if;
    v_service := case when jsonb_typeof(v_block -> 'service_id') = 'string' then v_block ->> 'service_id' else null end;
    if v_service is not null and v_service !~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
      raise exception using
        errcode = 'P0001',
        message = 'El servicio del bloque ' || v_pos || ' no es válido.',
        hint = 'INVALID_BOARD';
    end if;

    v_clean := v_clean || jsonb_build_array(jsonb_build_object(
      'id', v_id,
      'weekday', (v_block ->> 'weekday')::int,
      'start', v_block ->> 'start',
      'end', v_end,
      'label', v_label,
      'color_index', v_color::int,
      'service_id', v_service
    ));
  end loop;

  insert into public.employee_week_boards as b (employee_id, blocks, updated_by, updated_at)
  values (p_employee_id, v_clean, auth.uid(), now())
  on conflict (employee_id) do update
  set blocks = excluded.blocks, updated_by = excluded.updated_by, updated_at = excluded.updated_at;

  return app.week_board_json(p_employee_id);
end;
$$;

comment on function public.save_employee_week_board(uuid, jsonb) is
  'Guarda la pizarra semanal de una persona (0087, OH-07): reemplaza todos los bloques. Solo O, A (FORBIDDEN si no). EMPLOYEE_NOT_FOUND. INVALID_BOARD (con el motivo en el message) si p_blocks no es un arreglo, tiene más de 60 bloques o algún bloque no cumple: {id (texto único, hasta 64), weekday (entero 0 = domingo a 6 = sábado, el mismo criterio que services.weekdays y employee_availability.weekday), start ("HH:MM"), end ("HH:MM" o null), label (texto de hasta 80; ausente = vacío), color_index (0 a 31 o null; desde 0088, D-05, SIN USO: el color es solo del cliente, clients.calendar_color; se sigue aceptando y guardando por compatibilidad pero la pantalla no lo envía ni lo usa), service_id (uuid o null)}. Se guardan solo esas claves, normalizadas, con quién y cuándo (now()). No toca turnos ni asignaciones. Devuelve {employee_id, blocks, updated_by, updated_by_name, updated_at}.';
