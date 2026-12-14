# Agenda (P37, AG-01 a AG-25)

Mi agenda personal (P40): `/admin/agenda` (ADM-40), solo dueños y administradores. Reemplaza la agenda de papel. Especificación: `Docs/Plan_Maestro/modulos/P37_agenda.md`. Base de datos: migraciones 0092 (pizarra) y 0093 (lista diaria).

## Qué hay en pantalla

- **Calendario** (AG-04): lunes a domingo, número de día automático, feriados en rojo (`useHolidaysQuery`), días de otros meses atenuados, eventos como bloques con su borde y relleno y «+N» si no entran. Tocar un día abre `AgendaDayDialog`, con un formulario por evento (Trabajo, Hora, Lugar, Cliente/Persona, Personas, Observación, fecha para moverlo de día, colores, Estado, Duplicar al mes siguiente, Eliminar con confirmación).
- **Sugerencias** (AG-07): `SuggestInput` ofrece sedes, clientes y empleados, pero acepta cualquier texto. No guarda vínculos. «Personas» completa solo el último valor separado por coma.
- **Nuevos** (AG-08 y AG-09): siete columnas con «+» al pie; el bloque se edita en un diálogo (incluye la columna). «Crear cliente» abre `/admin/clientes/nuevo` con nombre, dirección y observación precargados.
- **Notas** (AG-10): renglones con viñeta y check, edición en el mismo renglón, colores, Duplicar y Eliminar.
- **Colores** (AG-11): `agendaColors.ts`, 20 colores (10 saturados y sus pasteles); desde P44 ya no existe el verde «resuelto» (índice 20). El texto se elige por contraste (AA). `AgendaColorPicker` tiene los grupos «Borde» y «Relleno» y «Sin color».
- **Estado** (AG-12, reemplazado en P44): ver «Fechas, estados y orden (P44)».
- **Lista de empleados** (AG-15 y AG-21 a AG-25): todo el personal activo por legajo (2 dígitos; 3 si pasa de 99), con renglón fijo, turnos y licencias del día (automáticos, por hora) y renglones libres (agregar, editar, subir, bajar, borrar). Los coordinadores suman su jornada y supervisiones (solo lectura, con enlace al detalle). Desde cada turno se puede «Cambiar horario» (`AssignmentTimeDialog`) y «Cancelar turno» (`CancelShiftDialog`, con motivo y capacidad `cancel_shifts`; avisa si el turno tiene otras personas). «Copiar para WhatsApp» arma el texto del parte (`whatsappText.ts`) y, si el portapapeles falla, lo muestra en un diálogo.
- **Calculadora** (AG-18): `calculator.ts` (lógica pura) y `AgendaCalculator`; también con el teclado cuando tiene el foco.
- **Imprimir** (AG-19): hoja A4 apaisada con membrete, calendario, Nuevos y Notas; reusa la hoja `calendar-print-portal` de Planificación (`print-color-adjust: exact`).
- **Celular** (AG-20, menos de 768 px): lista de días con eventos y mini grilla para saltar; Nuevos en una columna; luego Notas, Lista de empleados y Calculadora.

## Código

- `src/api/agenda.ts`: lecturas por PostgREST (`agenda_items`, `agenda_employee_colors`, `agenda_staff_lines`, `v_employees`, `employee_leaves`, `shift_observations`) y RPC (`save_agenda_item`, `delete_agenda_item`, `set_agenda_item_status`, `get_agenda_month`, `duplicate_agenda_item_to_next_month`, `mark_agenda_item_client`, `set_agenda_employee_color`, `set_agenda_employee_fixed_line`, `save_agenda_staff_line`, `delete_agenda_staff_line`). Errores tipados con `ApiError` (`hint`: `AGENDA_ITEM_NOT_FOUND`, `INVALID_COLOR`, `INVALID_BUDGET`, `INVALID_DATE`, `INVALID_SLOT`, `EMPTY_AGENDA_ITEM`, `INVALID_AGENDA_TEXT`, `TEXT_TOO_LONG`, `STAFF_LINE_NOT_FOUND`, `EMPLOYEE_NOT_FOUND`, `CLIENT_NOT_FOUND`).
- `src/features/agenda/`: `schemas.ts` (zod), `queries.ts` (claves `['agenda', ...]`, sondeo de 60 s), `agendaMonth.ts` (grilla del mes), `dailyList.ts` y `whatsappText.ts` (lista diaria y parte), `calculator.ts`, `clientPrefill.ts` y `components/`.
- La edición de un evento, bloque o nota manda siempre el elemento completo: el servidor reemplaza todos los campos.

