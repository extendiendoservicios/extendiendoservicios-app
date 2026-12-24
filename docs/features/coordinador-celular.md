# Celular del coordinador: coordinación libre y jornada (P24.2)

Especificación: `Docs/Plan_Maestro/modulos/P24_coordinacion_libre_y_jornada.md` (CJ-01 a CJ-34). Contrato de la base:
`docs/database.md`, sección «Coordinación libre y jornada del coordinador» (migraciones `0062` y `0063`, P24.1).

Desde P24.2 el coordinador no recibe supervisiones asignadas: ve todos los turnos del día, inicia su jornada, elige un
turno y «Supervisar» registra el inicio. Las horas del coordinador son las de su jornada (inicio a fin menos pausas); el
tiempo de cada supervisión es informativo.

## Pantallas (`/sup`)

| Pantalla                 | Ruta                                             | Archivo                                   | Qué hace                                                                                                                                                               |
| ------------------------ | ------------------------------------------------ | ----------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| SUP-02 Hoy               | `/sup`                                           | `src/pages/sup/TodayPage.tsx`             | Barra de jornada arriba (`WorkdayBar`) y lista de turnos del día abajo (`TodayShiftsList`). Quien también es empleado ve antes «Tus servicios de hoy».                 |
| SUP-03 Detalle del turno | `/sup/turnos/:shiftId`                           | `src/pages/sup/SupervisorShiftPage.tsx`   | Datos del turno y de la sede (con `SiteInfo`: contacto, acceso, horario y restricciones si están cargados), empleados, quién más lo supervisa y el botón «Supervisar». |
| SUP-04 Supervisión       | `/sup/supervisiones/:id`                         | `src/pages/sup/SupervisionDetailPage.tsx` | La supervisión en curso: empleados con acceso a calificar, «Descartar» y «Cerrar supervisión».                                                                         |
| SUP-05 Calificar         | `/sup/supervisiones/:id/calificar/:assignmentId` | `src/pages/sup/RateEmployeePage.tsx`      | Sin cambios de flujo.                                                                                                                                                  |
| SUP-06 Cerrar            | `/sup/supervisiones/:id/cerrar`                  | `src/pages/sup/CloseSupervisionPage.tsx`  | Nota general y «Cerrar supervisión» (`complete_supervision`, registra el fin con la posición).                                                                         |
| SUP-07 Supervisiones     | `/sup/supervisiones`                             | `src/pages/sup/SupervisionsPage.tsx`      | Las supervisiones abiertas (`in_progress`). Ya no hay «asignadas».                                                                                                     |
| SUP-08 Historial         | `/sup/historial`                                 | `src/pages/sup/HistoryPage.tsx`           | Jornadas por día: horas netas, horario, pausas y supervisiones (con su duración informativa).                                                                          |

Se quitó la ruta `/sup/supervisiones/:id/registro` (SUP-04 anterior, `SupervisionAttendancePage`): el inicio se registra al
tomar el turno y el fin al cerrar. `supervision_check_in`, `supervision_check_out`, `assign_supervision` y
`mark_supervision_not_done` están revocadas (dan `42501`) y la app ya no las llama; «No se pudo realizar» desapareció del
cierre (si empezó por error, se descarta).

## Barra de jornada (SUP-02)

`src/features/coordinator/components/WorkdayBar.tsx`. Lee `v_my_workdays` del día (`useTodayWorkdayQuery`, relectura cada
30 s) y ofrece los botones según el estado:

| Estado                             | Etiqueta                                        | Botones                                                 |
| ---------------------------------- | ----------------------------------------------- | ------------------------------------------------------- |
| Sin jornada de hoy                 | Sin iniciar                                     | Iniciar jornada                                         |
| En marcha, sin supervisión abierta | En actividad                                    | Pausar, Finalizar jornada                               |
| En marcha, con supervisión abierta | Supervisando (con cliente y sede)               | Pausar y Finalizar deshabilitados con el motivo (CJ-29) |
| En pausa                           | En pausa (desde la hora y el motivo, si lo hay) | Reanudar, Finalizar jornada                             |
| Finalizada                         | Finalizada                                      | Reabrir jornada                                         |
| Cerrada sola a las 23:55 (CJ-31)   | Cerrada automáticamente, con aviso              | Reabrir jornada                                         |

