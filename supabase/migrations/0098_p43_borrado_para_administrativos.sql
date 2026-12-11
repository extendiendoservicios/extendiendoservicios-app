-- 0098 (P43.1, OR-02, D-04, D-05b, D-07): los borrados de P27 los puede hacer también un administrativo.
--
--   1. Las doce funciones owner_delete_preview_* y owner_delete_* (shift, service, service_shifts,
--      site, client, employee) pasan de app.require_role('owner') a app.require_admin() (owner o
--      admin activos). Mismo nombre, firma, grants y comportamiento; no se renombran para no tocar
--      la API. Se actualizan los comment on function.
--   2. D-05b: en owner_delete_preview_employee y owner_delete_employee, un administrativo (que no es
--      dueño) no puede tocar a una persona con rol owner: FORBIDDEN. Nadie se elimina a sí mismo:
--      ya lo cubre el bloqueo IS_SELF de app.od_plan_employee (DELETE_BLOCKED).
--   3. D-07: el evento record_deleted del turno suma en details client_name y people (personas
--      asignadas, tomadas antes de borrar).

create or replace function public.owner_delete_preview_shift(p_shift_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
begin
  perform app.require_admin();

  v_plan := app.od_plan_shift(p_shift_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese turno.',
      hint = 'SHIFT_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'entity', 'shift',
    'id', p_shift_id,
    'name', v_plan ->> 'name',
    'can_delete', jsonb_array_length(v_plan -> 'blockers') = 0,
    'blockers', v_plan -> 'blockers',
    'will_delete', v_plan -> 'will_delete'
  ) || (v_plan -> 'extra');
end;
$$;

comment on function public.owner_delete_preview_shift(uuid) is
  'Vista previa del borrado de un turno (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). SHIFT_NOT_FOUND. Devuelve {"entity": "shift", "id", "name", "can_delete", "blockers": [{code, count, message}], "will_delete": [{code, label, count}], "shift_date", "status", "service_id", "site_name"}. Bloqueos: HAS_ATTENDANCE, HAS_NOTICES, HAS_SUPERVISIONS, HAS_RATINGS, HAS_MEDIA, HAS_DONE_TASKS, HAS_STOCK, HAS_SHORTAGES.';

create or replace function public.owner_delete_shift(p_shift_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
  v_res jsonb;
  v_event public.security_events;
  v_client text;
  v_people jsonb;
begin
  perform app.require_admin();

  perform 1 from public.shifts where id = p_shift_id for update;
  v_plan := app.od_plan_shift(p_shift_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese turno.',
      hint = 'SHIFT_NOT_FOUND';
  end if;

  if jsonb_array_length(v_plan -> 'blockers') > 0 then
    perform app.od_raise_blocked('el turno', v_plan -> 'blockers');
  end if;

  -- D-07: cliente y personas asignadas, tomados antes de borrar.
  select coalesce(c.trade_name, c.legal_name) into v_client
    from public.shifts sh
    join public.sites si on si.id = sh.site_id
    join public.clients c on c.id = si.client_id
   where sh.id = p_shift_id;
  select coalesce(jsonb_agg(btrim(p.first_name || ' ' || p.last_name) order by p.last_name, p.first_name), '[]'::jsonb)
    into v_people
    from public.assignments a
    join public.profiles p on p.id = a.employee_id
   where a.shift_id = p_shift_id;

  v_res := app.od_delete_shift_rows(p_shift_id);

  v_event := app.log_security_event(
    'record_deleted',
    auth.uid(),
    null,
    jsonb_build_object(
      'entity', 'shift',
      'record_id', p_shift_id,
      'name', v_plan ->> 'name',
      'client_name', v_client,
      'people', v_people,
      'deleted_counts', jsonb_build_object(
        'shifts', 1,
        'assignments', v_res -> 'assignments',
        'tasks', v_res -> 'tasks',
        'observations', v_res -> 'observations'
      ),
      'snapshot', v_res -> 'snapshot'
    )
  );

  return jsonb_build_object(
    'entity', 'shift',
    'id', p_shift_id,
    'name', v_plan ->> 'name',
    'deleted', jsonb_build_object(
      'shifts', 1,
      'assignments', v_res -> 'assignments',
      'tasks', v_res -> 'tasks',
      'observations', v_res -> 'observations'
    ),
    'event_id', v_event.id
  );
end;
$$;

comment on function public.owner_delete_shift(uuid) is
  'Borra de verdad un turno sin historia, con sus asignaciones, tareas y observación (0078, OD-22). La dirección o un administrativo (FORBIDDEN si no). SHIFT_NOT_FOUND; DELETE_BLOCKED si tiene fichajes, avisos, supervisiones, calificaciones, evidencia, tareas trabajadas, movimientos de stock o avisos de faltante (los bloqueos van en el detalle del error). Deja un evento record_deleted en security_events con la copia JSON, el cliente (client_name) y las personas asignadas (people). Devuelve {"entity", "id", "name", "deleted": {shifts, assignments, tasks, observations}, "event_id"}. Excepción deliberada a P-014.';

create or replace function public.owner_delete_preview_service(p_service_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
begin
  perform app.require_admin();

  v_plan := app.od_plan_service(p_service_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese servicio.',
      hint = 'SERVICE_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'entity', 'service',
    'id', p_service_id,
    'name', v_plan ->> 'name',
    'can_delete', jsonb_array_length(v_plan -> 'blockers') = 0,
    'blockers', v_plan -> 'blockers',
    'will_delete', v_plan -> 'will_delete'
  ) || (v_plan -> 'extra');
end;
$$;

comment on function public.owner_delete_preview_service(uuid) is
  'Vista previa del borrado de un servicio (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). SERVICE_NOT_FOUND. Devuelve {"entity": "service", "id", "name", "can_delete", "blockers", "will_delete", "client_id", "site_id", "shifts_count"}. Bloqueo: HAS_SHIFTS (le quedan turnos; hay que borrarlos antes, ver owner_delete_service_shifts).';

create or replace function public.owner_delete_service(p_service_id uuid, p_confirm_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
  v_snapshot jsonb;
  v_fixed integer;
  v_event public.security_events;
begin
  perform app.require_admin();

  perform 1 from public.services where id = p_service_id for update;
  v_plan := app.od_plan_service(p_service_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese servicio.',
      hint = 'SERVICE_NOT_FOUND';
  end if;

  perform app.od_check_confirm(p_confirm_name, array[v_plan ->> 'name']);

  if jsonb_array_length(v_plan -> 'blockers') > 0 then
    perform app.od_raise_blocked('el servicio', v_plan -> 'blockers');
  end if;

  select jsonb_build_object(
    'service', to_jsonb(s),
    'fixed_employees', coalesce((select jsonb_agg(to_jsonb(f)) from public.service_fixed_employees f where f.service_id = s.id), '[]'::jsonb)
  )
  into v_snapshot
  from public.services s where s.id = p_service_id;

  delete from public.service_fixed_employees where service_id = p_service_id;
  get diagnostics v_fixed = row_count;
  delete from public.services where id = p_service_id;

  v_event := app.log_security_event(
    'record_deleted',
    auth.uid(),
    null,
    jsonb_build_object(
      'entity', 'service',
      'record_id', p_service_id,
      'name', v_plan ->> 'name',
      'deleted_counts', jsonb_build_object('services', 1, 'fixed_employees', v_fixed),
      'snapshot', v_snapshot
    )
  );

  return jsonb_build_object(
    'entity', 'service',
    'id', p_service_id,
    'name', v_plan ->> 'name',
    'deleted', jsonb_build_object('services', 1, 'fixed_employees', v_fixed),
    'event_id', v_event.id
  );
end;
$$;

comment on function public.owner_delete_service(uuid, text) is
  'Borra de verdad un servicio sin turnos (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). p_confirm_name: el nombre del servicio, tal como lo escribe la persona (CONFIRM_NAME_MISMATCH si no coincide). SERVICE_NOT_FOUND; DELETE_BLOCKED (HAS_SHIFTS) si le quedan turnos. Borra también sus empleados fijos y deja un evento record_deleted con la copia JSON. Devuelve {"entity", "id", "name", "deleted": {services, fixed_employees}, "event_id"}. No reemplaza a delete_service (0044), que sigue disponible para dueño y administradores y borra el servicio junto con sus turnos sin historia.';

create or replace function public.owner_delete_preview_service_shifts(p_service_id uuid, p_from_date date)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
begin
  perform app.require_admin();

  if p_from_date is null then
    raise exception using
      errcode = 'P0001',
      message = 'Indicá desde qué fecha.',
      hint = 'FROM_DATE_REQUIRED';
  end if;

  v_plan := app.od_plan_service_shifts(p_service_id, p_from_date);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese servicio.',
      hint = 'SERVICE_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'entity', 'service_shifts',
    'id', p_service_id,
    'name', v_plan ->> 'name',
    'from_date', p_from_date,
    'can_delete', jsonb_array_length(v_plan -> 'deletable') > 0,
    'deletable_count', jsonb_array_length(v_plan -> 'deletable'),
    'skipped_count', jsonb_array_length(v_plan -> 'skipped'),
    'skipped', v_plan -> 'skipped',
    'blockers', '[]'::jsonb,
    'will_delete', v_plan -> 'will_delete'
  );
end;
$$;

comment on function public.owner_delete_preview_service_shifts(uuid, date) is
  'Vista previa de «Eliminar turnos sin historia desde [fecha]» (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). FROM_DATE_REQUIRED, SERVICE_NOT_FOUND. Devuelve {"entity": "service_shifts", "id", "name", "from_date", "can_delete" (hay al menos un turno borrable), "deletable_count", "skipped_count", "skipped": [{shift_id, shift_date, reasons: [codes de historia], message}], "blockers": [], "will_delete"}. Los turnos con historia no bloquean: se saltean.';

create or replace function public.owner_delete_service_shifts(
  p_service_id uuid,
  p_from_date date,
  p_confirm_name text
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
  v_item jsonb;
  v_res jsonb;
  v_snapshots jsonb := '[]'::jsonb;
  v_shifts integer := 0;
  v_assignments integer := 0;
  v_tasks integer := 0;
  v_observations integer := 0;
  v_event public.security_events;
begin
  perform app.require_admin();

  if p_from_date is null then
    raise exception using
      errcode = 'P0001',
      message = 'Indicá desde qué fecha.',
      hint = 'FROM_DATE_REQUIRED';
  end if;

  perform 1 from public.services where id = p_service_id for update;
  v_plan := app.od_plan_service_shifts(p_service_id, p_from_date);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese servicio.',
      hint = 'SERVICE_NOT_FOUND';
  end if;

  perform app.od_check_confirm(p_confirm_name, array[v_plan ->> 'name']);

  for v_item in select * from jsonb_array_elements(v_plan -> 'deletable')
  loop
    -- Se vuelve a mirar la historia con el turno trabado: si apareció algo, se saltea.
    perform 1 from public.shifts where id = (v_item ->> 'shift_id')::uuid for update;
    if app.shift_has_history((v_item ->> 'shift_id')::uuid) then
      v_plan := jsonb_set(v_plan, '{skipped}', (v_plan -> 'skipped') || jsonb_build_object(
        'shift_id', v_item ->> 'shift_id', 'shift_date', v_item ->> 'shift_date',
        'reasons', jsonb_build_array('HAS_HISTORY'), 'message', 'El turno acaba de recibir actividad.'
      ));
      continue;
    end if;

    v_res := app.od_delete_shift_rows((v_item ->> 'shift_id')::uuid);
    v_shifts := v_shifts + 1;
    v_assignments := v_assignments + (v_res ->> 'assignments')::integer;
    v_tasks := v_tasks + (v_res ->> 'tasks')::integer;
    v_observations := v_observations + (v_res ->> 'observations')::integer;
    v_snapshots := v_snapshots || jsonb_build_array(v_res -> 'snapshot');
  end loop;

  if v_shifts > 0 then
    v_event := app.log_security_event(
      'record_deleted',
      auth.uid(),
      null,
      jsonb_build_object(
        'entity', 'service_shifts',
        'record_id', p_service_id,
        'name', v_plan ->> 'name',
        'from_date', p_from_date,
        'deleted_counts', jsonb_build_object(
          'shifts', v_shifts, 'assignments', v_assignments, 'tasks', v_tasks, 'observations', v_observations
        ),
        'skipped_count', jsonb_array_length(v_plan -> 'skipped'),
        'snapshot', v_snapshots
      )
    );
  end if;

  return jsonb_build_object(
    'entity', 'service_shifts',
    'id', p_service_id,
    'name', v_plan ->> 'name',
    'from_date', p_from_date,
    'deleted', jsonb_build_object(
      'shifts', v_shifts, 'assignments', v_assignments, 'tasks', v_tasks, 'observations', v_observations
    ),
    'skipped_count', jsonb_array_length(v_plan -> 'skipped'),
    'skipped', v_plan -> 'skipped',
    'event_id', v_event.id
  );
end;
$$;

comment on function public.owner_delete_service_shifts(uuid, date, text) is
  'Borra de verdad los turnos del servicio con fecha >= p_from_date que no tienen historia (con sus asignaciones, tareas y observaciones) y saltea los que sí (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). p_confirm_name: el nombre del servicio. FROM_DATE_REQUIRED, SERVICE_NOT_FOUND, CONFIRM_NAME_MISMATCH. No falla si algún turno tiene historia: lo saltea. Si no borra ninguno no deja evento (event_id nulo); si borra, deja un record_deleted con la copia JSON. Devuelve {"entity": "service_shifts", "id", "name", "from_date", "deleted": {shifts, assignments, tasks, observations}, "skipped_count", "skipped": [{shift_id, shift_date, reasons, message}], "event_id"}.';

create or replace function public.owner_delete_preview_site(p_site_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
begin
  perform app.require_admin();

  v_plan := app.od_plan_site(p_site_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos esa sede.',
      hint = 'SITE_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'entity', 'site',
    'id', p_site_id,
    'name', v_plan ->> 'name',
    'can_delete', jsonb_array_length(v_plan -> 'blockers') = 0,
    'blockers', v_plan -> 'blockers',
    'will_delete', v_plan -> 'will_delete'
  ) || (v_plan -> 'extra');
end;
$$;

comment on function public.owner_delete_preview_site(uuid) is
  'Vista previa del borrado de una sede (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). SITE_NOT_FOUND. Devuelve {"entity": "site", "id", "name", "can_delete", "blockers", "will_delete", "client_id"}. Bloqueos: HAS_SERVICES, HAS_SHIFTS (cuentan también los dados de baja), HAS_STOCK, HAS_SHORTAGES.';

create or replace function public.owner_delete_site(p_site_id uuid, p_confirm_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
  v_snapshot jsonb;
  v_priorities integer;
  v_items integer;
  v_templates integer;
  v_event public.security_events;
begin
  perform app.require_admin();

  perform 1 from public.sites where id = p_site_id for update;
  v_plan := app.od_plan_site(p_site_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos esa sede.',
      hint = 'SITE_NOT_FOUND';
  end if;

  perform app.od_check_confirm(p_confirm_name, array[v_plan ->> 'name']);

  if jsonb_array_length(v_plan -> 'blockers') > 0 then
    perform app.od_raise_blocked('la sede', v_plan -> 'blockers');
  end if;

  select jsonb_build_object(
    'site', to_jsonb(s),
    'priorities', coalesce((select jsonb_agg(to_jsonb(p)) from public.supervisor_priorities p where p.site_id = s.id), '[]'::jsonb),
    'checklist_templates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'template', to_jsonb(t),
        'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.position) from public.checklist_template_items i where i.template_id = t.id), '[]'::jsonb)
      ))
      from public.checklist_templates t where t.site_id = s.id
    ), '[]'::jsonb)
  )
  into v_snapshot
  from public.sites s where s.id = p_site_id;

  delete from public.supervisor_priorities where site_id = p_site_id;
  get diagnostics v_priorities = row_count;
  delete from public.checklist_template_items
    where template_id in (select id from public.checklist_templates where site_id = p_site_id);
  get diagnostics v_items = row_count;
  delete from public.checklist_templates where site_id = p_site_id;
  get diagnostics v_templates = row_count;
  delete from public.sites where id = p_site_id;

  v_event := app.log_security_event(
    'record_deleted',
    auth.uid(),
    null,
    jsonb_build_object(
      'entity', 'site',
      'record_id', p_site_id,
      'name', v_plan ->> 'name',
      'deleted_counts', jsonb_build_object(
        'sites', 1, 'priorities', v_priorities, 'checklist_templates', v_templates, 'checklist_template_items', v_items
      ),
      'snapshot', v_snapshot
    )
  );

  return jsonb_build_object(
    'entity', 'site',
    'id', p_site_id,
    'name', v_plan ->> 'name',
    'deleted', jsonb_build_object(
      'sites', 1, 'priorities', v_priorities, 'checklist_templates', v_templates, 'checklist_template_items', v_items
    ),
    'event_id', v_event.id
  );
end;
$$;

comment on function public.owner_delete_site(uuid, text) is
  'Borra de verdad una sede sin servicios ni turnos (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). p_confirm_name: el nombre de la sede. SITE_NOT_FOUND, CONFIRM_NAME_MISMATCH, DELETE_BLOCKED (HAS_SERVICES, HAS_SHIFTS, HAS_STOCK, HAS_SHORTAGES). Borra también sus preferencias de coordinadores y su plantilla de checklist propia, y deja un evento record_deleted con la copia JSON. Devuelve {"entity", "id", "name", "deleted": {...}, "event_id"}.';

create or replace function public.owner_delete_preview_client(p_client_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
begin
  perform app.require_admin();

  v_plan := app.od_plan_client(p_client_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a ese cliente.',
      hint = 'CLIENT_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'entity', 'client',
    'id', p_client_id,
    'name', v_plan ->> 'name',
    'can_delete', jsonb_array_length(v_plan -> 'blockers') = 0,
    'blockers', v_plan -> 'blockers',
    'will_delete', v_plan -> 'will_delete'
  ) || (v_plan -> 'extra');
end;
$$;

comment on function public.owner_delete_preview_client(uuid) is
  'Vista previa del borrado de un cliente (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). CLIENT_NOT_FOUND. Devuelve {"entity": "client", "id", "name" (nombre comercial o razón social), "can_delete", "blockers", "will_delete", "legal_name", "trade_name", "photo_path"}. Bloqueos: HAS_SITES, HAS_SERVICES, HAS_SHIFTS (cuentan también los dados de baja).';

create or replace function public.owner_delete_client(p_client_id uuid, p_confirm_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
  v_snapshot jsonb;
  v_contacts integer;
  v_bank integer;
  v_perms integer;
  v_priorities integer;
  v_items integer;
  v_templates integer;
  v_photo text;
  v_event public.security_events;
begin
  perform app.require_admin();

  perform 1 from public.clients where id = p_client_id for update;
  v_plan := app.od_plan_client(p_client_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a ese cliente.',
      hint = 'CLIENT_NOT_FOUND';
  end if;

  perform app.od_check_confirm(
    p_confirm_name,
    array(select jsonb_array_elements_text(v_plan -> 'expected'))
  );

  if jsonb_array_length(v_plan -> 'blockers') > 0 then
    perform app.od_raise_blocked('el cliente', v_plan -> 'blockers');
  end if;

  select jsonb_build_object(
    'client', to_jsonb(c),
    'contacts', coalesce((select jsonb_agg(to_jsonb(x)) from public.client_contacts x where x.client_id = c.id), '[]'::jsonb),
    'bank_details', coalesce((select jsonb_agg(to_jsonb(x)) from public.client_bank_details x where x.client_id = c.id), '[]'::jsonb),
    'employee_permissions', coalesce((select jsonb_agg(to_jsonb(x)) from public.employee_client_permissions x where x.client_id = c.id), '[]'::jsonb),
    'priorities', coalesce((select jsonb_agg(to_jsonb(x)) from public.supervisor_priorities x where x.client_id = c.id), '[]'::jsonb),
    'checklist_templates', coalesce((
      select jsonb_agg(jsonb_build_object(
        'template', to_jsonb(t),
        'items', coalesce((select jsonb_agg(to_jsonb(i) order by i.position) from public.checklist_template_items i where i.template_id = t.id), '[]'::jsonb)
      ))
      from public.checklist_templates t where t.client_id = c.id
    ), '[]'::jsonb)
  )
  into v_snapshot
  from public.clients c where c.id = p_client_id;

  v_photo := v_plan -> 'extra' ->> 'photo_path';

  delete from public.client_contacts where client_id = p_client_id;
  get diagnostics v_contacts = row_count;
  delete from public.client_bank_details where client_id = p_client_id;
  get diagnostics v_bank = row_count;
  delete from public.employee_client_permissions where client_id = p_client_id;
  get diagnostics v_perms = row_count;
  delete from public.supervisor_priorities where client_id = p_client_id;
  get diagnostics v_priorities = row_count;
  delete from public.checklist_template_items
    where template_id in (select id from public.checklist_templates where client_id = p_client_id);
  get diagnostics v_items = row_count;
  delete from public.checklist_templates where client_id = p_client_id;
  get diagnostics v_templates = row_count;
  delete from public.clients where id = p_client_id;

  v_event := app.log_security_event(
    'record_deleted',
    auth.uid(),
    null,
    jsonb_build_object(
      'entity', 'client',
      'record_id', p_client_id,
      'name', v_plan ->> 'name',
      'deleted_counts', jsonb_build_object(
        'clients', 1, 'contacts', v_contacts, 'bank_details', v_bank, 'employee_permissions', v_perms,
        'priorities', v_priorities, 'checklist_templates', v_templates, 'checklist_template_items', v_items
      ),
      'snapshot', v_snapshot
    )
  );

  return jsonb_build_object(
    'entity', 'client',
    'id', p_client_id,
    'name', v_plan ->> 'name',
    'deleted', jsonb_build_object(
      'clients', 1, 'contacts', v_contacts, 'bank_details', v_bank, 'employee_permissions', v_perms,
      'priorities', v_priorities, 'checklist_templates', v_templates, 'checklist_template_items', v_items
    ),
    'photo_path', v_photo,
    'event_id', v_event.id
  );
end;
$$;

comment on function public.owner_delete_client(uuid, text) is
  'Borra de verdad un cliente sin sedes, servicios ni turnos (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). p_confirm_name: la razón social o el nombre comercial. CLIENT_NOT_FOUND, CONFIRM_NAME_MISMATCH, DELETE_BLOCKED (HAS_SITES, HAS_SERVICES, HAS_SHIFTS). Borra también sus contactos, datos bancarios, habilitaciones de empleados, preferencias de coordinadores y plantilla de checklist, y deja un evento record_deleted con la copia JSON. Devuelve {"entity", "id", "name", "deleted": {...}, "photo_path" (el archivo de Storage que quedó huérfano, para que la pantalla lo borre), "event_id"}.';

create or replace function public.owner_delete_preview_employee(p_employee_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
begin
  perform app.require_admin();
  if not app.has_role('owner') and exists (
    select 1 from public.user_roles ur where ur.profile_id = p_employee_id and ur.role = 'owner'
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'No tenés permiso para hacer esto.',
      hint = 'FORBIDDEN';
  end if;

  v_plan := app.od_plan_employee(p_employee_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a ese empleado.',
      hint = 'EMPLOYEE_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'entity', 'employee',
    'id', p_employee_id,
    'name', v_plan ->> 'name',
    'can_delete', jsonb_array_length(v_plan -> 'blockers') = 0,
    'blockers', v_plan -> 'blockers',
    'will_delete', v_plan -> 'will_delete'
  ) || (v_plan -> 'extra');
end;
$$;

comment on function public.owner_delete_preview_employee(uuid) is
  'Vista previa del borrado de un empleado (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). EMPLOYEE_NOT_FOUND. Devuelve {"entity": "employee", "id", "name", "can_delete", "blockers", "will_delete", "employee_number", "avatar_path"}. Bloqueos: IS_SELF, IS_OWNER, HAS_ATTENDANCE, HAS_NOTICES, HAS_RATINGS, HAS_MEDIA, HAS_SUPERVISIONS, HAS_WORKDAYS, HAS_STOCK, HAS_STOCK_COUNTS, HAS_SHORTAGES, HAS_HISTORY_ASSIGNMENTS (asignado a turnos con historia) y HAS_OTHER_RECORDS (figura como autor de otros registros: el mensaje nombra las tablas). La vista previa NO borra el usuario de Auth: eso lo hace la acción delete_user de la Edge Function admin-users. Un administrativo no puede tocar a una persona con rol owner (FORBIDDEN, 0098).';

create or replace function public.owner_delete_employee(p_employee_id uuid, p_confirm_name text)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_plan jsonb;
  v_snapshot jsonb;
  v_name text;
  v_counts jsonb := '{}'::jsonb;
  v_n integer;
  v_event public.security_events;
  v_avatar text;
  v_email text;
begin
  perform app.require_admin();
  if not app.has_role('owner') and exists (
    select 1 from public.user_roles ur where ur.profile_id = p_employee_id and ur.role = 'owner'
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'No tenés permiso para hacer esto.',
      hint = 'FORBIDDEN';
  end if;

  perform 1 from public.employees where profile_id = p_employee_id for update;
  v_plan := app.od_plan_employee(p_employee_id);
  if v_plan is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a ese empleado.',
      hint = 'EMPLOYEE_NOT_FOUND';
  end if;

  perform app.od_check_confirm(
    p_confirm_name,
    array(select jsonb_array_elements_text(v_plan -> 'expected'))
  );

  if jsonb_array_length(v_plan -> 'blockers') > 0 then
    perform app.od_raise_blocked('a esta persona', v_plan -> 'blockers');
  end if;

  v_name := v_plan ->> 'name';
  v_avatar := v_plan -> 'extra' ->> 'avatar_path';
  select u.email into v_email from auth.users u where u.id = p_employee_id;

  -- Copia de lo que se va a borrar. Sin la contraseña guardada (account_credentials) ni los datos
  -- bancarios: no se replican en el registro de seguridad.
  select jsonb_build_object(
    'profile', to_jsonb(p),
    'employee', to_jsonb(e),
    'auth_email', v_email,
    'roles', coalesce((select jsonb_agg(to_jsonb(x)) from public.user_roles x where x.profile_id = p.id), '[]'::jsonb),
    'capabilities', coalesce((select jsonb_agg(to_jsonb(x)) from public.admin_capabilities x where x.profile_id = p.id), '[]'::jsonb),
    'availability', coalesce((select jsonb_agg(to_jsonb(x)) from public.employee_availability x where x.employee_id = p.id), '[]'::jsonb),
    'leaves', coalesce((select jsonb_agg(to_jsonb(x)) from public.employee_leaves x where x.employee_id = p.id), '[]'::jsonb),
    'client_permissions', coalesce((select jsonb_agg(to_jsonb(x)) from public.employee_client_permissions x where x.employee_id = p.id), '[]'::jsonb),
    'fixed_employees', coalesce((select jsonb_agg(to_jsonb(x)) from public.service_fixed_employees x where x.employee_id = p.id), '[]'::jsonb),
    'priorities', coalesce((select jsonb_agg(to_jsonb(x)) from public.supervisor_priorities x where x.supervisor_id = p.id), '[]'::jsonb),
    'assignments', coalesce((select jsonb_agg(to_jsonb(x)) from public.assignments x where x.employee_id = p.id), '[]'::jsonb),
    'bank_details_deleted', exists (select 1 from public.employee_bank_details b where b.profile_id = p.id),
    'credentials_deleted', exists (select 1 from public.account_credentials c where c.profile_id = p.id)
  )
  into v_snapshot
  from public.profiles p
  join public.employees e on e.profile_id = p.id
  where p.id = p_employee_id;

  -- Los eventos de seguridad que la nombran (inicios de sesión, altas, etc.) se conservan, pero
  -- desvinculados de la fila (actor_id / target_id son claves foráneas a profiles): queda en
  -- details quién era.
  update public.security_events
  set details = coalesce(details, '{}'::jsonb)
        || jsonb_build_object('actor_deleted', jsonb_build_object('id', p_employee_id, 'name', v_name)),
      actor_id = null
  where actor_id = p_employee_id;

  update public.security_events
  set details = coalesce(details, '{}'::jsonb)
        || jsonb_build_object('target_deleted', jsonb_build_object('id', p_employee_id, 'name', v_name)),
      target_id = null
  where target_id = p_employee_id;

  delete from public.announcement_reads where profile_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('announcement_reads', v_n);
  delete from public.announcement_recipients where profile_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('announcement_recipients', v_n);
  delete from public.employee_availability where employee_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('availability', v_n);
  delete from public.employee_leaves where employee_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('leaves', v_n);
  delete from public.employee_client_permissions where employee_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('client_permissions', v_n);
  delete from public.service_fixed_employees where employee_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('fixed_employees', v_n);
  delete from public.supervisor_priorities where supervisor_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('priorities', v_n);
  delete from public.assignments where employee_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('assignments', v_n);
  delete from public.employee_bank_details where profile_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('bank_details', v_n);
  delete from public.account_credentials where profile_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('credentials', v_n);
  delete from public.admin_capabilities where profile_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('capabilities', v_n);
  delete from public.user_roles where profile_id = p_employee_id;
  get diagnostics v_n = row_count; v_counts := v_counts || jsonb_build_object('roles', v_n);
  delete from public.employees where profile_id = p_employee_id;
  v_counts := v_counts || jsonb_build_object('employees', 1);
  delete from public.profiles where id = p_employee_id;
  v_counts := v_counts || jsonb_build_object('profiles', 1);

  v_event := app.log_security_event(
    'record_deleted',
    auth.uid(),
    null,
    jsonb_build_object(
      'entity', 'employee',
      'record_id', p_employee_id,
      'name', v_name,
      'deleted_counts', v_counts,
      'snapshot', v_snapshot
    )
  );

  return jsonb_build_object(
    'entity', 'employee',
    'id', p_employee_id,
    'name', v_name,
    'deleted', v_counts,
    'avatar_path', v_avatar,
    'event_id', v_event.id
  );
end;
$$;

comment on function public.owner_delete_employee(uuid, text) is
  'Borra de verdad a un empleado sin historia: sus asignaciones sin historia, disponibilidad, licencias, habilitaciones, roles, capacidades, contraseña guardada, datos bancarios, la ficha (employees) y el perfil (profiles) (0078, OD-22, OD-23). La dirección o un administrativo (FORBIDDEN si no). p_confirm_name: «Nombre Apellido» o «Apellido Nombre». EMPLOYEE_NOT_FOUND, CONFIRM_NAME_MISMATCH, DELETE_BLOCKED (ver owner_delete_preview_employee). Los eventos de seguridad anteriores de la persona quedan, desvinculados (details.actor_deleted / target_deleted). NO borra el usuario de Auth: lo hace la acción delete_user de admin-users, que es la que se llama desde la pantalla. Deja un evento record_deleted con la copia JSON (sin contraseña ni datos bancarios). Devuelve {"entity", "id", "name", "deleted": {...}, "avatar_path" (archivo de Storage a borrar), "event_id"}. Un administrativo no puede tocar a una persona con rol owner (FORBIDDEN, 0098).';

