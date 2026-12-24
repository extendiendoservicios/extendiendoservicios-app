-- =================================================================================================
-- P45.1 (0100): corregir turnos, repetir en la Agenda y calendario de empleados del coordinador
-- (Plan Maestro, modulos/P45_observaciones_23_dic.md, D-01 a D-17 y D-21 a D-24).
--
-- Contenido, en orden:
--   1. Corrección de asignaciones (OT-01): quitar a una persona de un turno en curso, finalizado o
--      cancelado, o pasarla a otro turno (existente o nuevo, de cualquier cliente, sede, fecha y
--      horario), y cancelar un turno con pases por persona.
--   2. Auditoría de lo que lee asignaciones, fichajes, calificaciones y avisos (D-03): una
--      asignación quitada con fichajes deja de sumar horas y de figurar en las planillas.
--   3. Agenda (OT-02): series de eventos (por semana o días sueltos, con o sin fin) y la tarea
--      diaria que mantiene 12 meses cargados en las series sin fin.
--   4. Coordinador (OT-05): listado de empleados activos y calendario de una persona, de solo
--      lectura y sin abrir ninguna política RLS.
--
-- Nota técnica: el valor nuevo de security_event_type ('assignment_corrected') se agrega acá y
-- solo se usa dentro del cuerpo de las funciones (se resuelve al ejecutarlas, ya con el valor
-- confirmado). Mismo criterio que 0078, 0062 y 0069.
-- =================================================================================================

alter type public.security_event_type add value if not exists 'assignment_corrected';

comment on type public.security_event_type is 'Tipo de evento de seguridad registrado en security_events (04 sección 2.6). Incluye admin_action_rejected (0030), name_changed (0032), los de B1 (0052), workday_corrected / workday_auto_closed (0062, P24.1), stock_movement_voided / supply_price_changed (0069, P25.1), record_deleted (0078, P27.1) y assignment_corrected (0100, P45: corrección de una asignación, con persona, turno de origen y destino, horas y motivo en details).';

-- ---------------------------------------------------------------------------------------------
-- 1. Corrección de asignaciones (OT-01, D-01 a D-11)
-- ---------------------------------------------------------------------------------------------

-- Bloquea los turnos en orden estable de id: dos correcciones que toquen los mismos turnos en
-- distinto orden no se interbloquean.
create function app.lock_shifts(p_ids uuid[])
returns void
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
begin
  perform 1
  from public.shifts sh
  where sh.id = any (p_ids)
  order by sh.id
  for update;
end;
$$;

comment on function app.lock_shifts(uuid[]) is
  'Uso interno (0100, P45): bloquea (for update) los turnos indicados en orden de id, para que dos correcciones simultáneas sobre los mismos turnos no se interbloqueen.';

-- Estado de un turno después de quitarle una asignación (D-03, punto «coherencia»):
--   * sin nadie vigente: vuelve a scheduled (queda «sin cubrir»), salvo que esté cancelado;
--   * en curso: si nadie fichó el inicio, vuelve a assigned (o scheduled si falta gente); si todos
--     los que quedan terminaron o avisaron ausencia, pasa a completed;
--   * assigned con dotación incompleta: scheduled;
--   * completed y cancelled con gente: no cambian (son historia).
create function app.refresh_shift_status_after_removal(p_shift_id uuid)
returns void
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_shift public.shifts;
  v_total int;
  v_started int;
  v_open int;
begin
  select * into v_shift from public.shifts where id = p_shift_id;

  if v_shift.id is null or v_shift.status = 'cancelled' then
    return;
  end if;

  select count(*),
         count(*) filter (where a.status in ('present', 'finished')),
         count(*) filter (where a.status not in ('finished', 'absence_notified'))
  into v_total, v_started, v_open
  from public.assignments a
  where a.shift_id = p_shift_id and a.removed_at is null;

  if v_total = 0 then
    if v_shift.status in ('assigned', 'in_progress', 'completed') then
      update public.shifts set status = 'scheduled', updated_by = auth.uid() where id = p_shift_id;
    end if;
  elsif v_shift.status = 'in_progress' then
    if v_started = 0 then
      update public.shifts
      set status = (case when v_total >= v_shift.required_staff then 'assigned' else 'scheduled' end)::public.shift_status,
          updated_by = auth.uid()
      where id = p_shift_id;
    elsif v_open = 0 then
      update public.shifts set status = 'completed', updated_by = auth.uid() where id = p_shift_id;
    end if;
  elsif v_shift.status = 'assigned' and v_total < v_shift.required_staff then
    update public.shifts set status = 'scheduled', updated_by = auth.uid() where id = p_shift_id;
  end if;
end;
$$;

comment on function app.refresh_shift_status_after_removal(uuid) is
  'Uso interno (0100, P45): deja coherente el estado de un turno después de quitarle una asignación. Sin nadie vigente: scheduled (sin cubrir); en curso sin ningún inicio fichado: assigned o scheduled según la dotación; en curso con todos los que quedan terminados: completed; assigned con dotación incompleta: scheduled. Los turnos cancelados no cambian.';

-- Clasifica el destino de un pase: «past» (finalizado o su fin ya pasó), «in_progress» (empezó y no
-- terminó) o «future» (todavía no empezó), con la hora de Argentina.
create function app.correction_target_kind(
  p_status public.shift_status,
  p_date date,
  p_start time,
  p_end time
)
returns text
language sql
stable
set search_path = public, app, pg_temp
as $$
  select case
    when p_status = 'completed' then 'past'
    when app.local_ts(p_date, p_end) <= now() then 'past'
    when app.local_ts(p_date, p_start) <= now() then 'in_progress'
    else 'future'
  end;
$$;

comment on function app.correction_target_kind(public.shift_status, date, time, time) is
  'Uso interno (0100, P45): past (turno finalizado o con el fin ya pasado), in_progress (empezó y no terminó) o future, en hora de Argentina.';

-- Horario que se propone para la asistencia de quien pasa a un turno ya terminado (D-04): el que
-- fichó, si cae en el día del turno de destino; si no, el del turno de destino (el fin nunca es
-- futuro). Devuelve {check_in_at, check_out_at, from_punches}.
create function app.correction_proposed_times(
  p_assignment_id uuid,
  p_date date,
  p_start time,
  p_end time
)
returns jsonb
language plpgsql
stable
set search_path = public, app, pg_temp
as $$
declare
  v_ci timestamptz;
  v_co timestamptz;
  v_start timestamptz := app.local_ts(p_date, p_start);
  v_end timestamptz := least(app.local_ts(p_date, p_end), now());
  v_in timestamptz;
  v_out timestamptz;
  v_from_punches boolean := false;
begin
  select ar.recorded_at into v_ci
  from public.attendance_records ar where ar.assignment_id = p_assignment_id and ar.kind = 'check_in';
  select ar.recorded_at into v_co
  from public.attendance_records ar where ar.assignment_id = p_assignment_id and ar.kind = 'check_out';

  if v_ci is not null and (v_ci at time zone 'America/Argentina/Buenos_Aires')::date = p_date then
    v_in := v_ci;
    v_from_punches := true;
    if v_co is not null and v_co > v_ci and (v_co at time zone 'America/Argentina/Buenos_Aires')::date = p_date then
      v_out := v_co;
    else
      v_out := v_end;
    end if;
  else
    v_in := v_start;
    v_out := v_end;
  end if;

  return jsonb_build_object('check_in_at', v_in, 'check_out_at', v_out, 'from_punches', v_from_punches);
end;
$$;

comment on function app.correction_proposed_times(uuid, date, time, time) is
  'Uso interno (0100, P45, D-04): horario propuesto para la asistencia de quien pasa a un turno ya terminado. Si fichó y el inicio cae en el día del turno de destino, se propone su horario fichado (el fin que fichó o, si no fichó fin, el fin del turno, nunca futuro); si no, el horario del turno de destino. Devuelve {check_in_at, check_out_at, from_punches}.';