- **Contador**: horas netas de `v_my_workdays.worked_minutes`; mientras la jornada está en marcha se le suman los minutos
  transcurridos desde la última lectura (solo la diferencia entre dos relojes del dispositivo, nunca la hora absoluta del
  teléfono) y cada lectura nueva lo vuelve a anclar al valor del servidor. En pausa o finalizada no avanza.
- **Hora de cada evento**: la que devuelve el servidor (`started_at`, `ended_at`, pausas).
- **Pausar** abre un diálogo con el motivo opcional (hasta 300 caracteres).
- **Sin conexión**: aviso y botones deshabilitados.

## Posición y consentimiento (CJ-20, CJ-21, ADR-009)

Cada botón de la jornada y de la supervisión pide la posición con el flujo de consentimiento de B1 y **registra siempre**,
con o sin coordenadas. Las coordenadas no se muestran.

- Jornada (`WorkdayBar`): si el consentimiento falta o el texto cambió (`useLocationConsent`), `LocationConsentGate` muestra
  el texto de la empresa en un diálogo (mismo `LocationConsentScreen` de EMP-06). Aceptar guarda el consentimiento y pide el
  permiso del navegador; «Continuar sin ubicación» sigue sin coordenadas. Con consentimiento, `getCurrentPositionSafe`
  (6 s) pide la posición; si falla o no llega, el evento se registra sin coordenadas.
- «Supervisar» (SUP-03) y «Cerrar supervisión» (SUP-06): además del consentimiento usan el panel en vivo de B1
  (`useGeoFichaje` + `GeoFichajePanel`: mapa de la sede, precisión, «Esperar mejor señal», motivo opcional si queda fuera de
  zona). Después de «Supervisar» se muestra `AttendanceResultScreen` con la hora y la validación que devolvió la base. Si el
  consentimiento se acepta en ese momento, hay que volver a tocar el botón (la posición en vivo recién empieza).
- La vista `v_supervisor_today` no trae el radio de la sede: el mapa de SUP-03 usa el radio general por defecto. El
  resultado que vale es el que calcula la base.

## Lista de turnos del día (SUP-02)

`TodayShiftsList` + `src/features/coordinator/shifts.ts`, sobre `v_supervisor_today` (`src/api/supervisorToday.ts`, relectura
cada 30 s para ver rápido quién tomó un turno):

- Dos bloques: **Mis sedes** (`is_priority`, por sede o por cliente, CJ-24) y **Otras sedes**, con buscador por cliente o sede
  (sin acentos ni mayúsculas; filtra solo «Otras sedes»).
- En cada bloque: en curso, después por empezar y al final terminados; dentro de cada grupo, por hora de inicio.
- Cada turno muestra «Supervisando: Ana» y/o «Supervisó: Luis» (el propio coordinador figura como «Vos»).
- Se puede tomar cualquier turno: las sedes propias solo ordenan.

## Próximos días (SUP-10, P31 y P32, D-05, D-06)

`/sup/proximos`, primera opción de «Más» (la barra inferior ya tiene las cinco pestañas posibles y a 390 px no entra una
sexta). `UpcomingPage` arma un minicalendario (`UpcomingCalendar`, en `src/features/upcomingDays/`) y debajo el detalle
del día elegido (`UpcomingShiftsList`):

- El calendario abre en **mañana** (fecha de Buenos Aires, `todayInBuenosAires`) y deja elegir de mañana a hoy + 60; los
  demás días y los meses sin días habilitados quedan deshabilitados. Un punto marca los días con turnos. Cada botón lleva
  `aria-label` con la fecha completa, `aria-pressed` y `aria-current` en el elegido.
- Se pide al servidor el rango del mes visible (`get_supervisor_shifts`, `fetchSupervisorShifts` en
  `src/api/supervisorToday.ts`; el servidor recorta a mañana..hoy + 60). Clave de consulta por mes.
