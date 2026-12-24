# Corregir asignaciones y cancelar turnos pasando a la gente (P45.2, OT-01)

Pantallas de la dirección y de los administradores con «Gestionar asistencia». La base es la migración 0100 (`correct_assignment`, `correct_assignment_preview`, `cancel_shift_with_moves`); el front no calcula nada que el servidor ya decide.

## Qué se puede hacer

- **Corregir la asignación de una persona** en un turno en curso, finalizado o cancelado, o en uno «sin cubrir»/«asignado» cuyo horario ya empezó sin que nadie fichara (P45.2c; `isCorrectionStatus(status, startsAt)` compara con `v_shifts_board.starts_at`, que el servidor calcula en hora de Argentina, no la del dispositivo; `correct_assignment` acepta ese origen porque solo rechaza el turno cancelado como destino): pasarla a otro turno o quitarla del turno, sin límite de antigüedad. En los turnos que todavía no empezaron siguen «Franja propia» y «Quitar» de siempre.
- **Cancelar un turno** decidiendo qué pasa con cada persona asignada: «Dejar libre» (lo de hoy, por omisión) o «Pasar a otro turno».

Nada se borra: la asignación queda quitada con su motivo, quién y cuándo, y conserva sus fichajes como historia. Deja de sumar horas, de figurar en las planillas y de ocupar el horario de la persona.

## Pantallas

- `ShiftDetail` (ADM-06): en un turno en curso, finalizado o cancelado cada persona tiene **«Corregir asignación»**. En un turno en curso, o ya empezado sin fichajes, reemplaza a «Quitar» (que está incluido en el diálogo, como «Quitar del turno»), para no dejar dos botones casi iguales; «Franja propia» se conserva. Un turno cancelado muestra a sus personas con la acción. Permiso: `canCorrectAssignments` (dueño, o administrador con `manage_attendance`); los coordinadores no corrigen.
- `CorrectAssignmentDialog`: «Pasar a otro turno» o «Quitar del turno», con motivo obligatorio. Antes de confirmar muestra lo que dice la vista previa del servidor:
  - dotación completa del destino: ofrece **aumentarla en uno** y no deja confirmar sin aceptarlo;
  - choque de horario (con enlace «Ver turno») o licencia que bloquea (destinos futuros): lo dice y bloquea; en un destino pasado la licencia solo avisa;
  - destino que ya pasó: las **dos horas propuestas por el servidor** (las que fichó la persona o, si no fichó, las del turno; el diálogo aclara cuál), editables. En un destino en curso solo se propone la entrada. Se muestran y se mandan siempre en hora de Argentina (`UTC-03:00`), no la del dispositivo;
  - lo que **se queda en el turno original** (fotos, tareas hechas, insumos, faltantes, supervisiones, calificaciones, D-10);
  - si el turno original queda **sin nadie**: cancelarlo con el mismo motivo (sugerido, solo con `cancel_shifts`) o dejarlo sin cubrir.
    El botón de confirmar dice lo que va a pasar («Quitar a Ana del turno y cancelar el turno»).
- `CancelShiftDialog` (usado por el detalle del turno, la lista del día y la Agenda; mismas props): para quien puede corregir asignaciones delega en `CancelShiftWithMovesDialog`, que lista a las personas asignadas. Si nadie se pasa (o no hay asignados) cancela como siempre con `cancel_shift`. Si alguien pasa, manda todo junto con `cancel_shift_with_moves`; si un pase falla **no se cancela nada**, se muestra el mensaje del servidor (empieza con el apellido de la persona) y se conserva lo elegido. Quien no puede corregir ve el diálogo de siempre.
- `CorrectionTargetPicker` (compartido): elegir el destino, **turno existente** (por fecha, con buscador por cliente o sede; no ofrece el de origen ni los cancelados) o **turno nuevo** (cliente, sede, fecha, hora de inicio y fin, o «A terminar»).
- `useTargetPlan` + `TargetPlanView` (compartidos): piden la vista previa, juntan avisos y guardan lo que edita quien corrige (aumentar la dotación, las horas).

## Archivos

- `src/api/corrections.ts`: las tres RPC. El turno nuevo se manda con las claves `client_id, site_id, date, start, end, open_ended`.
- `src/features/planning/correction.ts`: lógica pura (borrador del destino, horas en hora de Argentina, avisos, textos); con sus pruebas.
- `src/features/planning/correctionQueries.ts`: vista previa (sin polling), mutaciones y la invalidación de todo lo afectado: planificación, turnos, asistencia, empleados (ficha y calendario), clientes, resumen, atención, agenda, supervisiones, fotos, insumos y calificaciones.

## Historial de asistencia de la ficha del empleado

`fetchEmployeeAttendanceHistory` ahora trae también las asignaciones quitadas con fichajes (`removed_at`, `removed_reason`). En la ficha se rotulan **«Quitado del turno»** con el motivo, sin horas («No suma»). No suman en el total del período (`sumWorkedMinutes`) ni entran en la planilla impresa (`printableEntries`); tampoco cuentan como inasistencia.

## Eventos de seguridad (ADM-31)

«Asignación corregida» está en el filtro y su detalle cuenta qué se hizo (pasó a otro turno / nuevo / ya realizado / quitó), las horas fichadas y las cargadas en hora de Argentina, si fue al cancelar el turno y el motivo. La persona es el «objetivo» del evento.

## Límites conocidos

- Al cancelar y pasar a varias personas a un mismo turno nuevo, cada una carga su destino por separado; el servidor las junta en un solo turno solo si los datos del turno nuevo son idénticos.
- El selector de turno existente busca por fecha (un día a la vez) sobre `v_shifts_board`.

## Ajustes de P45.2c

- La fecha del turno existente y la del turno nuevo arrancan en la fecha del turno original (`shiftDate`), no en hoy, tanto en «Corregir asignación» como en «Pasar a otro turno» al cancelar.
- Los diálogos no se ensanchan: la grilla del contenido es `minmax(0, 1fr)`, los bloques llevan `min-w-0` y el botón de confirmar parte el texto en renglones.
- Eventos de seguridad (ADM-31): el detalle de «Asignación corregida» dice de qué turno salió la persona y a cuál pasó («De Clínica del Parque · Olivos, mié 6 ene 09:30–12:30, a …»). Se resuelve con una sola lectura de `v_shifts_board` por los ids `shift_id` y `target_shift_id` de las filas cargadas (`fetchCorrectionShiftRefs`); un turno que ya no se puede leer sale como «un turno que ya no existe» y, si la consulta falla, el detalle queda como antes. El texto largo se parte en renglones en la tabla y en la tarjeta del celular.