## Precarga del alta de cliente (AG-09)

La Agenda navega a `/admin/clientes/nuevo` con `location.state = { agendaPrefill: { agendaItemId, legalName, adminAddress, notes, returnTo } }`. `ClientFormPage` lo lee con `readAgendaClientPrefill` (solo en el alta), precarga razón social, dirección y notas y, al crear el cliente, llama a `mark_agenda_item_client` y vuelve a `returnTo` (la Agenda en el mismo mes). Si el vínculo falla, el cliente igual queda creado y se avisa.

## Detalle de jornada y paneles plegables (P38, AH-01 a AH-13)

- Desde 1024 px la pantalla tiene tres columnas: panel **Detalle de jornada** (20 rem), calendario con «Nuevos» (columna flexible) y panel derecho con **Notas, Lista de empleados y Calculadora**, en ese orden.
- El Detalle de jornada (`AgendaDayPanel`) muestra lo mismo que el popup del día (`AgendaDayContent`, compartido) con el selector de fechas `AgendaDayPicker` (compartido con la Lista de empleados). Arranca en hoy y es independiente del mes del calendario: si su día cae en otro mes, carga los eventos de ese mes (`useAgendaItemsQuery`) y los feriados de ese año.
- Clic en un día: con el panel desplegado, el panel pasa a ese día y el día queda marcado en el calendario (`aria-selected`); con el panel plegado, en tablet y en celular se abre el popup.
- Los dos paneles (`AgendaSidePanel`) se pliegan a una tira con un botón (`aria-expanded`, `aria-controls`, tooltip; el foco queda en el botón). La Lista de empleados se pliega con una flechita a la izquierda de WhatsApp; plegada, WhatsApp sigue copiando el parte del día elegido.
- Preferencias por usuario en `localStorage` (`agendaPanelPreference.ts`): `es.agenda.detail.<userId>`, `es.agenda.side.<userId>` y `es.agenda.list.<userId>`. Sin preferencia, todo arranca desplegado salvo el Detalle de jornada entre 1024 y 1279 px.
- Por debajo de 1024 px no hay paneles laterales: se apilan Calendario, Nuevos, Notas, Lista y Calculadora. La impresión no cambia.

## Pruebas

`agendaColors`, `calculator`, `dailyList` (orden por legajo, formato, parte de WhatsApp con el ejemplo del grupo), `agendaMonth`, `schemas`, `clientPrefill` y los componentes `AgendaCalculator` y `AgendaColorPicker`. Desde P38: `agendaPanelPreference`, `AgendaEmployeeList` (plegable), `AgendaDayPanel` y `AgendaPage` (paneles y clic en el calendario).

## Agenda personal y compartida (P40, AP-01 a AP-17)