- Detalle del día: «Mis sedes» y «Otras sedes» con los mismos componentes de «Hoy» (`ShiftsBlock`, en modo `consultOnly`)
  y el buscador por cliente o sede en «Otras sedes».
- El día elegido vive en la dirección (`?dia=2026-12-26`, `useUpcomingDay`): «Volver» desde un detalle regresa al mismo día.
- Cada tarjeta (P45.4, D-19, D-20) nombra a los empleados además de la cantidad y avisa «Falta cubrir 1 lugar» / «Faltan
  cubrir N lugares» (`missingStaffLabel`). Sin estado ni «Supervisar»: el turno se toma el día.
- Tocar una tarjeta abre SUP-11 (`/sup/proximos/:shiftId?dia=AAAA-MM-DD`, `UpcomingShiftPage`), solo de consulta: horario,
  sede, empleados asignados y otros coordinadores. Sin «Supervisar», sin retiro de insumos y sin pedir la ubicación.
  Reutiliza las tarjetas de SUP-03 (`ShiftDetailCards`). Con la fecha en la dirección se puede entrar directo o recargar;
  el botón «Volver a Próximos días» usa el historial o, si se entró directo, va a `/sup/proximos?dia=…`.
- Si la persona también es empleada, arriba van «Tus servicios» de ese día (`get_my_services`, `fetchMyServices` en
  `src/api/myDay.ts`, `UpcomingRow`).
- Estado vacío por día: «No hay turnos el miércoles 25 de noviembre».

## Ubicación con señal deficiente (P45.4, D-18)

- Jornada (`WorkdayBar`): `searchPositionWithFallback` (`src/lib/geolocation.ts`) pide alta precisión y, a la vez, Wi-Fi o
  antenas; resuelve apenas hay una lectura de 100 m o mejor, o a los 15 s con la mejor que haya. Mientras busca muestra
  «Buscando tu ubicación…» y «Registrar sin esperar». Nunca rechaza ni bloquea, y un doble toque no registra dos veces.
- Fichajes de servicios y supervisiones (`useLivePosition`): si la búsqueda falla por falta de señal o por tiempo, reintenta
  sola mientras la pantalla está abierta (espera de 10 s, 20 s, 40 s, tope 60 s), y de inmediato al volver a primer plano o
  recuperar la conexión. Con el permiso negado no reintenta. No pierde la mejor lectura ni cambia los avisos.

## «Supervisar», «Descartar» y «Cerrar»

- **Supervisar** (`take_supervision`): deshabilitado, con el motivo a la vista, si no hay jornada iniciada, si está en pausa o
  finalizada (CJ-07), si ya tiene otra supervisión abierta (CJ-08) y en cualquier turno del día, empezado o no, haya llegado o no el empleado (OD-08). Si ya supervisó ese turno puede volver: el botón dice «Supervisar de nuevo» y abre una supervisión nueva (OD-10, ya no existe `ALREADY_SUPERVISED`). SUP-03 y la lista de SUP-02 muestran sus pasadas anteriores del turno con la hora y a cuántos calificó (`v_supervisor_today.supervisors` trae todas; `my_supervision_*` es la abierta o la última no cancelada).
- **Descartar** (`discard_supervision`, SUP-04): solo mientras no calificó a nadie; queda cancelada y puede volver a tomar el
  turno. Pide confirmación.
- **Cerrar** (`complete_supervision`): ya no exige calificar (OD-09, desaparece `RATINGS_PENDING`). Cuentan los
  empleados asignados con inicio registrado; los ausentes no se califican y el propio coordinador, si también es empleado
  del turno, queda fuera (CJ-28). SUP-04 y SUP-06 avisan «Te falta calificar a…» (en SUP-06, con acceso a calificar) y SUP-06
  pide confirmación («Cerrar igual») antes de cerrar. Una supervisión «Sin cerrar»
  por el cierre automático de la jornada solo se ve, no se cierra desde el celular.
- La ventana de edición de la calificación (P-083) no corre mientras la supervisión sigue abierta; corre desde que se
  registra el fin (`isRatingWindowClosed`).