-- Asigna a una persona en el turno de destino de una corrección. Mismas validaciones que
-- app.assign_employee_core, con tres diferencias: acepta turnos finalizados (D-02), no exige que
-- el turno no haya empezado (quien corrige ya tiene manage_attendance) y puede aumentar la
-- dotación en uno (D-02). La licencia solo avisa si p_allow_leave (destinos pasados, D-11).
create function app.correction_add_assignment(
  p_shift_id uuid,
  p_employee_id uuid,
  p_allow_leave boolean,
  p_raise_staff boolean
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_shift public.shifts;
  v_employee public.employees;
  v_assignment public.assignments;
  v_count int;
  v_warnings text[] := array[]::text[];
  v_conflict jsonb;
  v_raised boolean := false;
begin
  select * into v_shift from public.shifts where id = p_shift_id and deleted_at is null for update;

  if v_shift.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese turno.',
      hint = 'SHIFT_NOT_FOUND';
  end if;

  if v_shift.status = 'cancelled' then
    raise exception using
      errcode = 'P0001',
      message = 'Este turno está cancelado.',
      hint = 'SHIFT_CANCELLED';
  end if;

  select * into v_employee from public.employees where profile_id = p_employee_id and deleted_at is null;

  if v_employee.profile_id is null or v_employee.status <> 'active' then
    raise exception using
      errcode = 'P0001',
      message = 'Ese empleado no está activo.',
      hint = 'EMPLOYEE_NOT_ACTIVE';
  end if;

  if exists (
    select 1 from public.assignments a
    where a.shift_id = p_shift_id and a.employee_id = p_employee_id and a.removed_at is null
  ) then
    raise exception using
      errcode = 'P0001',
      message = 'Ese empleado ya está asignado a este turno.',
      hint = 'ALREADY_ASSIGNED';
  end if;

  select count(*) into v_count
  from public.assignments a
  where a.shift_id = p_shift_id and a.removed_at is null;

  if v_count >= v_shift.required_staff then
    if p_raise_staff then
      if v_shift.required_staff >= 10 then
        raise exception using
          errcode = 'P0001',
          message = 'La dotación no puede pasar de 10 personas.',
          hint = 'REQUIRED_STAFF_RANGE';
      end if;
      update public.shifts
      set required_staff = required_staff + 1, updated_by = auth.uid()
      where id = p_shift_id
      returning * into v_shift;
      v_raised := true;
    else
      raise exception using
        errcode = 'P0001',
        message = 'El turno ya tiene la dotación completa.',
        hint = 'SHIFT_FULL';
    end if;
  end if;

  if exists (select 1 from public.employee_client_permissions ecp where ecp.employee_id = p_employee_id)
     and not exists (
       select 1 from public.employee_client_permissions ecp
       where ecp.employee_id = p_employee_id and ecp.client_id = v_shift.client_id
     ) then
    v_warnings := array_append(v_warnings, 'NOT_ENABLED_FOR_CLIENT');
  end if;

  if exists (select 1 from public.employee_availability ea where ea.employee_id = p_employee_id)
     and not exists (
       select 1 from public.employee_availability ea
       where ea.employee_id = p_employee_id
         and ea.weekday = extract(dow from v_shift.shift_date)::smallint
         and ea.start_time <= v_shift.start_time
         and ea.end_time >= v_shift.end_time
     ) then
    v_warnings := array_append(v_warnings, 'OUTSIDE_AVAILABILITY');
  end if;

  v_conflict := app.leave_conflict(p_employee_id, v_shift.shift_date);
  if v_conflict is not null then
    if p_allow_leave then
      v_warnings := array_append(v_warnings, 'ON_LEAVE');
    else
      raise exception using
        errcode = 'P0001',
        message = v_conflict ->> 'message',
        hint = 'ON_LEAVE',
        detail = app.conflicts_detail(jsonb_build_array(v_conflict))::text;
    end if;
  end if;

  begin
    insert into public.assignments (shift_id, employee_id, created_by)
    values (p_shift_id, p_employee_id, auth.uid())
    returning * into v_assignment;
  exception
    when exclusion_violation then
      v_conflict := app.overlap_conflict(
        p_employee_id,
        app.local_ts(v_shift.shift_date, v_shift.start_time),
        app.local_ts(v_shift.shift_date, v_shift.end_time),
        p_shift_id
      );
      raise exception using
        errcode = 'P0001',
        message = coalesce(v_conflict ->> 'message', 'El empleado ya tiene otro turno en ese horario.'),
        hint = 'ASSIGNMENT_OVERLAP',
        detail = app.conflicts_detail(
          case when v_conflict is null then '[]'::jsonb else jsonb_build_array(v_conflict) end
        )::text;
  end;

  update public.shifts
  set status = 'assigned', updated_by = auth.uid()
  where id = p_shift_id
    and status = 'scheduled'
    and (v_count + 1) >= required_staff;

  select * into v_assignment from public.assignments where id = v_assignment.id;

  return jsonb_build_object(
    'assignment', to_jsonb(v_assignment),
    'warnings', to_jsonb(v_warnings),
    'raised_required_staff', v_raised
  );
end;
$$;

comment on function app.correction_add_assignment(uuid, uuid, boolean, boolean) is
  'Uso interno (0100, P45): asigna a una persona en el turno de destino de una corrección. Como app.assign_employee_core pero acepta turnos finalizados, no exige que el turno no haya empezado y, con p_raise_staff, aumenta la dotación en uno si está completa (máximo 10). La licencia es un error ON_LEAVE salvo con p_allow_leave (destinos pasados), donde queda como advertencia. Errores: SHIFT_NOT_FOUND, SHIFT_CANCELLED, EMPLOYEE_NOT_ACTIVE, ALREADY_ASSIGNED, SHIFT_FULL, REQUIRED_STAFF_RANGE, ON_LEAVE, ASSIGNMENT_OVERLAP. Devuelve {assignment, warnings, raised_required_staff}.';

-- Carga la asistencia de administración de una asignación recién creada en un destino pasado o en
-- curso (D-04): inicio y, si hay fin, fin; la asignación queda present / finished y el turno
-- avanza como si se hubiera fichado. Origen admin, motivo obligatorio, ubicación sin validar.
create function app.correction_record_attendance(
  p_assignment_id uuid,
  p_in timestamptz,
  p_out timestamptz,
  p_reason text
)
returns void
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_assignment public.assignments;
  v_shift public.shifts;
  v_min timestamptz;
begin
  select * into v_assignment from public.assignments where id = p_assignment_id;
  select * into v_shift from public.shifts where id = v_assignment.shift_id;
  v_min := app.local_ts(v_shift.shift_date, '00:00'::time);

  if p_in is null or p_in < v_min or p_in > now()
     or (p_out is not null and (p_out < v_min or p_out > now())) then
    raise exception using
      errcode = 'P0001',
      message = 'La hora tiene que estar entre las 0:00 del día del turno y este momento.',
      hint = 'AT_OUT_OF_RANGE';
  end if;

  if p_out is not null and p_out <= p_in then
    raise exception using
      errcode = 'P0001',
      message = 'La hora de fin tiene que ser posterior a la de inicio.',
      hint = 'INVALID_TIME_RANGE';
  end if;

  insert into public.attendance_records (
    assignment_id, kind, recorded_at, source, recorded_by, reason, geo_status, geo_unvalidated_reason
  ) values (
    p_assignment_id, 'check_in', p_in, 'admin', auth.uid(), p_reason, 'unvalidated', 'admin_record'
  );

  update public.assignments set status = 'present', updated_by = auth.uid() where id = p_assignment_id;
  perform app.start_shift_if_needed(v_shift.id);

  if p_out is not null then
    insert into public.attendance_records (
      assignment_id, kind, recorded_at, source, recorded_by, reason, geo_status, geo_unvalidated_reason
    ) values (
      p_assignment_id, 'check_out', p_out, 'admin', auth.uid(), p_reason, 'unvalidated', 'admin_record'
    );

    update public.assignments set status = 'finished', updated_by = auth.uid() where id = p_assignment_id;
    perform app.complete_shift_if_done(v_shift.id);
  end if;
end;
$$;

comment on function app.correction_record_attendance(uuid, timestamptz, timestamptz, text) is
  'Uso interno (0100, P45, D-04): carga el inicio y, si se indica, el fin de una asignación nueva de un turno de destino pasado o en curso, con origen admin, ubicación sin validar y el motivo de la corrección. Mismos límites de hora que admin_record_attendance (desde las 0:00 del día del turno hasta ahora): AT_OUT_OF_RANGE, INVALID_TIME_RANGE.';

-- Cancela un turno y libera a quienes no ficharon: el cuerpo de public.cancel_shift (0083) sin el
-- control de capacidad ni el rechazo de turnos finalizados (la corrección puede cancelar uno).
create function app.cancel_shift_core(p_shift_id uuid, p_reason text)
returns public.shifts
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_shift public.shifts;
begin
  update public.shifts
  set status = 'cancelled', cancelled_at = now(), cancelled_by = auth.uid(), cancel_reason = p_reason,
      updated_by = auth.uid()
  where id = p_shift_id
  returning * into v_shift;

  update public.supervisions
  set status = 'cancelled', cancel_reason = 'Turno cancelado: ' || p_reason, updated_by = auth.uid()
  where shift_id = p_shift_id and status in ('assigned', 'in_progress');

  update public.assignments a
  set released_at = now(), released_by = auth.uid(), updated_by = auth.uid()
  where a.shift_id = p_shift_id
    and a.removed_at is null
    and a.released_at is null
    and not exists (select 1 from public.attendance_records ar where ar.assignment_id = a.id);

  return v_shift;
end;
$$;

comment on function app.cancel_shift_core(uuid, text) is
  'Uso interno (0100, P45): cancela un turno, cancela sus supervisiones pendientes y libera (released_at) a las asignaciones vigentes sin fichajes. Es el cuerpo de public.cancel_shift (0083) sin el control de capacidad ni el rechazo de turnos finalizados: lo llaman correct_assignment (D-05) y cancel_shift_with_moves (D-06), que ya validaron quién es el que llama.';

-- Cuerpo de la corrección de UNA asignación (D-01 a D-11): la baja lógica con motivo y, si hay
-- destino, el pase a un turno existente o nuevo. Lo llaman correct_assignment (una persona) y
-- cancel_shift_with_moves (varias, al cancelar), que ya validaron el rol y las capacidades de base.
--   * p_target_shift_id: turno existente de destino; p_new_shift: turno nuevo a crear
--     {client_id, site_id, date, start, end, service_id?, required_staff?, open_ended?}; ninguno de
--     los dos = solo quitar. No se pueden dar los dos.
--   * Destino pasado (finalizado o con el fin ya pasado): se carga la asistencia de administración
--     con el horario propuesto (D-04) o el que se indique; la licencia solo avisa (D-11).
--   * Destino en curso: la persona queda asignada y ficha normalmente. Si había fichado el inicio
--     en el día del destino, o si se indica p_check_in_at, se carga ese inicio como carga de
--     administración (queda «presente») y el fin lo ficha ella; p_check_out_at se ignora.
--   * Destino futuro: queda asignada; los horarios se ignoran. La licencia bloquea (ON_LEAVE).
-- Cualquier destino que no sea futuro, o una asignación con fichajes o de un turno ya empezado,
-- exige manage_attendance (el dueño siempre); un pase de un turno que no empezó, a otro futuro y
-- sin fichajes, no pide más que cancelar y mover (O, A).
create function app.correct_assignment_core(
  p_assignment_id uuid,
  p_reason text,
  p_target_shift_id uuid,
  p_new_shift jsonb,
  p_raise_staff boolean,
  p_check_in_at timestamptz,
  p_check_out_at timestamptz,
  p_via text
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_reason text := nullif(btrim(p_reason), '');
  v_old public.assignments;
  v_old_shift public.shifts;
  v_target public.shifts;
  v_target_id uuid := p_target_shift_id;
  v_created boolean := false;
  v_created_res jsonb;
  v_kind text;
  v_ci public.attendance_records;
  v_co public.attendance_records;
  v_add jsonb;
  v_new public.assignments;
  v_remaining int;
  v_status_before public.shift_status;
  v_status_after public.shift_status;
  v_prop jsonb;
  v_in timestamptz;
  v_out timestamptz;
  v_att jsonb;
  v_ns_client uuid;
  v_ns_site uuid;
  v_ns_date date;
  v_ns_start time;
  v_ns_end time;
  v_ns_service uuid;
  v_ns_staff smallint;
  v_ns_open boolean;
  v_constraint text;
  v_history jsonb;
  v_has_cap boolean := app.has_capability('manage_attendance');
begin
  if v_reason is null then
    raise exception using
      errcode = 'P0001',
      message = 'Indicá el motivo.',
      hint = 'REASON_REQUIRED';
  end if;

  if p_target_shift_id is not null and p_new_shift is not null then
    raise exception using
      errcode = 'P0001',
      message = 'Elegí un turno existente o uno nuevo, no los dos.',
      hint = 'INVALID_TARGET';
  end if;

  select * into v_old from public.assignments where id = p_assignment_id and removed_at is null;

  if v_old.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos esa asignación.',
      hint = 'ASSIGNMENT_NOT_FOUND';
  end if;

  if p_target_shift_id is not null and p_target_shift_id = v_old.shift_id then
    raise exception using
      errcode = 'P0001',
      message = 'Es el mismo turno: elegí otro.',
      hint = 'SAME_SHIFT';
  end if;

  -- Bloqueo en orden estable y relectura de lo que pudo cambiar mientras se esperaba.
  perform app.lock_shifts(array[v_old.shift_id, p_target_shift_id]);

  select * into v_old from public.assignments where id = p_assignment_id and removed_at is null;
  if v_old.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos esa asignación.',
      hint = 'ASSIGNMENT_NOT_FOUND';
  end if;

  select * into v_old_shift from public.shifts where id = v_old.shift_id;
  select * into v_ci from public.attendance_records where assignment_id = v_old.id and kind = 'check_in';
  select * into v_co from public.attendance_records where assignment_id = v_old.id and kind = 'check_out';

  if not v_has_cap and (v_ci.id is not null or now() >= v_old_shift.starts_at) then
    raise exception using
      errcode = 'P0001',
      message = 'No tenés permiso para hacer esto.',
      hint = 'FORBIDDEN';
  end if;

  v_status_before := v_old_shift.status;

  -- Baja lógica: la asignación y sus fichajes quedan como historia (D-03).
  update public.assignments
  set removed_at = now(), removed_by = auth.uid(), removed_reason = v_reason, updated_by = auth.uid()
  where id = v_old.id;

  perform app.refresh_shift_status_after_removal(v_old_shift.id);

  select sh.status into v_status_after from public.shifts sh where sh.id = v_old_shift.id;
  select count(*) into v_remaining
  from public.assignments a
  where a.shift_id = v_old_shift.id and a.removed_at is null;

  -- Turno nuevo (D-02).
  if p_new_shift is not null then
    begin
      v_ns_client := nullif(p_new_shift ->> 'client_id', '')::uuid;
      v_ns_site := nullif(p_new_shift ->> 'site_id', '')::uuid;
      v_ns_date := nullif(p_new_shift ->> 'date', '')::date;
      v_ns_start := nullif(p_new_shift ->> 'start', '')::time;
      v_ns_end := nullif(p_new_shift ->> 'end', '')::time;
      v_ns_service := nullif(p_new_shift ->> 'service_id', '')::uuid;
      v_ns_staff := coalesce(nullif(p_new_shift ->> 'required_staff', '')::smallint, 1::smallint);
      v_ns_open := coalesce(nullif(p_new_shift ->> 'open_ended', '')::boolean, false);
    exception
      when others then
        raise exception using
          errcode = 'P0001',
          message = 'Los datos del turno nuevo no son válidos.',
          hint = 'NEW_SHIFT_INVALID';
    end;

    if v_ns_client is null or v_ns_site is null or v_ns_date is null or v_ns_start is null
       or (v_ns_end is null and not v_ns_open) then
      raise exception using
        errcode = 'P0001',
        message = 'Indicá cliente, sede, fecha y horario del turno nuevo.',
        hint = 'NEW_SHIFT_INCOMPLETE';
    end if;

    if v_ns_staff < 1 or v_ns_staff > 10 then
      raise exception using
        errcode = 'P0001',
        message = 'La dotación tiene que ser de 1 a 10 personas.',
        hint = 'REQUIRED_STAFF_RANGE';
    end if;

    begin
      v_created_res := app.create_shift_core(
        v_ns_client, v_ns_site, v_ns_date, v_ns_start, coalesce(v_ns_end, '23:59'::time), v_ns_staff,
        v_ns_service, null, v_ns_open, true, null, null, null
      );
    exception
      when unique_violation then
        get stacked diagnostics v_constraint = constraint_name;
        if v_ns_service is not null and v_constraint = 'shifts_service_id_shift_date_key' then
          perform app.raise_shift_date_taken(v_ns_service, v_ns_date);
        end if;
        raise;
    end;

    v_target_id := (v_created_res -> 'shift' ->> 'id')::uuid;
    v_created := true;
  end if;

  -- Destino: asignación y, si ya empezó, asistencia (D-04).
  if v_target_id is not null then
    select * into v_target from public.shifts where id = v_target_id and deleted_at is null;

    if v_target.id is null then
      raise exception using
        errcode = 'P0001',
        message = 'No encontramos ese turno.',
        hint = 'SHIFT_NOT_FOUND';
    end if;

    v_kind := app.correction_target_kind(v_target.status, v_target.shift_date, v_target.start_time, v_target.end_time);

    if v_kind <> 'future' and not v_has_cap then
      raise exception using
        errcode = 'P0001',
        message = 'No tenés permiso para hacer esto.',
        hint = 'FORBIDDEN';
    end if;

    v_add := app.correction_add_assignment(v_target_id, v_old.employee_id, v_kind = 'past', coalesce(p_raise_staff, false));
    select * into v_new from public.assignments where id = (v_add -> 'assignment' ->> 'id')::uuid;

    if v_kind in ('past', 'in_progress') then
      v_prop := app.correction_proposed_times(v_old.id, v_target.shift_date, v_target.start_time, v_target.end_time);
    end if;

    if v_kind = 'past' then
      v_in := coalesce(p_check_in_at, (v_prop ->> 'check_in_at')::timestamptz);
      v_out := coalesce(p_check_out_at, (v_prop ->> 'check_out_at')::timestamptz);
      perform app.correction_record_attendance(v_new.id, v_in, v_out, 'Corrección: ' || v_reason);
    elsif v_kind = 'in_progress' and (p_check_in_at is not null or (v_prop ->> 'from_punches')::boolean) then
      v_in := coalesce(p_check_in_at, (v_prop ->> 'check_in_at')::timestamptz);
      v_out := null;
      perform app.correction_record_attendance(v_new.id, v_in, null, 'Corrección: ' || v_reason);
    end if;

    if v_in is not null then
      v_att := jsonb_build_object('check_in_at', v_in, 'check_out_at', v_out);
    end if;

    select * into v_target from public.shifts where id = v_target_id;
    select * into v_new from public.assignments where id = v_new.id;
  end if;

  v_history := app.shift_history(v_old_shift.id);

  perform app.log_security_event(
    'assignment_corrected',
    auth.uid(),
    v_old.employee_id,
    jsonb_build_object(
      'action', case when v_target_id is null then 'remove' else 'move' end,
      'via', coalesce(p_via, 'correct_assignment'),
      'reason', v_reason,
      'assignment_id', v_old.id,
      'shift_id', v_old_shift.id,
      'shift_status_before', v_status_before,
      'had_attendance', (v_ci.id is not null),
      'old_check_in_at', v_ci.recorded_at,
      'old_check_out_at', v_co.recorded_at,
      'new_assignment_id', v_new.id,
      'target_shift_id', v_target_id,
      'target_created', v_created,
      'target_kind', v_kind,
      'new_check_in_at', v_in,
      'new_check_out_at', v_out,
      'raised_required_staff', coalesce((v_add ->> 'raised_required_staff')::boolean, false)
    )
  );

  return jsonb_build_object(
    'action', case when v_target_id is null then 'remove' else 'move' end,
    'removed_assignment_id', v_old.id,
    'employee_id', v_old.employee_id,
    'previous', jsonb_build_object(
      'shift_id', v_old_shift.id,
      'shift_status_before', v_status_before,
      'shift_status_after', v_status_after,
      'remaining', v_remaining,
      'had_attendance', (v_ci.id is not null)
    ),
    'original_empty', (v_remaining = 0),
    'assignment', case when v_new.id is null then null else to_jsonb(v_new) end,
    'target_shift', case when v_target.id is null then null else to_jsonb(v_target) end,
    'target_kind', v_kind,
    'shift_created', v_created,
    'warnings', coalesce(v_add -> 'warnings', '[]'::jsonb),
    'attendance', v_att,
    'raised_required_staff', coalesce((v_add ->> 'raised_required_staff')::boolean, false),
    'history_kept', jsonb_build_object(
      'media', v_history -> 'media',
      'tasks_done', v_history -> 'tasks_done',
      'stock', v_history -> 'stock',
      'shortages', v_history -> 'shortages',
      'supervisions', v_history -> 'supervisions',
      'ratings', v_history -> 'ratings'
    )
  );
end;
$$;

comment on function app.correct_assignment_core(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, text) is
  'Uso interno (0100, P45): corrige UNA asignación. Baja lógica con motivo (la asignación y sus fichajes quedan como historia, D-03), estado coherente del turno de origen y, si hay destino (turno existente o nuevo), asignación en el destino con asistencia de administración si el destino ya pasó (D-04) o tiene el inicio fichado en curso. Lo llaman correct_assignment y cancel_shift_with_moves. Errores: REASON_REQUIRED, INVALID_TARGET, ASSIGNMENT_NOT_FOUND, SAME_SHIFT, FORBIDDEN, NEW_SHIFT_INVALID, NEW_SHIFT_INCOMPLETE, REQUIRED_STAFF_RANGE, SHIFT_DATE_TAKEN y los de app.correction_add_assignment y app.correction_record_attendance.';

-- Corrige una asignación: quitar a la persona del turno o pasarla a otro (D-01, D-02).
create function public.correct_assignment(
  p_assignment_id uuid,
  p_reason text,
  p_target_shift_id uuid default null,
  p_new_shift jsonb default null,
  p_raise_staff boolean default false,
  p_check_in_at timestamptz default null,
  p_check_out_at timestamptz default null,
  p_cancel_original_if_empty boolean default false
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_res jsonb;
  v_old_shift_id uuid;
  v_cancelled public.shifts;
  v_cancelled_flag boolean := false;
begin
  perform app.require_role('owner', 'admin');
  perform app.require_capability('manage_attendance');

  if coalesce(p_cancel_original_if_empty, false) then
    perform app.require_capability('cancel_shifts');
  end if;

  v_res := app.correct_assignment_core(
    p_assignment_id, p_reason, p_target_shift_id, p_new_shift, p_raise_staff,
    p_check_in_at, p_check_out_at, 'correct_assignment'
  );

  -- D-05: si el turno original quedó sin nadie, se cancela con el mismo motivo.
  if coalesce(p_cancel_original_if_empty, false) and (v_res ->> 'original_empty')::boolean then
    v_old_shift_id := (v_res -> 'previous' ->> 'shift_id')::uuid;
    if exists (select 1 from public.shifts sh where sh.id = v_old_shift_id and sh.status <> 'cancelled') then
      v_cancelled := app.cancel_shift_core(v_old_shift_id, btrim(p_reason));
      v_cancelled_flag := true;
    end if;
  end if;

  return v_res || jsonb_build_object(
    'original_cancelled', v_cancelled_flag,
    'original_shift', (select to_jsonb(sh) from public.shifts sh where sh.id = (v_res -> 'previous' ->> 'shift_id')::uuid)
  );
end;
$$;

comment on function public.correct_assignment(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, boolean) is
  'Corrige una asignación (0100, P45, D-01 a D-11): quita a la persona de un turno en curso, finalizado o cancelado, o la pasa a otro turno. O, A con manage_attendance (el dueño siempre); FORBIDDEN si no. p_reason obligatorio (REASON_REQUIRED). Sin destino (p_target_shift_id y p_new_shift nulos) solo la quita. p_target_shift_id: turno existente; p_new_shift: turno nuevo {client_id, site_id, date, start, end, service_id?, required_staff?, open_ended?} de cualquier cliente, sede, fecha y horario (con service_id, SHIFT_DATE_TAKEN si el servicio ya tiene turno ese día); los dos a la vez es INVALID_TARGET. p_raise_staff aumenta la dotación del destino en uno si está completa (si no, SHIFT_FULL; máximo 10). Destino pasado: se carga la asistencia de administración con p_check_in_at / p_check_out_at o, si no se indican, con el horario propuesto (D-04: el fichado, o el del turno); la licencia solo avisa (ON_LEAVE en warnings). Destino en curso: queda asignada y ficha normalmente; si había fichado el inicio ese día o se indica p_check_in_at se carga el inicio y p_check_out_at se ignora. Destino futuro: queda asignada, los horarios se ignoran y la licencia bloquea (ON_LEAVE). La baja es lógica: la asignación y sus fichajes quedan como historia, dejan de sumar horas y de ocupar el horario (D-03). Fotos, insumos, tareas, supervisiones y calificaciones se quedan en el turno original (D-10, ver history_kept). El turno de origen queda coherente: sin nadie vuelve a scheduled; en curso sin inicios vuelve a assigned/scheduled; con todos terminados pasa a completed. p_cancel_original_if_empty (exige además cancel_shifts): si el turno de origen queda sin nadie, lo cancela con el mismo motivo (D-05). Registra assignment_corrected en security_events. Errores: ASSIGNMENT_NOT_FOUND, SAME_SHIFT, SHIFT_NOT_FOUND, SHIFT_CANCELLED, EMPLOYEE_NOT_ACTIVE, ALREADY_ASSIGNED, SHIFT_FULL, REQUIRED_STAFF_RANGE, ON_LEAVE, ASSIGNMENT_OVERLAP, AT_OUT_OF_RANGE, INVALID_TIME_RANGE, NEW_SHIFT_INVALID, NEW_SHIFT_INCOMPLETE, CLIENT_NOT_ACTIVE, SITE_NOT_ACTIVE. Devuelve {action (remove|move), removed_assignment_id, employee_id, previous {shift_id, shift_status_before, shift_status_after, remaining, had_attendance}, original_empty, assignment (la nueva o null), target_shift (o null), target_kind (past|in_progress|future), shift_created, warnings, attendance {check_in_at, check_out_at} o null, raised_required_staff, history_kept {media, tasks_done, stock, shortages, supervisions, ratings}, original_cancelled, original_shift}.';

revoke execute on function public.correct_assignment(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, boolean) from public, anon;
grant execute on function public.correct_assignment(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, boolean) to authenticated;

-- Vista previa de una corrección (D-04, D-05, D-10): no escribe nada. Devuelve lo que queda en el
-- turno original, lo que se conserva como historia, el horario fichado propuesto y, si se indica
-- destino, su estado, dotación, choques y licencia.
create function public.correct_assignment_preview(
  p_assignment_id uuid,
  p_target_shift_id uuid default null,
  p_new_date date default null,
  p_new_start time default null,
  p_new_end time default null,
  p_new_open_ended boolean default false
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_old public.assignments;
  v_shift public.shifts;
  v_ci public.attendance_records;
  v_co public.attendance_records;
  v_others jsonb;
  v_remaining int;
  v_history jsonb;
  v_target jsonb := null;
  v_t public.shifts;
  v_kind text;
  v_prop jsonb;
  v_count int;
  v_date date;
  v_start time;
  v_end time;
  v_overlap jsonb;
  v_leave jsonb;
begin
  perform app.require_role('owner', 'admin');
  perform app.require_capability('manage_attendance');

  select * into v_old from public.assignments where id = p_assignment_id and removed_at is null;

  if v_old.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos esa asignación.',
      hint = 'ASSIGNMENT_NOT_FOUND';
  end if;

  select * into v_shift from public.shifts where id = v_old.shift_id;
  select * into v_ci from public.attendance_records where assignment_id = v_old.id and kind = 'check_in';
  select * into v_co from public.attendance_records where assignment_id = v_old.id and kind = 'check_out';

  select coalesce(jsonb_agg(jsonb_build_object(
           'assignment_id', a.id,
           'employee_id', a.employee_id,
           'employee_name', btrim(p.first_name || ' ' || p.last_name),
           'status', a.status
         ) order by p.last_name, p.first_name, a.id), '[]'::jsonb),
         count(*)
  into v_others, v_remaining
  from public.assignments a
  join public.profiles p on p.id = a.employee_id
  where a.shift_id = v_shift.id and a.removed_at is null and a.id <> v_old.id;

  v_history := app.shift_history(v_shift.id);

  if p_target_shift_id is not null then
    select * into v_t from public.shifts where id = p_target_shift_id and deleted_at is null;
    if v_t.id is null then
      raise exception using
        errcode = 'P0001',
        message = 'No encontramos ese turno.',
        hint = 'SHIFT_NOT_FOUND';
    end if;
    v_date := v_t.shift_date;
    v_start := v_t.start_time;
    v_end := v_t.end_time;
  elsif p_new_date is not null and p_new_start is not null then
    v_date := p_new_date;
    v_start := p_new_start;
    v_end := case when coalesce(p_new_open_ended, false) then '23:59'::time else p_new_end end;
  end if;

  if v_date is not null and v_end is not null then
    v_kind := app.correction_target_kind(coalesce(v_t.status, 'scheduled'), v_date, v_start, v_end);
    v_prop := case when v_kind in ('past', 'in_progress')
                   then app.correction_proposed_times(v_old.id, v_date, v_start, v_end) end;
    v_overlap := app.overlap_conflict(
      v_old.employee_id, app.local_ts(v_date, v_start), app.local_ts(v_date, v_end), v_old.shift_id
    );
    v_leave := app.leave_conflict(v_old.employee_id, v_date);

    if v_t.id is not null then
      select count(*) into v_count from public.assignments a where a.shift_id = v_t.id and a.removed_at is null;
    end if;

    v_target := jsonb_build_object(
      'shift_id', v_t.id,
      'exists', (v_t.id is not null),
      'status', v_t.status,
      'kind', v_kind,
      'shift_date', v_date,
      'start_time', v_start,
      'end_time', v_end,
      'required_staff', v_t.required_staff,
      'assigned_count', coalesce(v_count, 0),
      'is_full', (v_t.id is not null and v_count >= v_t.required_staff),
      'already_assigned', (v_t.id is not null and exists (
        select 1 from public.assignments a
        where a.shift_id = v_t.id and a.employee_id = v_old.employee_id and a.removed_at is null)),
      'overlap', v_overlap,
      'on_leave', v_leave,
      'leave_blocks', (v_leave is not null and v_kind <> 'past'),
      'registers_attendance', (v_kind = 'past' or (v_kind = 'in_progress' and (v_prop ->> 'from_punches')::boolean)),
      'proposed_check_in_at', v_prop -> 'check_in_at',
      'proposed_check_out_at', case when v_kind = 'past' then v_prop -> 'check_out_at' end,
      'proposed_from_punches', coalesce((v_prop ->> 'from_punches')::boolean, false)
    );
  end if;

  return jsonb_build_object(
    'assignment', jsonb_build_object(
      'id', v_old.id,
      'employee_id', v_old.employee_id,
      'employee_name', app.person_label(v_old.employee_id),
      'status', v_old.status,
      'released', (v_old.released_at is not null),
      'start_time', coalesce(v_old.start_time, v_shift.start_time),
      'end_time', coalesce(v_old.end_time, v_shift.end_time)
    ),
    'shift', jsonb_build_object(
      'id', v_shift.id,
      'status', v_shift.status,
      'shift_date', v_shift.shift_date,
      'start_time', v_shift.start_time,
      'end_time', v_shift.end_time,
      'open_ended', v_shift.open_ended,
      'required_staff', v_shift.required_staff,
      'client_id', v_shift.client_id,
      'site_id', v_shift.site_id
    ),
    'punches', case when v_ci.id is null then null else jsonb_build_object(
      'check_in_at', v_ci.recorded_at, 'check_out_at', v_co.recorded_at) end,
    'has_attendance', (v_ci.id is not null),
    'remaining', v_remaining,
    'others', v_others,
    'will_be_empty', (v_remaining = 0),
    'history_kept', jsonb_build_object(
      'media', v_history -> 'media',
      'tasks_done', v_history -> 'tasks_done',
      'stock', v_history -> 'stock',
      'shortages', v_history -> 'shortages',
      'supervisions', v_history -> 'supervisions',
      'ratings', v_history -> 'ratings'
    ),
    'has_history_kept', (
      (v_history ->> 'media')::int + (v_history ->> 'tasks_done')::int + (v_history ->> 'stock')::int
      + (v_history ->> 'shortages')::int + (v_history ->> 'supervisions')::int + (v_history ->> 'ratings')::int > 0
    ),
    'can_cancel_original', app.has_capability('cancel_shifts'),
    'target', v_target
  );
end;
$$;

comment on function public.correct_assignment_preview(uuid, uuid, date, time, time, boolean) is
  'Vista previa de correct_assignment (0100, P45): no escribe nada. O, A con manage_attendance (FORBIDDEN si no). Devuelve {assignment {id, employee_id, employee_name, status, released, start_time, end_time}, shift {id, status, shift_date, start_time, end_time, open_ended, required_staff, client_id, site_id}, punches {check_in_at, check_out_at} o null, has_attendance, remaining (cuántas quedan vigentes en el turno original), others [{assignment_id, employee_id, employee_name, status}], will_be_empty (D-05: ofrecer cancelar el original), history_kept {media, tasks_done, stock, shortages, supervisions, ratings} y has_history_kept (D-10: lo que se queda en el turno original), can_cancel_original (tiene cancel_shifts), target}. target es null si no se indica destino (p_target_shift_id, o p_new_date + p_new_start + p_new_end / p_new_open_ended para uno nuevo) y si no {shift_id (null si es nuevo), exists, status, kind (past|in_progress|future), shift_date, start_time, end_time, required_staff, assigned_count, is_full (ofrecer aumentar la dotación), already_assigned, overlap (choque con otra asignación de la persona, formato de app.overlap_conflict, o null), on_leave (licencia ese día o null), leave_blocks (la licencia bloquea: destino no pasado), registers_attendance, proposed_check_in_at / proposed_check_out_at (D-04: el horario fichado si cae ese día, si no el del turno; el fin solo en destinos pasados), proposed_from_punches}. ASSIGNMENT_NOT_FOUND y SHIFT_NOT_FOUND como errores.';

revoke execute on function public.correct_assignment_preview(uuid, uuid, date, time, time, boolean) from public, anon;
grant execute on function public.correct_assignment_preview(uuid, uuid, date, time, time, boolean) to authenticated;

-- Cancelar un turno con pases por persona (D-06). p_moves = arreglo de
--   {assignment_id, target_shift_id? | new_shift?, raise_staff?, check_in_at?, check_out_at?}
-- con las mismas reglas de correct_assignment. Las personas que no figuran en p_moves quedan libres,
-- como en cancel_shift (0083). Todo en una transacción: si un pase falla no se cancela nada y el
-- mensaje empieza con el apellido de quien falló. Varias personas con el mismo new_shift (el mismo
-- objeto) comparten un único turno nuevo, con la dotación necesaria. No acepta turnos finalizados
-- (para esos, correct_assignment con p_cancel_original_if_empty).
create function public.cancel_shift_with_moves(
  p_shift_id uuid,
  p_reason text,
  p_moves jsonb default '[]'::jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_shift public.shifts;
  v_moves jsonb := coalesce(p_moves, '[]'::jsonb);
  v_move jsonb;
  v_ids uuid[] := array[p_shift_id];
  v_seen uuid[] := array[]::uuid[];
  v_assignment_id uuid;
  v_employee_id uuid;
  v_target uuid;
  v_new jsonb;
  v_created jsonb := '{}'::jsonb;
  v_key text;
  v_group int;
  v_res jsonb;
  v_results jsonb := '[]'::jsonb;
  v_code text;
  v_msg text;
  v_detail text;
  v_released int;
  v_kept int;
begin
  perform app.require_capability('cancel_shifts');

  if nullif(btrim(p_reason), '') is null then
    raise exception using
      errcode = 'P0001',
      message = 'Indicá el motivo.',
      hint = 'CANCEL_REASON_REQUIRED';
  end if;

  if jsonb_typeof(v_moves) <> 'array' then
    raise exception using
      errcode = 'P0001',
      message = 'Los pases tienen que ser una lista.',
      hint = 'INVALID_MOVES';
  end if;

  -- Bloqueo de todos los turnos involucrados, en orden estable.
  for v_move in select m from jsonb_array_elements(v_moves) m
  loop
    begin
      v_target := nullif(v_move ->> 'target_shift_id', '')::uuid;
    exception when others then
      raise exception using
        errcode = 'P0001',
        message = 'Los pases no son válidos.',
        hint = 'INVALID_MOVES';
    end;
    if v_target is not null then
      v_ids := array_append(v_ids, v_target);
    end if;
  end loop;

  perform app.lock_shifts(v_ids);

  select * into v_shift from public.shifts where id = p_shift_id and deleted_at is null;

  if v_shift.id is null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos ese turno.',
      hint = 'SHIFT_NOT_FOUND';
  end if;

  if v_shift.status = 'cancelled' then
    raise exception using
      errcode = 'P0001',
      message = 'Este turno está cancelado.',
      hint = 'SHIFT_CANCELLED';
  end if;

  if v_shift.status = 'completed' then
    raise exception using
      errcode = 'P0001',
      message = 'Este turno ya terminó.',
      hint = 'SHIFT_COMPLETED';
  end if;

  for v_move in select m from jsonb_array_elements(v_moves) m
  loop
    begin
      v_assignment_id := nullif(v_move ->> 'assignment_id', '')::uuid;
    exception when others then
      raise exception using
        errcode = 'P0001',
        message = 'Los pases no son válidos.',
        hint = 'INVALID_MOVES';
    end;

    if v_assignment_id = any (v_seen) then
      raise exception using
        errcode = 'P0001',
        message = 'Una misma persona figura dos veces en los pases.',
        hint = 'DUPLICATE_MOVE';
    end if;
    v_seen := array_append(v_seen, v_assignment_id);

    select a.employee_id into v_employee_id
    from public.assignments a
    where a.id = v_assignment_id and a.shift_id = p_shift_id and a.removed_at is null;

    if v_employee_id is null then
      raise exception using
        errcode = 'P0001',
        message = 'Uno de los pases no corresponde a una persona asignada a este turno.',
        hint = 'INVALID_MOVES';
    end if;

    v_target := nullif(v_move ->> 'target_shift_id', '')::uuid;
    v_new := v_move -> 'new_shift';
    if jsonb_typeof(v_new) = 'null' then
      v_new := null;
    end if;

    if v_target is null and v_new is null then
      raise exception using
        errcode = 'P0001',
        message = app.person_label(v_employee_id) || ': elegí a qué turno pasa o dejala libre.',
        hint = 'INVALID_MOVES';
    end if;

    -- Varias personas con el mismo turno nuevo comparten un solo turno, con la dotación necesaria.
    if v_new is not null then
      v_key := v_new::text;
      if v_created ? v_key then
        v_target := (v_created ->> v_key)::uuid;
        v_new := null;
      else
        select count(*) into v_group
        from jsonb_array_elements(v_moves) m2
        where m2 -> 'new_shift' = v_move -> 'new_shift';
        v_new := v_new || jsonb_build_object('required_staff', v_group);
      end if;
    end if;

    begin
      v_res := app.correct_assignment_core(
        v_assignment_id,
        p_reason,
        v_target,
        v_new,
        coalesce(nullif(v_move ->> 'raise_staff', '')::boolean, false),
        nullif(v_move ->> 'check_in_at', '')::timestamptz,
        nullif(v_move ->> 'check_out_at', '')::timestamptz,
        'cancel_shift_with_moves'
      );
    exception
      when sqlstate 'P0001' then
        get stacked diagnostics v_code = pg_exception_hint, v_msg = message_text, v_detail = pg_exception_detail;
        raise exception using
          errcode = 'P0001',
          message = case
            when v_code in ('ON_LEAVE', 'ASSIGNMENT_OVERLAP', 'FORBIDDEN') then v_msg
            else app.person_label(v_employee_id) || ': ' || v_msg
          end,
          hint = v_code,
          detail = v_detail;
    end;

    if v_new is not null then
      v_created := v_created || jsonb_build_object(v_key, v_res -> 'target_shift' ->> 'id');
    end if;

    v_results := v_results || jsonb_build_array(v_res);
  end loop;

  v_shift := app.cancel_shift_core(p_shift_id, p_reason);

  select count(*) filter (where a.released_at is not null),
         count(*) filter (where a.released_at is null)
  into v_released, v_kept
  from public.assignments a
  where a.shift_id = p_shift_id and a.removed_at is null;

  return jsonb_build_object(
    'shift', to_jsonb(v_shift),
    'moved', v_results,
    'moved_count', jsonb_array_length(v_results),
    'released_count', v_released,
    'kept_with_attendance_count', v_kept
  );
end;
$$;

comment on function public.cancel_shift_with_moves(uuid, text, jsonb) is
  'Cancela un turno decidiendo qué pasa con cada persona (0100, P45, D-06). Exige cancel_shifts (FORBIDDEN si no; el dueño siempre), como cancel_shift. p_moves: arreglo de {assignment_id, target_shift_id | new_shift, raise_staff?, check_in_at?, check_out_at?}, con las reglas de correct_assignment; quienes no figuran quedan libres (released_at, el turno les sigue apareciendo cancelado, D-07) y quienes ya ficharon y no se pasan quedan sin liberar, como en cancel_shift. Un pase de un turno que no empezó, a un destino futuro y sin fichajes no exige más que cancelar; si el origen ya empezó, la persona fichó o el destino no es futuro hace falta manage_attendance. Varias personas con el mismo new_shift (objeto idéntico) comparten un solo turno nuevo. Todo o nada: si un pase falla no se cancela nada y el message empieza con el apellido de la persona (salvo ON_LEAVE, ASSIGNMENT_OVERLAP y FORBIDDEN), con el hint y el detail del error original. Errores propios: CANCEL_REASON_REQUIRED, SHIFT_NOT_FOUND, SHIFT_CANCELLED, SHIFT_COMPLETED (un turno finalizado se cancela con correct_assignment y p_cancel_original_if_empty), INVALID_MOVES, DUPLICATE_MOVE. Devuelve {shift (la fila cancelada), moved [resultado de correct_assignment por persona], moved_count, released_count, kept_with_attendance_count}.';

revoke execute on function public.cancel_shift_with_moves(uuid, text, jsonb) from public, anon;
grant execute on function public.cancel_shift_with_moves(uuid, text, jsonb) to authenticated;

revoke execute on function app.lock_shifts(uuid[]) from public, anon, authenticated;
revoke execute on function app.refresh_shift_status_after_removal(uuid) from public, anon, authenticated;
revoke execute on function app.correction_target_kind(public.shift_status, date, time, time) from public, anon, authenticated;
revoke execute on function app.correction_proposed_times(uuid, date, time, time) from public, anon, authenticated;
revoke execute on function app.correction_add_assignment(uuid, uuid, boolean, boolean) from public, anon, authenticated;
revoke execute on function app.correction_record_attendance(uuid, timestamptz, timestamptz, text) from public, anon, authenticated;
revoke execute on function app.cancel_shift_core(uuid, text) from public, anon, authenticated;
revoke execute on function app.correct_assignment_core(uuid, text, uuid, jsonb, boolean, timestamptz, timestamptz, text) from public, anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- 2. Auditoría (D-03): lo que lee asignaciones, fichajes, calificaciones y avisos
-- ---------------------------------------------------------------------------------------------
-- Hasta hoy una asignación con fichajes nunca se quitaba. Con la corrección puede quedar quitada
-- (removed_at) con sus fichajes como historia. Revisadas todas las vistas y funciones que leen
-- assignments, attendance_records, ratings y attendance_notices (detalle en docs/database.md).
-- Se corrigen las que contarían una asignación quitada; no se tocan las que muestran historia a
-- propósito (v_assignments_board sigue trayendo las quitadas, con removed_at, para el historial
-- del empleado; app.shift_history y los bloqueos de borrado cuentan los fichajes de las quitadas
-- porque son historia) ni las calificaciones (D-10: se quedan en el turno original y siguen
-- contando en el promedio de la persona).

-- v_assignments_board: una asignación quitada deja de sumar horas (worked_minutes = 0), de marcar
-- demora o salida anticipada y de disparar el aviso «fuera de zona». Las columnas son las mismas.
create or replace view public.v_assignments_board
with (security_invoker = true)
as
SELECT a.id,
    a.shift_id,
    sh.shift_date,
    sh.client_id,
    cl.legal_name AS client_legal_name,
    sh.site_id,
    si.name AS site_name,
    a.employee_id,
    p.first_name AS employee_first_name,
    p.last_name AS employee_last_name,
    p.avatar_path AS employee_avatar_path,
    COALESCE(a.start_time, sh.start_time) AS effective_start_time,
    COALESCE(a.end_time, sh.end_time) AS effective_end_time,
    lower(a."window") AS effective_starts_at,
    upper(a."window") AS effective_ends_at,
    a.status,
    sh.status AS shift_status,
    a.notes,
    ci.recorded_at AS check_in_at,
    co.recorded_at AS check_out_at,
        CASE
            WHEN (a.removed_at IS NOT NULL) THEN NULL::integer
            WHEN ((ci.recorded_at IS NOT NULL) AND (ci.recorded_at > lower(a."window"))) THEN (round((EXTRACT(epoch FROM (ci.recorded_at - lower(a."window"))) / (60)::numeric)))::integer
            ELSE NULL::integer
        END AS minutes_late,
        CASE
            WHEN (sh.open_ended AND (a.end_time IS NULL)) THEN NULL::integer
            WHEN (a.removed_at IS NOT NULL) THEN NULL::integer
            WHEN ((co.recorded_at IS NOT NULL) AND (co.recorded_at < upper(a."window"))) THEN (round((EXTRACT(epoch FROM (upper(a."window") - co.recorded_at)) / (60)::numeric)))::integer
            ELSE NULL::integer
        END AS minutes_early_leave,
        CASE
            WHEN ((a.status = ANY (ARRAY['expected'::assignment_status, 'delay_notified'::assignment_status])) AND (notice.kind = 'on_the_way'::notice_kind) AND (ci.recorded_at IS NULL) AND (now() < upper(a."window")) AND (now() <= (COALESCE(notice.estimated_arrival_at, lower(a."window")) + make_interval(mins => app.late_grace_minutes())))) THEN 'on_the_way'::text
            WHEN ((a.status = ANY (ARRAY['expected'::assignment_status, 'delay_notified'::assignment_status])) AND (now() > lower(a."window")) AND (now() <= (lower(a."window") + make_interval(mins => app.late_grace_minutes())))) THEN 'late'::text
            WHEN ((a.status = ANY (ARRAY['expected'::assignment_status, 'delay_notified'::assignment_status])) AND (now() > lower(a."window"))) THEN 'no_record'::text
            WHEN ((a.status = 'present'::assignment_status) AND (a.removed_at IS NULL) AND sh.open_ended AND (a.end_time IS NULL) AND (sh.status <> 'cancelled'::shift_status) AND (now() >= upper(a."window"))) THEN 'no_checkout'::text
            ELSE (a.status)::text
        END AS display_status,
    a.removed_at,
    a.removed_by,
    a.removed_reason,
    a.created_at,
    a.updated_at,
    a.created_by,
    a.updated_by,
    ci.source AS check_in_source,
    ci.recorded_by AS check_in_recorded_by,
    co.source AS check_out_source,
    co.recorded_by AS check_out_recorded_by,
    notice.kind AS last_notice_kind,
    notice.minutes_late AS last_notice_minutes_late,
    notice.reason_code AS last_notice_reason_code,
    notice.reason_text AS last_notice_reason_text,
    notice.reported_by AS last_notice_reported_by,
    notice.source AS last_notice_source,
    notice.created_at AS last_notice_at,
    notice.estimated_arrival_at AS last_notice_estimated_arrival_at,
        CASE
            WHEN (sh.open_ended AND (a.end_time IS NULL)) THEN NULL::integer
            ELSE app.minutes_between(lower(a."window"), upper(a."window"))
        END AS planned_minutes,
        CASE
            WHEN ((a.status = 'present'::assignment_status) AND (a.removed_at IS NULL) AND sh.open_ended AND (a.end_time IS NULL) AND (sh.status <> 'cancelled'::shift_status) AND (now() >= upper(a."window"))) THEN 0
            WHEN (a.removed_at IS NOT NULL) THEN 0
            ELSE app.capped_worked_minutes(ci.recorded_at, co.recorded_at, lower(a."window"), upper(a."window"))
        END AS worked_minutes,
    (sh.open_ended AND (a.end_time IS NULL)) AS effective_open_ended,
        CASE
            WHEN o.show_in_print THEN NULLIF(btrim(o.observation), ''::text)
            ELSE NULL::text
        END AS shift_observation,
    ci.id AS check_in_record_id,
    ci.geo_status AS check_in_geo_status,
    ci.geo_unvalidated_reason AS check_in_geo_reason,
    ci.site_distance_m AS check_in_distance_m,
    ci.geofence_radius_m AS check_in_geofence_radius_m,
    (( SELECT pos.o_accuracy_m
           FROM app.attendance_position('attendance'::text, ci.id) pos(o_latitude, o_longitude, o_accuracy_m)))::numeric(7,1) AS check_in_accuracy_m,
    ci.outside_reason AS check_in_outside_reason,
    (ci.geo_override_at IS NOT NULL) AS check_in_geo_overridden,
    (ci.time_corrected_at IS NOT NULL) AS check_in_time_corrected,
    co.id AS check_out_record_id,
    co.geo_status AS check_out_geo_status,
    co.geo_unvalidated_reason AS check_out_geo_reason,
    co.site_distance_m AS check_out_distance_m,
    co.geofence_radius_m AS check_out_geofence_radius_m,
    (( SELECT pos.o_accuracy_m
           FROM app.attendance_position('attendance'::text, co.id) pos(o_latitude, o_longitude, o_accuracy_m)))::numeric(7,1) AS check_out_accuracy_m,
    co.outside_reason AS check_out_outside_reason,
    (co.geo_override_at IS NOT NULL) AS check_out_geo_overridden,
    (co.time_corrected_at IS NOT NULL) AS check_out_time_corrected,
    ((a.removed_at IS NULL) AND COALESCE((((ci.geo_status = 'outside'::geo_status) AND (ci.geo_override_at IS NULL)) OR ((co.geo_status = 'outside'::geo_status) AND (co.geo_override_at IS NULL))), false)) AS has_outside_geo,
    notice.has_certificate AS last_notice_has_certificate,
    cl.calendar_color AS client_calendar_color,
    COALESCE(co.auto_closed, false) AS check_out_auto_closed,
        CASE
            WHEN (NOT app.is_admin()) THEN NULL::text
            WHEN (sup.supervisor_name IS NULL) THEN 'none'::text
            WHEN sup.is_open THEN 'in_progress'::text
            ELSE 'done'::text
        END AS supervision_state,
        CASE
            WHEN app.is_admin() THEN sup.supervisor_name
            ELSE NULL::text
        END AS supervisor_name
   FROM (((((((((assignments a
     JOIN shifts sh ON ((sh.id = a.shift_id)))
     LEFT JOIN shift_observations o ON ((o.shift_id = sh.id)))
     JOIN clients cl ON ((cl.id = sh.client_id)))
     JOIN sites si ON ((si.id = sh.site_id)))
     JOIN profiles p ON ((p.id = a.employee_id)))
     LEFT JOIN attendance_records ci ON (((ci.assignment_id = a.id) AND (ci.kind = 'check_in'::attendance_kind))))
     LEFT JOIN attendance_records co ON (((co.assignment_id = a.id) AND (co.kind = 'check_out'::attendance_kind))))
     LEFT JOIN LATERAL ( SELECT an.kind,
            an.minutes_late,
            an.reason_code,
            an.reason_text,
            an.reported_by,
            an.source,
            an.created_at,
            an.estimated_arrival_at,
            an.has_certificate
           FROM attendance_notices an
          WHERE ((an.assignment_id = a.id) AND (an.voided_at IS NULL))
          ORDER BY an.created_at DESC
         LIMIT 1) notice ON (true))
     LEFT JOIN LATERAL ( SELECT btrim(((sp.first_name || ' '::text) || sp.last_name)) AS supervisor_name,
            ((sv.status = 'in_progress'::supervision_status) AND (NOT (EXISTS ( SELECT 1
                   FROM supervision_attendance sa
                  WHERE ((sa.supervision_id = sv.id) AND (sa.kind = 'check_out'::attendance_kind)))))) AS is_open
           FROM (supervisions sv
             JOIN profiles sp ON ((sp.id = sv.supervisor_id)))
          WHERE ((sv.shift_id = sh.id) AND (sv.status = ANY (ARRAY['in_progress'::supervision_status, 'completed'::supervision_status])) AND app.is_admin())
          ORDER BY ((sv.status = 'in_progress'::supervision_status) AND (NOT (EXISTS ( SELECT 1
                   FROM supervision_attendance sa
                  WHERE ((sa.supervision_id = sv.id) AND (sa.kind = 'check_out'::attendance_kind)))))) DESC, sv.created_at DESC
         LIMIT 1) sup ON (true));

comment on view public.v_assignments_board is
  'Tablero de asignaciones (0023 y siguientes; 0100): una fila por asignación, vigente o quitada (removed_at), con el turno, la persona, el fichaje, el último aviso, la ubicación y la supervisión. Desde 0100 (P45, D-03) una asignación quitada conserva sus fichajes como historia pero no suma horas (worked_minutes = 0), ni demora (minutes_late nulo), ni salida anticipada (minutes_early_leave nulo), ni marca fuera de zona (has_outside_geo = false): las pantallas de seguimiento en vivo filtran removed_at is null; el historial del empleado las muestra como quitadas.';

-- client_service_summary: un turno no entra en la planilla del cliente por el fichaje de una
-- asignación quitada.
CREATE OR REPLACE FUNCTION public.client_service_summary(p_client_id uuid, p_from date, p_to date)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'app', 'pg_temp'
AS $function$
declare
  v_client_exists boolean;
  v_result jsonb;
begin
  -- Lo ve quien puede ver clientes (clients_select_admin, 0012): dueño y cualquier administrador.
  perform app.require_admin();

  if p_from is null or p_to is null or p_from > p_to then
    raise exception using
      errcode = 'P0001',
      message = 'El rango de fechas no es válido: la fecha desde no puede ser posterior a la fecha hasta.',
      hint = 'INVALID_DATE_RANGE';
  end if;

  select exists (select 1 from public.clients c where c.id = p_client_id) into v_client_exists;

  if not v_client_exists then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a ese cliente.',
      hint = 'CLIENT_NOT_FOUND';
  end if;

  with done_shifts as (
    select sh.id, sh.shift_date, sh.site_id, si.name as site_name, sh.start_time, sh.end_time,
           sh.status, sh.open_ended,
           case when o.show_in_print then nullif(btrim(o.observation), '') end as observation
    from public.shifts sh
    join public.sites si on si.id = sh.site_id
    left join public.shift_observations o on o.shift_id = sh.id
    where sh.client_id = p_client_id
      and sh.deleted_at is null
      and sh.status <> 'cancelled'
      and sh.shift_date between p_from and p_to
      and (
        sh.status = 'completed'
        or exists (
          select 1
          from public.assignments a
          join public.attendance_records ar on ar.assignment_id = a.id and ar.kind = 'check_in'
          where a.shift_id = sh.id
            and a.removed_at is null
        )
      )
  ),
  rows as (
    select
      ds.id as shift_id,
      a.id as assignment_id,
      a.employee_id,
      p.first_name,
      p.last_name,
      a.status,
      ci.recorded_at as check_in_at,
      co.recorded_at as check_out_at,
      (ds.open_ended and a.end_time is null) as open_ended,
      (
        a.status = 'present'
        and ds.open_ended
        and a.end_time is null
        and now() >= upper(a."window")
      ) as no_checkout,
      case
        when ds.open_ended and a.end_time is null then null
        else app.minutes_between(lower(a."window"), upper(a."window"))
      end as planned_minutes,
      app.capped_worked_minutes(ci.recorded_at, co.recorded_at, lower(a."window"), upper(a."window")) as worked_minutes,
      ci.geo_status as check_in_geo_status,
      ci.geo_unvalidated_reason as check_in_geo_reason,
      ci.site_distance_m as check_in_distance_m,
      (ci.geo_override_at is not null) as check_in_geo_overridden,
      co.geo_status as check_out_geo_status,
      co.geo_unvalidated_reason as check_out_geo_reason,
      co.site_distance_m as check_out_distance_m,
      (co.geo_override_at is not null) as check_out_geo_overridden,
      coalesce(co.auto_closed, false) as check_out_auto_closed
    from done_shifts ds
    join public.assignments a on a.shift_id = ds.id and a.removed_at is null
    join public.profiles p on p.id = a.employee_id
    left join public.attendance_records ci on ci.assignment_id = a.id and ci.kind = 'check_in'
    left join public.attendance_records co on co.assignment_id = a.id and co.kind = 'check_out'
  ),
  per_shift as (
    select
      ds.id,
      coalesce(sum(r.worked_minutes), 0)::integer as worked_minutes,
      coalesce(sum(r.planned_minutes) filter (where r.check_in_at is not null), 0)::integer as planned_minutes,
      coalesce(
        jsonb_agg(
          jsonb_build_object(
            'assignment_id', r.assignment_id,
            'employee_id', r.employee_id,
            'first_name', r.first_name,
            'last_name', r.last_name,
            'status', r.status,
            'check_in_at', r.check_in_at,
            'check_out_at', r.check_out_at,
            'planned_minutes', r.planned_minutes,
            'worked_minutes', r.worked_minutes,
            'open_ended', r.open_ended,
            'no_checkout', r.no_checkout,
            'check_in_geo_status', r.check_in_geo_status,
            'check_in_geo_reason', r.check_in_geo_reason,
            'check_in_distance_m', r.check_in_distance_m,
            'check_in_geo_overridden', r.check_in_geo_overridden,
            'check_out_geo_status', r.check_out_geo_status,
            'check_out_geo_reason', r.check_out_geo_reason,
            'check_out_distance_m', r.check_out_distance_m,
            'check_out_geo_overridden', r.check_out_geo_overridden,
            'check_out_auto_closed', r.check_out_auto_closed
          )
          order by r.last_name, r.first_name, r.assignment_id
        ) filter (where r.assignment_id is not null),
        '[]'::jsonb
      ) as employees
    from done_shifts ds
    left join rows r on r.shift_id = ds.id
    group by ds.id
  )
  select jsonb_build_object(
    'client_id', p_client_id,
    'from', p_from,
    'to', p_to,
    'totals', jsonb_build_object(
      'shifts_done', (select count(*) from done_shifts),
      'employees_count', (select count(distinct employee_id) from rows where check_in_at is not null),
      'worked_minutes', coalesce((select sum(worked_minutes) from rows), 0),
      'planned_minutes', coalesce((select sum(planned_minutes) from rows where check_in_at is not null), 0),
      'open_ended_shifts', (select count(*) from done_shifts where open_ended)
    ),
    'shifts', coalesce(
      (
        select jsonb_agg(
          jsonb_build_object(
            'shift_id', ds.id,
            'shift_date', ds.shift_date,
            'site_id', ds.site_id,
            'site_name', ds.site_name,
            'start_time', ds.start_time,
            'end_time', ds.end_time,
            'status', ds.status,
            'worked_minutes', ps.worked_minutes,
            'planned_minutes', ps.planned_minutes,
            'employees', ps.employees,
            'open_ended', ds.open_ended,
            'observation', ds.observation
          )
          order by ds.shift_date, ds.start_time, ds.site_name, ds.id
        )
        from done_shifts ds
        join per_shift ps on ps.id = ds.id
      ),
      '[]'::jsonb
    )
  ) into v_result;

  return v_result;
end;
$function$;

-- set_assignment_notes: no se editan las notas de una asignación quitada.
CREATE OR REPLACE FUNCTION public.set_assignment_notes(p_assignment_id uuid, p_notes text)
 RETURNS assignments
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'app', 'pg_temp'
AS $function$
declare
  v_assignment public.assignments;
  v_shift_status public.shift_status;
  v_notes text;
  v_result public.assignments;
begin
  select * into v_assignment from public.assignments where id = p_assignment_id;

  if v_assignment.id is null or v_assignment.removed_at is not null then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos esa asignación.',
      hint = 'ASSIGNMENT_NOT_FOUND';
  end if;

  select status into v_shift_status from public.shifts where id = v_assignment.shift_id;

  if app.has_role('employee') and v_assignment.employee_id = auth.uid() then
    -- Titular de la asignación (0077, CR-16): camino del empleado aunque además sea dueño o
    -- administrador. Solo su propia asignación vigente, mientras el turno no esté completed.
    if v_assignment.removed_at is not null then
      raise exception using
        errcode = 'P0001',
        message = 'No tenés permiso para hacer esto.',
        hint = 'FORBIDDEN';
    end if;

    if v_shift_status = 'completed' then
      raise exception using
        errcode = 'P0001',
        message = 'Este turno ya terminó.',
        hint = 'SHIFT_COMPLETED';
    end if;
  elsif app.is_admin() then
    -- Dueño y administrador editan siempre, en cualquier momento, la observación de asignaciones
    -- de otras personas (P-063).
    null;
  elsif app.has_role('employee') then
    -- Empleado sobre la asignación de otra persona.
    raise exception using
      errcode = 'P0001',
      message = 'No tenés permiso para hacer esto.',
      hint = 'FORBIDDEN';
  else
    -- Supervisor (o cualquier otro caso sin rol admin ni employee): sin permiso alguno.
    raise exception using
      errcode = 'P0001',
      message = 'No tenés permiso para hacer esto.',
      hint = 'FORBIDDEN';
  end if;

  v_notes := nullif(btrim(p_notes), '');

  if v_notes is not null and char_length(v_notes) > 2000 then
    raise exception using
      errcode = 'P0001',
      message = 'La observación es demasiado larga (máximo 2000 caracteres).',
      hint = 'NOTES_TOO_LONG';
  end if;

  update public.assignments
  set notes = v_notes, updated_by = auth.uid()
  where id = p_assignment_id
  returning * into v_result;

  return v_result;
end;
$function$;

-- app.supervised_assignment_ids: el coordinador no lee fichajes ni avisos de asignaciones quitadas.
CREATE OR REPLACE FUNCTION app.supervised_assignment_ids()
 RETURNS SETOF uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER ROWS 200
 SET search_path TO 'public', 'app', 'pg_temp'
AS $function$
  select a.id
  from public.assignments a
  where a.shift_id in (select s from app.my_supervised_shift_ids() as s)
    and a.removed_at is null;
$function$;

-- ---------------------------------------------------------------------------------------------
-- 3. Agenda: series de eventos (OT-02, D-12 a D-17)
-- ---------------------------------------------------------------------------------------------

-- Una serie es la regla con la que se generan eventos repetidos. Cada repetición es un evento
-- propio de agenda_items (se resuelve, se cancela y se pinta por separado, D-15) con series_id.
--   * mode 'weekly': días de la semana (weekdays, 0 = domingo), semanas del mes (weeks_of_month,
--     null = todas; 5 = la última) desde starts_on hasta ends_on, o SIN fin (ends_on null): la tarea
--     diaria app.extend_agenda_series mantiene cargados los próximos 12 meses.
--   * mode 'days': días sueltos (custom_dates); ends_on es la última fecha.
-- generated_until es la última fecha ya generada: la tarea diaria solo agrega fechas posteriores,
-- así que nunca recrea las que se borraron a mano. Al cortar una serie («este y los siguientes»)
-- queda con fin, y la tarea diaria solo extiende las series sin fin.
create table public.agenda_series (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (id),
  mode text not null,
  starts_on date not null,
  ends_on date,
  weekdays smallint[],
  weeks_of_month smallint[],
  custom_dates date[],
  include_holidays boolean not null default true,
  template jsonb not null,
  border_color smallint,
  fill_color smallint,
  share_with uuid[] not null default array[]::uuid[],
  generated_until date not null,
  created_at timestamptz not null default now(),
  created_by uuid references public.profiles (id),
  updated_at timestamptz not null default now(),
  updated_by uuid references public.profiles (id),
  constraint agenda_series_mode_check check (mode in ('weekly', 'days')),
  constraint agenda_series_shape_check check (
    (mode = 'weekly' and weekdays is not null and custom_dates is null
       and (ends_on is null or ends_on >= starts_on))
    or (mode = 'days' and custom_dates is not null and weekdays is null and ends_on is not null)
  ),
  constraint agenda_series_border_color_check check (border_color is null or border_color between 0 and 19),
  constraint agenda_series_fill_color_check check (fill_color is null or fill_color between 0 and 19)
);

comment on table public.agenda_series is
  'Reglas de repetición de eventos de la Agenda (0100, P45, D-12 a D-17). Se escribe solo con las RPC create_agenda_series, update_agenda_series_from y delete_agenda_series_from y con la tarea app.extend_agenda_series; sin acceso directo (RLS sin políticas). Para leer una serie: get_agenda_series.';
comment on column public.agenda_series.mode is 'weekly (días de la semana y semanas del mes, con o sin fin) o days (días sueltos).';
comment on column public.agenda_series.ends_on is 'Última fecha de la serie. Nulo = sin fecha de fin (solo weekly): la tarea diaria mantiene cargados los próximos 12 meses.';
comment on column public.agenda_series.template is 'Campos del evento (work_type, time_text, place, client_person, people, observation) con los que la tarea diaria crea las repeticiones nuevas.';
comment on column public.agenda_series.share_with is 'Personas con quienes se comparten las repeticiones nuevas (D-17); solo se aplican las que sigan siendo dueños o administradores activos.';
comment on column public.agenda_series.generated_until is 'Última fecha hasta la que ya se generaron repeticiones. La tarea diaria solo agrega fechas posteriores: no recrea las que se borraron a mano.';

alter table public.agenda_series enable row level security;

create trigger trg_set_updated_at
before update on public.agenda_series
for each row execute function app.set_updated_at();

revoke all on public.agenda_series from public, anon, authenticated;

alter table public.agenda_items
  add column series_id uuid references public.agenda_series (id) on delete set null;

comment on column public.agenda_items.series_id is
  'Serie de repetición a la que pertenece el evento (0100, P45, D-15). Nulo = evento suelto. Cada repetición es un evento propio.';

create index agenda_items_series_day_idx on public.agenda_items (series_id, day) where series_id is not null;

-- La vista de lectura y la función del mes se recrean para que i.* incluya series_id (el orden de
-- columnas de una vista no admite insertar en el medio, mismo trámite que 0099).
drop function public.get_agenda_month(date);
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
  'Lectura de la Agenda para el front (0095, P40, AP-14; recreada en 0099 y 0100): todas las columnas de agenda_items (incluidas status, remind_from, remind_to, time_from, time_to y, desde 0100, series_id) más owner_name (nombre del autor) y shared_with (jsonb: arreglo de {id, name} de los destinatarios, vacío si no se compartió). security_invoker: aplica la RLS de las tablas, así que cada persona ve solo lo suyo y lo que le compartieron. Para leer un mes usá get_agenda_month, que además trae las notas cuyo rango toca el mes.';

revoke all on public.v_agenda_items from public, anon, authenticated;
grant select on public.v_agenda_items to authenticated;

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
  'Elementos de la Agenda de un mes para el front (0099, D-02; recreada en 0100 para sumar series_id). p_month: cualquier fecha del mes. Devuelve filas de v_agenda_items (mismas columnas y misma RLS: lo propio y lo compartido). Eventos y Nuevos: los de ese month. Notas sin fecha: las de ese month. Notas con remind_from: las cuyo rango toca el mes; sin remind_to, una nota pendiente aparece en todos los meses desde remind_from, y una resuelta o cancelada hasta el mes en que se resolvió o canceló (mínimo el mes de remind_from). Sin orden garantizado: el front ordena (D-03). p_month null devuelve cero filas.';

revoke execute on function public.get_agenda_month(date) from public, anon;
grant execute on function public.get_agenda_month(date) to authenticated;

-- Topes (D-14): una serie con fin abarca hasta 24 meses y 400 fechas; los días sueltos, hasta 100;
-- las series sin fin mantienen cargados los próximos 12 meses.
create function app.agenda_series_max_dates()
returns int
language sql
immutable
as $$ select 400; $$;

comment on function app.agenda_series_max_dates() is
  'Uso interno (0100, P45): tope de fechas de una serie de la Agenda (400; 100 para días sueltos). Las series sin fin cargan 12 meses; las que tienen fin, hasta 24 meses.';

-- Normaliza los campos de un evento (los mismos seis que save_agenda_item) y exige al menos uno.
create function app.agenda_event_fields(p_fields jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public, app, pg_temp
as $$
declare
  v_f jsonb := coalesce(p_fields, '{}'::jsonb);
  v_out jsonb;
begin
  v_out := jsonb_strip_nulls(jsonb_build_object(
    'work_type', nullif(btrim(v_f ->> 'work_type'), ''),
    'time_text', nullif(btrim(v_f ->> 'time_text'), ''),
    'place', nullif(btrim(v_f ->> 'place'), ''),
    'client_person', nullif(btrim(v_f ->> 'client_person'), ''),
    'people', nullif(btrim(v_f ->> 'people'), ''),
    'observation', nullif(btrim(v_f ->> 'observation'), '')
  ));

  if v_out = '{}'::jsonb then
    raise exception using errcode = 'P0001',
      message = 'Completá al menos un dato del evento.', hint = 'EMPTY_AGENDA_ITEM';
  end if;

  return v_out;
end;
$$;

comment on function app.agenda_event_fields(jsonb) is
  'Uso interno (0100, P45): deja de p_fields solo los seis campos de un evento (work_type, time_text, place, client_person, people, observation), sin espacios de más y sin vacíos. EMPTY_AGENDA_ITEM si no queda ninguno.';

-- Fechas de una regla con la marca de feriado; el llamador decide si saltea los feriados. p_upto
-- es el tope superior (el horizonte de las series sin fin). No valida: lo hace app.agenda_check_rule.
create function app.agenda_series_dates(
  p_mode text,
  p_start date,
  p_end date,
  p_weekdays smallint[],
  p_weeks smallint[],
  p_dates date[],
  p_upto date
)
returns table (event_date date, is_holiday boolean, holiday_name text)
language plpgsql
stable
set search_path = public, app, pg_temp
as $$
begin
  if p_mode = 'days' then
    return query
      select d.x,
             (h.id is not null),
             h.name
      from (select distinct u.x from unnest(p_dates) as u(x) where u.x is not null) d
      left join public.holidays h on h.holiday_date = d.x and h.deleted_at is null
      order by d.x;
  else
    return query
      select gs::date,
             (h.id is not null),
             h.name
      from generate_series(p_start, least(coalesce(p_end, p_upto), p_upto), interval '1 day') as gs
      left join public.holidays h on h.holiday_date = gs::date and h.deleted_at is null
      where extract(dow from gs)::smallint = any (p_weekdays)
        and app.date_matches_weeks_of_month(gs::date, p_weeks)
      order by gs;
  end if;
end;
$$;

comment on function app.agenda_series_dates(text, date, date, smallint[], smallint[], date[], date) is
  'Uso interno (0100, P45): fechas que genera una regla de repetición de la Agenda, con is_holiday y el nombre del feriado. Modo weekly: de p_start a min(p_end o p_upto, p_upto), en los días de la semana y semanas del mes indicados; modo days: los días sueltos. No valida (ver app.agenda_check_rule).';

-- Valida una regla y devuelve el horizonte de carga: el fin (con fin), los próximos 12 meses
-- (sin fin) o la última fecha (días sueltos).
create function app.agenda_check_rule(
  p_mode text,
  p_start date,
  p_end date,
  p_weekdays smallint[],
  p_weeks smallint[],
  p_dates date[]
)
returns date
language plpgsql
stable
set search_path = public, app, pg_temp
as $$
begin
  if p_mode is null or p_mode not in ('weekly', 'days') then
    raise exception using errcode = 'P0001',
      message = 'Elegí si se repite por semana o en días sueltos.', hint = 'INVALID_SERIES_MODE';
  end if;

  if p_mode = 'days' then
    if p_dates is null or cardinality(p_dates) = 0
       or exists (select 1 from unnest(p_dates) as u(x) where u.x is null) then
      raise exception using errcode = 'P0001',
        message = 'Marcá al menos un día en el calendario.', hint = 'INVALID_DATES';
    end if;
    if (select count(distinct u.x) from unnest(p_dates) as u(x)) > 100 then
      raise exception using errcode = 'P0001',
        message = 'Podés marcar hasta 100 días sueltos.', hint = 'SERIES_TOO_MANY';
    end if;
    return (select max(u.x) from unnest(p_dates) as u(x));
  end if;

  if p_start is null then
    raise exception using errcode = 'P0001',
      message = 'Elegí desde qué día se repite.', hint = 'INVALID_DATE';
  end if;

  if not app.valid_weekdays(p_weekdays) then
    raise exception using errcode = 'P0001',
      message = 'Los días de la semana no son válidos.', hint = 'INVALID_WEEKDAYS';
  end if;

  if not app.valid_weeks_of_month(p_weeks) then
    raise exception using errcode = 'P0001',
      message = 'Las semanas del mes no son válidas.', hint = 'INVALID_WEEKS_OF_MONTH';
  end if;

  if p_end is null then
    return (app.today() + interval '12 months')::date;
  end if;

  if p_end < p_start then
    raise exception using errcode = 'P0001',
      message = 'La fecha «hasta» tiene que ser igual o posterior a la fecha «desde».', hint = 'SERIES_RANGE_INVALID';
  end if;

  if p_end > (p_start + interval '24 months')::date then
    raise exception using errcode = 'P0001',
      message = 'La repetición puede abarcar como máximo 24 meses desde la primera fecha. Si no tiene fin, elegí «Sin fecha de fin».',
      hint = 'SERIES_RANGE_TOO_LONG';
  end if;

  return p_end;
end;
$$;

comment on function app.agenda_check_rule(text, date, date, smallint[], smallint[], date[]) is
  'Uso interno (0100, P45): valida una regla de repetición de la Agenda y devuelve hasta qué fecha se generan repeticiones. Errores: INVALID_SERIES_MODE, INVALID_DATES, SERIES_TOO_MANY (más de 100 días sueltos), INVALID_DATE, INVALID_WEEKDAYS, INVALID_WEEKS_OF_MONTH, SERIES_RANGE_INVALID, SERIES_RANGE_TOO_LONG (más de 24 meses con fin).';

-- Destinatarios válidos de una serie: dueños o administradores activos, distintos de quien llama.
create function app.agenda_valid_recipients(p_ids uuid[])
returns uuid[]
language plpgsql
stable
set search_path = public, app, pg_temp
as $$
declare
  v_ids uuid[];
begin
  select coalesce(array_agg(distinct t.x), array[]::uuid[]) into v_ids
  from unnest(coalesce(p_ids, array[]::uuid[])) as t(x)
  where t.x is not null;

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

  return v_ids;
end;
$$;

comment on function app.agenda_valid_recipients(uuid[]) is
  'Uso interno (0100, P45): ids únicos de destinatarios de una serie; AGENDA_SHARE_INVALID_RECIPIENT si alguno no es dueño o administrador activo, o es quien llama (mismo criterio que share_agenda_item).';

-- Inserta las repeticiones de una serie en las fechas dadas, con sus destinatarios, y devuelve los ids.
create function app.agenda_insert_series_items(
  p_series public.agenda_series,
  p_dates date[],
  p_recipients uuid[]
)
returns uuid[]
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_day date;
  v_month date;
  v_id uuid;
  v_ids uuid[] := array[]::uuid[];
  v_t jsonb := p_series.template;
begin
  foreach v_day in array p_dates
  loop
    v_month := date_trunc('month', v_day)::date;

    insert into public.agenda_items (
      kind, month, day, position, work_type, time_text, place, client_person, people, observation,
      border_color, fill_color, owner_id, series_id, created_by, updated_by
    ) values (
      'evento', v_month, v_day,
      (select coalesce(max(i.position), -1) + 1 from public.agenda_items i
        where i.month = v_month and i.kind = 'evento' and i.owner_id = p_series.owner_id),
      v_t ->> 'work_type', v_t ->> 'time_text', v_t ->> 'place', v_t ->> 'client_person',
      v_t ->> 'people', v_t ->> 'observation',
      p_series.border_color, p_series.fill_color, p_series.owner_id, p_series.id,
      p_series.owner_id, p_series.owner_id
    ) returning id into v_id;

    v_ids := array_append(v_ids, v_id);
  end loop;

  if cardinality(v_ids) > 0 and cardinality(coalesce(p_recipients, array[]::uuid[])) > 0 then
    insert into public.agenda_item_shares (item_id, profile_id, shared_by)
    select i, r, p_series.owner_id
    from unnest(v_ids) as i, unnest(p_recipients) as r
    where r <> p_series.owner_id
    on conflict (item_id, profile_id) do nothing;
  end if;

  return v_ids;
end;
$$;

comment on function app.agenda_insert_series_items(public.agenda_series, date[], uuid[]) is
  'Uso interno (0100, P45): crea un evento por fecha con los campos y colores de la serie, a nombre de su autor y compartido con p_recipients; devuelve los ids creados.';

-- Vista previa (D-14, D-16): no escribe nada.
create function public.preview_agenda_series(
  p_mode text,
  p_start date default null,
  p_end date default null,
  p_weekdays smallint[] default null,
  p_weeks_of_month smallint[] default null,
  p_dates date[] default null,
  p_include_holidays boolean default true
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_upto date;
  v_include boolean := coalesce(p_include_holidays, true);
  v_dates jsonb;
  v_skipped jsonb;
  v_count int;
begin
  perform app.require_role('owner', 'admin');

  v_upto := app.agenda_check_rule(p_mode, p_start, p_end, p_weekdays, p_weeks_of_month, p_dates);

  select coalesce(jsonb_agg(jsonb_build_object(
           'date', d.event_date, 'weekday', extract(dow from d.event_date)::int,
           'is_holiday', d.is_holiday, 'holiday_name', d.holiday_name) order by d.event_date)
           filter (where v_include or not d.is_holiday), '[]'::jsonb),
         coalesce(jsonb_agg(jsonb_build_object('date', d.event_date, 'name', d.holiday_name) order by d.event_date)
           filter (where not v_include and d.is_holiday), '[]'::jsonb),
         count(*) filter (where v_include or not d.is_holiday)
  into v_dates, v_skipped, v_count
  from app.agenda_series_dates(p_mode, p_start, p_end, p_weekdays, p_weeks_of_month, p_dates, v_upto) d;

  if v_count > app.agenda_series_max_dates() then
    raise exception using errcode = 'P0001',
      message = 'La repetición genera más de ' || app.agenda_series_max_dates() || ' fechas. Acortá el período.',
      hint = 'SERIES_TOO_MANY';
  end if;

  return jsonb_build_object(
    'mode', p_mode,
    'open_ended', (p_mode = 'weekly' and p_end is null),
    'count', v_count,
    'dates', v_dates,
    'holidays_skipped', v_skipped,
    'generated_until', v_upto,
    'max_dates', app.agenda_series_max_dates()
  );
end;
$$;

comment on function public.preview_agenda_series(text, date, date, smallint[], smallint[], date[], boolean) is
  'Vista previa de una repetición de la Agenda (0100, P45, D-14 y D-16): no escribe nada. O, A. p_mode: weekly (p_start, p_weekdays 0 a 6 con 0 = domingo, p_weeks_of_month 1 a 5 con 5 = la última o null = todas, p_end o null = sin fecha de fin) o days (p_dates). p_include_holidays (por omisión true: los feriados no se saltean). Sin fin, carga los próximos 12 meses. Devuelve {mode, open_ended, count, dates [{date, weekday, is_holiday, holiday_name}], holidays_skipped [{date, name}] (solo con p_include_holidays false), generated_until (hasta dónde se generaría), max_dates}. Count 0 no es error (create_agenda_series falla con SERIES_EMPTY). Errores: INVALID_SERIES_MODE, INVALID_DATES, INVALID_DATE, INVALID_WEEKDAYS, INVALID_WEEKS_OF_MONTH, SERIES_RANGE_INVALID, SERIES_RANGE_TOO_LONG (más de 24 meses con fin), SERIES_TOO_MANY (más de 400 fechas o 100 días sueltos).';

revoke execute on function public.preview_agenda_series(text, date, date, smallint[], smallint[], date[], boolean) from public, anon;
grant execute on function public.preview_agenda_series(text, date, date, smallint[], smallint[], date[], boolean) to authenticated;

-- Alta de una serie (D-12 a D-17), desde cero o a partir de un evento existente.
create function public.create_agenda_series(
  p_mode text,
  p_start date default null,
  p_end date default null,
  p_weekdays smallint[] default null,
  p_weeks_of_month smallint[] default null,
  p_dates date[] default null,
  p_include_holidays boolean default true,
  p_fields jsonb default null,
  p_border_color smallint default null,
  p_fill_color smallint default null,
  p_from_item_id uuid default null,
  p_share_with uuid[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
  v_series public.agenda_series;
  v_start date := p_start;
  v_upto date;
  v_include boolean := coalesce(p_include_holidays, true);
  v_fields jsonb;
  v_border smallint := p_border_color;
  v_fill smallint := p_fill_color;
  v_recipients uuid[];
  v_dates date[];
  v_ids uuid[];
  v_dates_arg date[] := p_dates;
begin
  perform app.require_role('owner', 'admin');

  if p_from_item_id is not null then
    select * into v_item from public.agenda_items i
    where i.id = p_from_item_id
      and (i.owner_id = auth.uid()
           or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
    for update;

    if v_item.id is null then
      raise exception using errcode = 'P0001',
        message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
    end if;

    if v_item.kind <> 'evento' then
      raise exception using errcode = 'P0001',
        message = 'Solo se pueden repetir los eventos.', hint = 'INVALID_AGENDA_KIND';
    end if;

    if v_item.owner_id <> auth.uid() then
      raise exception using errcode = 'P0001',
        message = 'Solo quien creó el evento puede repetirlo.', hint = 'FORBIDDEN';
    end if;

    if v_item.series_id is not null then
      raise exception using errcode = 'P0001',
        message = 'Ese evento ya se repite.', hint = 'AGENDA_ITEM_ALREADY_REPEATED';
    end if;

    v_fields := app.agenda_event_fields(jsonb_build_object(
      'work_type', v_item.work_type, 'time_text', v_item.time_text, 'place', v_item.place,
      'client_person', v_item.client_person, 'people', v_item.people, 'observation', v_item.observation));
    v_border := v_item.border_color;
    v_fill := v_item.fill_color;
    v_start := coalesce(v_start, v_item.day);

    -- D-17: las repeticiones se comparten con las mismas personas (más quien lo compartió, si la
    -- serie la arma el autor y el evento tiene destinatarios).
    select coalesce(array_agg(s.profile_id), array[]::uuid[]) into v_recipients
    from public.agenda_item_shares s
    join public.profiles p on p.id = s.profile_id and p.is_active and p.deleted_at is null
    join public.user_roles ur on ur.profile_id = p.id and ur.role in ('owner', 'admin')
    where s.item_id = v_item.id and s.profile_id <> auth.uid();
  else
    v_fields := app.agenda_event_fields(p_fields);
    v_recipients := app.agenda_valid_recipients(p_share_with);
  end if;

  if (v_border is not null and (v_border < 0 or v_border > 19))
     or (v_fill is not null and (v_fill < 0 or v_fill > 19)) then
    raise exception using errcode = 'P0001',
      message = 'El color tiene que ser un número de 0 a 19.', hint = 'INVALID_COLOR';
  end if;

  v_upto := app.agenda_check_rule(p_mode, v_start, p_end, p_weekdays, p_weeks_of_month, v_dates_arg);

  select coalesce(array_agg(d.event_date order by d.event_date), array[]::date[]) into v_dates
  from app.agenda_series_dates(p_mode, v_start, p_end, p_weekdays, p_weeks_of_month, v_dates_arg, v_upto) d
  where (v_include or not d.is_holiday)
    and (v_item.id is null or d.event_date <> v_item.day);

  if cardinality(v_dates) = 0 then
    raise exception using errcode = 'P0001',
      message = 'Ninguna fecha cumple con lo que elegiste.', hint = 'SERIES_EMPTY';
  end if;

  if cardinality(v_dates) > app.agenda_series_max_dates() then
    raise exception using errcode = 'P0001',
      message = 'La repetición genera más de ' || app.agenda_series_max_dates() || ' fechas. Acortá el período.',
      hint = 'SERIES_TOO_MANY';
  end if;

  insert into public.agenda_series (
    owner_id, mode, starts_on, ends_on, weekdays, weeks_of_month, custom_dates, include_holidays,
    template, border_color, fill_color, share_with, generated_until, created_by, updated_by
  ) values (
    auth.uid(), p_mode, coalesce(v_start, v_dates[1]),
    case when p_mode = 'days' then v_upto else p_end end,
    case when p_mode = 'weekly' then p_weekdays end,
    case when p_mode = 'weekly' then p_weeks_of_month end,
    case when p_mode = 'days' then (select array_agg(distinct u.x order by u.x) from unnest(v_dates_arg) as u(x)) end,
    v_include, v_fields, v_border, v_fill, v_recipients, v_upto, auth.uid(), auth.uid()
  ) returning * into v_series;

  v_ids := app.agenda_insert_series_items(v_series, v_dates, v_recipients);

  if v_item.id is not null then
    update public.agenda_items set series_id = v_series.id, updated_by = auth.uid() where id = v_item.id;
  end if;

  return jsonb_build_object(
    'series_id', v_series.id,
    'count', cardinality(v_ids),
    'item_ids', to_jsonb(v_ids),
    'first_day', v_dates[1],
    'last_day', v_dates[cardinality(v_dates)],
    'open_ended', (p_mode = 'weekly' and p_end is null),
    'generated_until', v_upto,
    'linked_item_id', v_item.id
  );
end;
$$;

comment on function public.create_agenda_series(text, date, date, smallint[], smallint[], date[], boolean, jsonb, smallint, smallint, uuid, uuid[]) is
  'Crea una serie de eventos de la Agenda (0100, P45, D-12 a D-17). O, A. Reglas como preview_agenda_series: p_mode weekly (p_start, p_weekdays, p_weeks_of_month, p_end o null = sin fin: se cargan 12 meses y la tarea diaria agrega los siguientes) o days (p_dates); p_include_holidays (por omisión true: no se saltean). Desde cero: p_fields (work_type, time_text, place, client_person, people, observation; al menos uno, EMPTY_AGENDA_ITEM), colores 0 a 19 y p_share_with (dueños o administradores activos). A partir de un evento existente: p_from_item_id (solo su autor, FORBIDDEN si no; solo eventos; AGENDA_ITEM_ALREADY_REPEATED si ya se repite): toma sus campos, colores y destinatarios, p_start por omisión es su día, el evento queda como parte de la serie y no se duplica su fecha. Cada repetición es un evento propio (mismo mes que su día) compartido con los mismos destinatarios (D-17). No crea turnos ni asigna personas (D-12). Errores: los de preview_agenda_series, SERIES_EMPTY (ninguna fecha cumple), INVALID_COLOR, AGENDA_ITEM_NOT_FOUND, AGENDA_SHARE_INVALID_RECIPIENT. Devuelve {series_id, count (eventos creados, sin contar el existente), item_ids, first_day, last_day, open_ended, generated_until, linked_item_id}.';

revoke execute on function public.create_agenda_series(text, date, date, smallint[], smallint[], date[], boolean, jsonb, smallint, smallint, uuid, uuid[]) from public, anon;
grant execute on function public.create_agenda_series(text, date, date, smallint[], smallint[], date[], boolean, jsonb, smallint, smallint, uuid, uuid[]) to authenticated;

-- Editar «este y los siguientes» (D-15): cambia los campos y colores del evento elegido y de las
-- repeticiones posteriores que sigan pendientes. No toca las resueltas ni las canceladas ni las
-- que la persona no puede editar. «Solo este» es save_agenda_item.
create function public.update_agenda_series_from(
  p_item_id uuid,
  p_fields jsonb,
  p_border_color smallint default null,
  p_fill_color smallint default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
  v_fields jsonb;
  v_updated int;
  v_skipped int;
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_item_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;

  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  if v_item.series_id is null then
    raise exception using errcode = 'P0001',
      message = 'Ese evento no se repite.', hint = 'AGENDA_NOT_IN_SERIES';
  end if;

  if (p_border_color is not null and (p_border_color < 0 or p_border_color > 19))
     or (p_fill_color is not null and (p_fill_color < 0 or p_fill_color > 19)) then
    raise exception using errcode = 'P0001',
      message = 'El color tiene que ser un número de 0 a 19.', hint = 'INVALID_COLOR';
  end if;

  v_fields := app.agenda_event_fields(p_fields);

  -- El evento elegido se edita siempre; los posteriores, solo si siguen pendientes y son editables.
  update public.agenda_items i
  set work_type = v_fields ->> 'work_type',
      time_text = v_fields ->> 'time_text',
      place = v_fields ->> 'place',
      client_person = v_fields ->> 'client_person',
      people = v_fields ->> 'people',
      observation = v_fields ->> 'observation',
      border_color = p_border_color,
      fill_color = p_fill_color,
      updated_by = auth.uid()
  where i.series_id = v_item.series_id
    and (i.id = v_item.id
         or (i.day > v_item.day
             and i.status = 'pending'
             and (i.owner_id = auth.uid()
                  or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))));

  get diagnostics v_updated = row_count;

  select count(*) into v_skipped
  from public.agenda_items i
  where i.series_id = v_item.series_id and i.day > v_item.day
    and not (i.status = 'pending'
             and (i.owner_id = auth.uid()
                  or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid())));

  -- Las repeticiones nuevas (tarea diaria) salen con los campos nuevos: solo las puede cambiar el autor.
  update public.agenda_series s
  set template = v_fields, border_color = p_border_color, fill_color = p_fill_color, updated_by = auth.uid()
  where s.id = v_item.series_id and s.owner_id = auth.uid();

  return jsonb_build_object('series_id', v_item.series_id, 'updated', v_updated, 'skipped', v_skipped);
end;
$$;

comment on function public.update_agenda_series_from(uuid, jsonb, smallint, smallint) is
  'Edita «este y los siguientes» de una serie de la Agenda (0100, P45, D-15). O, A, con acceso al evento (autor o destinatario). p_fields reemplaza los seis campos del evento (al menos uno, EMPTY_AGENDA_ITEM) y los colores (0 a 19). Cambia el evento elegido y las repeticiones posteriores que sigan pendientes y que la persona pueda editar; no toca las resueltas ni las canceladas. Si quien llama es el autor, las repeticiones que se generen después salen con los datos nuevos. «Solo este» es save_agenda_item. Errores: AGENDA_ITEM_NOT_FOUND, AGENDA_NOT_IN_SERIES, EMPTY_AGENDA_ITEM, INVALID_COLOR. Devuelve {series_id, updated (incluye el elegido), skipped (posteriores que no se tocaron)}.';

revoke execute on function public.update_agenda_series_from(uuid, jsonb, smallint, smallint) from public, anon;
grant execute on function public.update_agenda_series_from(uuid, jsonb, smallint, smallint) to authenticated;

-- Eliminar «este y los siguientes» (D-15): solo el autor. Borra el evento elegido y las repeticiones
-- posteriores pendientes; deja las resueltas y las canceladas, y corta la serie para que la tarea
-- diaria no la extienda.
create function public.delete_agenda_series_from(p_item_id uuid)
returns jsonb
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_item public.agenda_items;
  v_series public.agenda_series;
  v_deleted int;
  v_kept int;
  v_series_deleted boolean := false;
begin
  perform app.require_role('owner', 'admin');

  select * into v_item from public.agenda_items i
  where i.id = p_item_id
    and (i.owner_id = auth.uid()
         or exists (select 1 from public.agenda_item_shares s where s.item_id = i.id and s.profile_id = auth.uid()))
  for update;

  if v_item.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos ese elemento de la agenda.', hint = 'AGENDA_ITEM_NOT_FOUND';
  end if;

  if v_item.owner_id <> auth.uid() then
    raise exception using errcode = 'P0001',
      message = 'Solo quien creó el elemento puede eliminarlo. Podés quitarlo de tu agenda.', hint = 'FORBIDDEN';
  end if;

  if v_item.series_id is null then
    raise exception using errcode = 'P0001',
      message = 'Ese evento no se repite.', hint = 'AGENDA_NOT_IN_SERIES';
  end if;

  select * into v_series from public.agenda_series s where s.id = v_item.series_id for update;

  select count(*) into v_kept
  from public.agenda_items i
  where i.series_id = v_item.series_id and i.day > v_item.day and i.status <> 'pending';

  delete from public.agenda_items i
  where i.series_id = v_item.series_id
    and (i.id = v_item.id or (i.day > v_item.day and i.status = 'pending'));

  get diagnostics v_deleted = row_count;

  if not exists (select 1 from public.agenda_items i where i.series_id = v_series.id) then
    delete from public.agenda_series where id = v_series.id;
    v_series_deleted := true;
  elsif v_series.mode = 'weekly' then
    update public.agenda_series
    set ends_on = least(coalesce(ends_on, v_item.day - 1), greatest(starts_on, v_item.day - 1)), updated_by = auth.uid()
    where id = v_series.id;
  else
    update public.agenda_series s
    set custom_dates = coalesce(
          (select array_agg(u.x order by u.x) from unnest(s.custom_dates) as u(x) where u.x < v_item.day),
          array[]::date[]),
        ends_on = coalesce((select max(u.x) from unnest(s.custom_dates) as u(x) where u.x < v_item.day), s.starts_on),
        updated_by = auth.uid()
    where s.id = v_series.id;
  end if;

  return jsonb_build_object('series_id', v_series.id, 'deleted', v_deleted, 'kept', v_kept, 'series_deleted', v_series_deleted);
end;
$$;

comment on function public.delete_agenda_series_from(uuid) is
  'Elimina «este y los siguientes» de una serie de la Agenda (0100, P45, D-15). O, A; solo el autor (FORBIDDEN si no). Borra el evento elegido y las repeticiones posteriores que sigan pendientes; no toca las resueltas ni las canceladas. Corta la serie: queda con fin el día anterior, así que la tarea diaria no la extiende (si no queda ningún evento, borra la serie). «Solo este» es delete_agenda_item. Errores: AGENDA_ITEM_NOT_FOUND, FORBIDDEN, AGENDA_NOT_IN_SERIES. Devuelve {series_id, deleted, kept (posteriores resueltas o canceladas que se conservan), series_deleted}.';

revoke execute on function public.delete_agenda_series_from(uuid) from public, anon;
grant execute on function public.delete_agenda_series_from(uuid) to authenticated;

-- Resumen de una serie para el detalle del evento (autor o destinatario de alguna repetición).
create function public.get_agenda_series(p_series_id uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_series public.agenda_series;
begin
  perform app.require_role('owner', 'admin');

  select * into v_series from public.agenda_series s
  where s.id = p_series_id
    and (s.owner_id = auth.uid()
         or exists (
           select 1 from public.agenda_items i
           join public.agenda_item_shares sh on sh.item_id = i.id and sh.profile_id = auth.uid()
           where i.series_id = s.id));

  if v_series.id is null then
    raise exception using errcode = 'P0001',
      message = 'No encontramos esa repetición.', hint = 'AGENDA_SERIES_NOT_FOUND';
  end if;

  return jsonb_build_object(
    'id', v_series.id,
    'mode', v_series.mode,
    'starts_on', v_series.starts_on,
    'ends_on', v_series.ends_on,
    'open_ended', (v_series.mode = 'weekly' and v_series.ends_on is null),
    'weekdays', to_jsonb(v_series.weekdays),
    'weeks_of_month', to_jsonb(v_series.weeks_of_month),
    'custom_dates', to_jsonb(v_series.custom_dates),
    'include_holidays', v_series.include_holidays,
    'generated_until', v_series.generated_until,
    'owner_id', v_series.owner_id,
    'items_count', (select count(*) from public.agenda_items i where i.series_id = v_series.id),
    'pending_count', (select count(*) from public.agenda_items i where i.series_id = v_series.id and i.status = 'pending')
  );
end;
$$;

comment on function public.get_agenda_series(uuid) is
  'Resumen de una serie de la Agenda (0100, P45): {id, mode, starts_on, ends_on, open_ended, weekdays, weeks_of_month, custom_dates, include_holidays, generated_until, owner_id, items_count, pending_count}. O, A; solo el autor o un destinatario de alguna repetición (AGENDA_SERIES_NOT_FOUND si no).';

revoke execute on function public.get_agenda_series(uuid) from public, anon;
grant execute on function public.get_agenda_series(uuid) to authenticated;

-- Tarea diaria (D-14): mantiene cargados los próximos 12 meses en las series sin fin. Solo agrega
-- fechas posteriores a generated_until: no recrea las borradas a mano y es idempotente. Las series
-- cortadas (con fin) no se extienden. Saltea series cuyo autor ya no es dueño o administrador
-- activo. Devuelve cuántos eventos creó. p_today existe para las pruebas.
create function app.extend_agenda_series(p_today date default null)
returns integer
language plpgsql
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_today date := coalesce(p_today, app.today());
  v_horizon date := (coalesce(p_today, app.today()) + interval '12 months')::date;
  v_series public.agenda_series;
  v_dates date[];
  v_ids uuid[];
  v_recipients uuid[];
  v_count int := 0;
begin
  for v_series in
    select s.*
    from public.agenda_series s
    where s.mode = 'weekly'
      and s.ends_on is null
      and s.generated_until < v_horizon
    order by s.id
    for update skip locked
  loop
    if not exists (
      select 1
      from public.profiles p
      join public.user_roles ur on ur.profile_id = p.id and ur.role in ('owner', 'admin')
      where p.id = v_series.owner_id and p.is_active and p.deleted_at is null
    ) then
      continue;
    end if;

    select coalesce(array_agg(d.event_date order by d.event_date), array[]::date[]) into v_dates
    from app.agenda_series_dates(
           'weekly', v_series.generated_until + 1, null, v_series.weekdays, v_series.weeks_of_month, null, v_horizon
         ) d
    where (v_series.include_holidays or not d.is_holiday)
      and not exists (
        select 1 from public.agenda_items i where i.series_id = v_series.id and i.day = d.event_date
      );

    select coalesce(array_agg(p.id), array[]::uuid[]) into v_recipients
    from unnest(v_series.share_with) as r(x)
    join public.profiles p on p.id = r.x and p.is_active and p.deleted_at is null
    join public.user_roles ur on ur.profile_id = p.id and ur.role in ('owner', 'admin');

    if cardinality(v_dates) > 0 then
      v_ids := app.agenda_insert_series_items(v_series, v_dates, v_recipients);
      v_count := v_count + cardinality(v_ids);
    end if;

    update public.agenda_series set generated_until = v_horizon where id = v_series.id;
  end loop;

  return v_count;
end;
$$;

comment on function app.extend_agenda_series(date) is
  'Tarea diaria de la Agenda (0100, P45, D-14): para cada serie semanal sin fin crea los eventos desde generated_until + 1 hasta los próximos 12 meses (p_today + 12 meses; p_today existe para las pruebas) y adelanta generated_until. Idempotente (si ya llegó al horizonte no hace nada) y no recrea fechas borradas a mano. No extiende series con fin, ni cortadas («este y los siguientes»), ni de un autor que ya no es dueño o administrador activo. Las repeticiones nuevas se comparten con share_with (solo quienes sigan activos). La programa pg_cron todos los días. Devuelve cuántos eventos creó.';

revoke execute on function app.agenda_series_max_dates() from public, anon, authenticated;
revoke execute on function app.agenda_event_fields(jsonb) from public, anon, authenticated;
revoke execute on function app.agenda_series_dates(text, date, date, smallint[], smallint[], date[], date) from public, anon, authenticated;
revoke execute on function app.agenda_check_rule(text, date, date, smallint[], smallint[], date[]) from public, anon, authenticated;
revoke execute on function app.agenda_valid_recipients(uuid[]) from public, anon, authenticated;
revoke execute on function app.agenda_insert_series_items(public.agenda_series, date[], uuid[]) from public, anon, authenticated;
revoke execute on function app.extend_agenda_series(date) from public, anon, authenticated;

-- Programación diaria (03:20 de Argentina = 06:20 UTC). Mismo patrón tolerante que 0082: si
-- pg_cron no está, avisa y sigue (se programa desde el panel, ver docs/database.md).
do $$
begin
  begin
    create extension if not exists pg_cron;
  exception
    when others then
      raise warning 'P45.1: no se pudo habilitar pg_cron (%). Habilitala desde el panel y programá la tarea (docs/database.md).', sqlerrm;
  end;

  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('extend-agenda-series', '20 6 * * *', 'select app.extend_agenda_series()');
  else
    raise warning 'P45.1: pg_cron no está habilitada: la extensión diaria de las series de la Agenda NO quedó programada.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------------------------------
-- 4. Coordinador: empleados y calendario de solo lectura (OT-05, D-21 a D-24)
-- ---------------------------------------------------------------------------------------------

-- Condición común: persona activa con rol empleado o coordinador, sin rol de dueño ni de
-- administrador. Las dos RPC de abajo la repiten (no se abre ninguna política RLS de employees,
-- employee_leaves, shifts ni assignments: la base entrega solo los datos permitidos, D-23).
create function app.coordinator_visible_employee(p_profile_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public, app, pg_temp
as $$
  select exists (
    select 1
    from public.employees e
    join public.profiles p on p.id = e.profile_id
    where e.profile_id = p_profile_id
      and e.deleted_at is null
      and e.status = 'active'
      and p.deleted_at is null
      and p.is_active
      and exists (
        select 1 from public.user_roles ur
        where ur.profile_id = p.id and ur.role in ('employee', 'supervisor')
      )
      and not exists (
        select 1 from public.user_roles ur
        where ur.profile_id = p.id and ur.role in ('owner', 'admin')
      )
  );
$$;

comment on function app.coordinator_visible_employee(uuid) is
  'Uso interno (0100, P45, D-21): true si la persona es un empleado activo con rol empleado o coordinador y sin rol de dueño ni administrador (las personas que ve un coordinador en «Empleados»).';

revoke execute on function app.coordinator_visible_employee(uuid) from public, anon, authenticated;

-- Listado de empleados activos para el coordinador (D-21): nombre, foto y legajo, por legajo.
create function public.get_coordinator_employees()
returns table (
  profile_id uuid,
  first_name text,
  last_name text,
  employee_number integer,
  avatar_path text,
  is_coordinator boolean
)
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
begin
  perform app.require_role('supervisor');

  return query
  select p.id,
         p.first_name,
         p.last_name,
         e.employee_number,
         p.avatar_path,
         exists (select 1 from public.user_roles ur where ur.profile_id = p.id and ur.role = 'supervisor')
  from public.employees e
  join public.profiles p on p.id = e.profile_id
  where app.coordinator_visible_employee(e.profile_id)
  order by e.employee_number, p.last_name, p.first_name, p.id;
end;
$$;

comment on function public.get_coordinator_employees() is
  'Listado de empleados activos para el coordinador (0100, P45, D-21). Solo rol supervisor (FORBIDDEN si no). Incluye a quienes tienen rol empleado o coordinador, activos y no dados de baja; no incluye a quienes tienen rol de dueño o administrador. Devuelve profile_id, first_name, last_name, employee_number (legajo), avatar_path (la foto: la lee con la política avatars_select_coordinator del bucket avatars) e is_coordinator, ordenado por legajo. No entrega teléfono, DNI, domicilio ni ningún otro dato personal y no abre las políticas de employees.';

revoke execute on function public.get_coordinator_employees() from public, anon;
grant execute on function public.get_coordinator_employees() to authenticated;

-- Calendario de una persona del listado en un período (D-22 a D-24). Los nombres de las claves de
-- assignments son los de v_assignments_board (los que usa buildCronogramaMonth).
create function public.get_coordinator_employee_calendar(
  p_employee_id uuid,
  p_from date,
  p_to date
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public, app, pg_temp
as $$
declare
  v_employee jsonb;
  v_assignments jsonb;
  v_leaves jsonb;
begin
  perform app.require_role('supervisor');

  if p_from is null or p_to is null or p_to < p_from then
    raise exception using
      errcode = 'P0001',
      message = 'El período no es válido.',
      hint = 'INVALID_DATE_RANGE';
  end if;

  if p_to - p_from > 62 then
    raise exception using
      errcode = 'P0001',
      message = 'El período puede abarcar como máximo 62 días.',
      hint = 'DATE_RANGE_TOO_LONG';
  end if;

  if p_employee_id is null or not app.coordinator_visible_employee(p_employee_id) then
    raise exception using
      errcode = 'P0001',
      message = 'No encontramos a esa persona.',
      hint = 'EMPLOYEE_NOT_FOUND';
  end if;

  select jsonb_build_object(
           'profile_id', p.id,
           'first_name', p.first_name,
           'last_name', p.last_name,
           'employee_number', e.employee_number,
           'avatar_path', p.avatar_path
         )
  into v_employee
  from public.employees e
  join public.profiles p on p.id = e.profile_id
  where e.profile_id = p_employee_id;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', a.id,
           'shift_id', sh.id,
           'shift_date', sh.shift_date,
           'shift_status', sh.status,
           'employee_id', a.employee_id,
           'effective_start_time', coalesce(a.start_time, sh.start_time),
           'effective_end_time', coalesce(a.end_time, sh.end_time),
           'effective_open_ended', (sh.open_ended and a.end_time is null),
           'client_id', sh.client_id,
           'client_legal_name', cl.legal_name,
           'client_name', coalesce(nullif(btrim(cl.trade_name), ''), cl.legal_name),
           'client_calendar_color', cl.calendar_color,
           'site_id', sh.site_id,
           'site_name', si.name
         ) order by sh.shift_date, coalesce(a.start_time, sh.start_time), a.id), '[]'::jsonb)
  into v_assignments
  from public.assignments a
  join public.shifts sh on sh.id = a.shift_id and sh.deleted_at is null
  join public.clients cl on cl.id = sh.client_id
  join public.sites si on si.id = sh.site_id
  where a.employee_id = p_employee_id
    and a.removed_at is null
    and sh.status <> 'cancelled'
    and sh.shift_date between p_from and p_to;

  select coalesce(jsonb_agg(jsonb_build_object(
           'id', el.id,
           'starts_on', el.starts_on,
           'ends_on', el.ends_on,
           'reason', el.reason
         ) order by el.starts_on, el.id), '[]'::jsonb)
  into v_leaves
  from public.employee_leaves el
  where el.employee_id = p_employee_id
    and el.deleted_at is null
    and el.starts_on <= p_to
    and (el.ends_on is null or el.ends_on >= p_from);

  return jsonb_build_object(
    'employee', v_employee,
    'from', p_from,
    'to', p_to,
    'assignments', v_assignments,
    'leaves', v_leaves
  );
end;
$$;

comment on function public.get_coordinator_employee_calendar(uuid, date, date) is
  'Calendario de una persona del listado del coordinador (0100, P45, D-22 a D-24). Solo rol supervisor (FORBIDDEN si no). p_employee_id tiene que ser una persona de get_coordinator_employees (EMPLOYEE_NOT_FOUND si no); período de hasta 62 días (INVALID_DATE_RANGE, DATE_RANGE_TOO_LONG). Devuelve {employee {profile_id, first_name, last_name, employee_number, avatar_path}, from, to, assignments, leaves}. assignments: las asignaciones vigentes (no quitadas) de turnos no cancelados del período, con las claves de v_assignments_board que usa buildCronogramaMonth: id, shift_id, shift_date, shift_status, employee_id, effective_start_time, effective_end_time, effective_open_ended, client_id, client_legal_name, client_name (nombre de fantasía o razón social), client_calendar_color, site_id, site_name. leaves: las licencias no dadas de baja que tocan el período, con id, starts_on, ends_on (nulo = abierta) y reason tal cual se cargó (D-24). No devuelve teléfono, DNI, horas, calificaciones, contraseñas ni las observaciones del calendario (D-23). Los feriados salen de la tabla holidays, que ya leen todos los usuarios.';

revoke execute on function public.get_coordinator_employee_calendar(uuid, date, date) from public, anon;
grant execute on function public.get_coordinator_employee_calendar(uuid, date, date) to authenticated;

-- Foto de las personas del listado (D-21): avatars_select_own_or_admin (0030) solo deja listar la
-- propia carpeta y, a owner/admin, todas; el coordinador necesita poder consultar la foto de quienes
-- ve en «Empleados». Función auxiliar propia: exige el rol supervisor y solo responde true/false
-- para el primer segmento de la ruta (una carpeta que no es uuid da false, sin castear a ciegas).
-- coordinator_visible_employee sigue sin grant: esta es la única puerta y no devuelve datos.
create function app.coordinator_can_see_avatar_folder(p_folder text)
returns boolean
language sql
stable
security definer
set search_path = public, app, pg_temp
as $$
  select app.has_role('supervisor')
    and p_folder ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and app.coordinator_visible_employee(
      case when p_folder ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
           then p_folder::uuid end
    );
$$;

comment on function app.coordinator_can_see_avatar_folder(text) is
  'Uso de la política avatars_select_coordinator (0100, P45, D-21): true si quien consulta es coordinador y la carpeta (primer segmento de la ruta) es el id de una persona del listado de get_coordinator_employees. Una carpeta que no es uuid da false.';

revoke execute on function app.coordinator_can_see_avatar_folder(text) from public, anon;
grant execute on function app.coordinator_can_see_avatar_folder(text) to authenticated;

create policy avatars_select_coordinator
  on storage.objects for select to authenticated
  using (
    bucket_id = 'avatars'
    and (select app.has_role('supervisor'))
    and app.coordinator_can_see_avatar_folder((storage.foldername(name))[1])
  );