- Cada dueño y administrador ve solo lo suyo y lo que le compartieron. La lectura es la vista `v_agenda_items` (agrega `owner_id`, `owner_name` y `shared_with`), y las claves de TanStack Query llevan el usuario: `['agenda', 'items', userId, mes]`. La lista de empleados sigue compartida.
- «Compartir con la agenda de…» (`AgendaShareDialog`): menú ⋮ de los eventos, botón en el formulario de Nuevos e ícono en las notas. Lista a los dueños y administradores activos (`user_roles` + `profiles`), sin uno mismo. El autor puede destildar para sacar; el destinatario solo suma.
- El destinatario ve «Quitar de mi agenda» en lugar de «Eliminar» (`unshare_agenda_item` sobre sí mismo). El `FORBIDDEN` de eliminar o sacar a otro muestra un texto propio del front (`agendaShare.ts`).
- Indicador (AP-14): ícono `Users` con tooltip, «Compartido con Ana, Juan» (autor) o «De María» (destinatario), también en el chip del calendario y en la impresión.
- En pantalla no se usa la palabra «pizarra»: siempre «agenda» (AP-17).

## Fechas, estados y orden (P44, OS-01 a OS-03 y OS-05, D-01 a D-09 y D-17)

Migración 0099. Todo el texto de pantalla está en español rioplatense.

- **Lectura del mes**: `fetchAgendaItems` llama a la RPC `get_agenda_month(p_month)` (antes filtraba `agenda_items`/`v_agenda_items` por `month`). Incluye las notas cuyo rango de fechas toca el mes (D-02). El servidor no garantiza el orden: el front ordena. Las claves siguen siendo `['agenda', 'items', userId, mes]`; Realtime (0097) y las mutaciones invalidan el prefijo `['agenda', 'items']`, así que una nota con rango que se toca en otro mes se refresca en todos los meses cargados.
- **Fechas y horario de las notas** (D-01, D-04): `remind_from`, `remind_to`, `time_from`, `time_to`, todos opcionales. Arriba del texto va una línea chica (`formatNoteWhen`: «Mar 15 dic · 9:00–11:00», «15 dic → 20 dic», «Desde 15 dic»). El botón de calendario de la barra de acciones abre el panel «Recordar desde», «Hasta», «Horario de» y «Horario a». Se guardan con `save_agenda_item` (`p_fields.remind_from/remind_to/time_from/time_to`; la edición reemplaza todo, por eso cada guardado de la nota manda también las fechas). Una nota que ya existe se guarda con su propio mes (con «desde», el servidor lo deriva). Validación en `agendaNoteWhenSchema` / `validateNoteWhen`: «hasta» no anterior a «desde» y exige «desde»; la hora «a» exige la «de» y es posterior. Los errores `INVALID_DATE_RANGE` e `INVALID_TIME_RANGE` se muestran con un mensaje claro (`agendaNoteErrorText`).
- **Orden de las notas** (D-03, `notesOf`): primero las que tienen fecha (por «desde» y hora de inicio; sin hora antes que con hora ese día), después las que no (por `position`). Resueltas y canceladas al final de su grupo.
- **Orden de los eventos en una celda** (D-05, `sortEventsByTime`): por hora cuando `time_text` empieza con una hora reconocible (`9`, `9:30`, `09:30 h`, `9.30`; `leadingTimeMinutes`); los demás mantienen su orden y van después.
- **Estados** (D-07, D-08): `status` = `pending`, `done` o `cancelled`, con `set_agenda_item_status`. En notas, eventos (calendario, panel del día y tarjeta de lectura) y Nuevos, un menú chico (`AgendaStatusMenu`, o submenú «Estado» en el ⋮ del evento) reemplaza al botón «Resuelto». Resuelto lleva un tilde verde y cancelado una cruz roja (`AgendaStatusIcon`, con texto accesible) al principio del renglón o bloque; lo cancelado se ve tachado y apagado. Los colores no cambian: ya no se usa el relleno 20 (`noteVisibleFill`, `RESOLVED_FILL_INDEX` y `fillBeforeResolved` se eliminaron). La impresión agrega «(resuelto)» o «(cancelado)» en texto.
- **Duplicar** (D-06): no se ofrece en las notas con fechas.
- **Altura de las notas** (D-17, commit `7af495ba`): el campo vuelve a medir cuando cambia su ancho o pasa de oculto a visible; no se tocó.