## Errores

`src/features/coordinator/errors.ts` traduce los `hint` de las RPC a mensajes claros (`coordinatorErrorMessage`, mismo
patrón que `src/features/geo/errors.ts`): `ON_LEAVE`, `WORKDAY_*`, `SUPERVISION_OPEN`, `SUPERVISION_ALREADY_OPEN`,
`NOT_TODAY`, `SUPERVISION_HAS_RATINGS`, etc. `RATINGS_PENDING` y `ALREADY_SUPERVISED` ya no existen (P27).

## Archivos

- `src/api/myWorkdays.ts` (jornada: lectura y RPC), `src/api/supervisorToday.ts` (turnos del día),
  `src/api/mySupervisions.ts` (`takeSupervision`, `discardSupervision`, `completeSupervision` con la firma nueva; se quitaron
  `supervisionCheckIn`, `supervisionCheckOut` y `markSupervisionNotDone`).
- `src/features/coordinator/`: `workday.ts`, `shifts.ts`, `ratings.ts`, `schemas.ts`, `errors.ts` (lógica pura con tests),
  `components/` (`WorkdayBar`, `TodayShiftsList`, `LocationConsentGate`) y `fixtures.ts` / `testUtils.tsx` (solo tests).

## Empleados del coordinador (P45.5, OT-05, D-21 a D-24)

«Más > Empleados» (`/sup/empleados`, SUP-12) lista a los empleados y coordinadores activos (no a la dirección ni a la
administración) con foto, nombre, legajo y la marca «Coordinador», por legajo y con buscador por nombre, apellido o
legajo, sin distinguir acentos. La búsqueda vive en la dirección (`?q=`): «Volver» desde el calendario deja el listado como
estaba. Al tocar a una persona se abre su calendario (`/sup/empleados/:profileId?mes=AAAA-MM`, SUP-13), con flechas de mes;
se puede entrar directo por la dirección.

- **Datos:** solo por las RPC de la 0100, `get_coordinator_employees` y `get_coordinator_employee_calendar` (período de
  hasta 62 días; el calendario pide el mes). El coordinador sigue sin leer `employees`, `employee_leaves`, `shifts` ni
  `assignments`, ni las observaciones del calendario, y la pantalla no llama a esas consultas. Los feriados salen de
  `useHolidaysQuery`, que cualquier usuario puede leer. La foto usa `avatarUrl` (política `avatars_select_coordinator`).
- **Mismo calendario que la dirección, solo para ver:** el mes se arma con `buildCronogramaMonth` (turnos con los colores del
  cliente, feriados y licencias con el motivo tal cual se cargó, D-24). No hay edición, impresión ni enlaces a `/admin`.
- **A 390 px:** la grilla de siete columnas de la dirección necesita unos 860 px y cortaría sedes y horarios. En el celular
  el mismo mes se muestra como lista de los días con algo (`CoordinatorMonthList`): fecha a la izquierda y, a la derecha,
  cada turno con «08:00 a 12:30» y la sede completa en el color del cliente, el feriado y la licencia con su motivo.
- **Archivos:** `src/api/coordinatorEmployees.ts`, `src/features/supervisions/` (`coordinatorEmployeesFilter.ts`,
  `CoordinatorMonthList.tsx`), `src/pages/sup/EmployeesPage.tsx` y `EmployeeCalendarPage.tsx`, rutas en
  `src/app/routes/supervisorRoutes.tsx`.

## Búsqueda de ubicación: una falla por fuente (P45.5)

`searchPositionWithFallback` (`src/lib/geolocation.ts`) cuenta las fallas **por fuente** (GPS y Wi-Fi/antenas). Antes
contaba errores en general: como `watchPosition` puede avisar «sin señal» más de una vez, dos avisos del GPS cortaban la
búsqueda aunque la otra siguiera en curso. Ahora corta solo si fallaron todas las fuentes que arrancaron, una fuente que
vuelve a dar lectura deja de contar como fallida, y el permiso negado corta enseguida. Nunca bloquea el registro.
