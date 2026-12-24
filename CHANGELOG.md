# Changelog

Todos los cambios notables de este proyecto se documentan en este archivo.

El formato está basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/)
y este proyecto sigue [Versionado Semántico](https://semver.org/lang/es/) (ADR-020).

## [Sin publicar]

## [0.43.0] - 2026-12-24

Corrección de turnos, Agenda con repetición, reintento de ubicación y empleados para el coordinador (P45). Migración 0100.

### Agregado

- Turnos: «Corregir asignación» en turnos en curso, finalizados, cancelados o ya pasados sin fichar. Quita a la persona o la pasa a otro turno, existente o nuevo, con motivo. Lo anterior queda como historia y no suma horas.
- Cancelar un turno permite decidir qué pasa con cada persona: queda libre o pasa a otro turno.
- Eventos de seguridad: «Asignación corregida», con el turno de origen, el de destino, las horas y el motivo.
- Agenda: repetir eventos por semana o en días sueltos, con o sin fecha de fin, y editar o eliminar «Solo este» o «Este y los siguientes».
- Fichaje y jornada: reintento cuando la ubicación falla o es poco precisa.
- Coordinador: detalle de los turnos de Próximos días, y «Empleados» en «Más», con el listado de activos y el calendario de cada persona, de solo lectura.

## [0.42.0] - 2026-12-14

Notas de la Agenda con fechas, horario y estados; imágenes y video de YouTube en avisos y anuncios; el coordinador resuelve y entrega los avisos de faltante de insumos (P44). Migración 0099.

### Agregado

- Agenda: las notas pueden llevar «Recordar desde», «hasta» y un horario; aparecen en cada mes de su rango. Las notas con fecha se ordenan por fecha y hora, y los eventos de cada día por hora.
- Agenda: estados Pendiente, Resuelto (tilde verde) y Cancelado (cruz roja) en notas, eventos y Nuevos.
- Avisos y anuncios: hasta 3 imágenes y un video de YouTube, ambos opcionales. En el celular se ven en miniatura; la imagen completa se descarga al tocarla y el video se reproduce dentro del aviso al tocar «Ver video».
- Insumos del coordinador: «Avisos de faltante» con «Resolver» y «Entregar» (registra el retiro en nombre de quien avisó y deja el aviso resuelto), y retiro «Para mí / Otra persona».

### Cambiado

- Agenda: resolver ya no pinta el elemento de verde; conserva sus colores. Los elementos que estaban en verde vuelven al color que tenían.
- La confirmación de «Avisar faltante» menciona que también lo puede resolver un coordinador.

### Corregido

- Agenda: las notas ya no quedan aplastadas con el texto oculto al desplegar el bloque o al cambiar el ancho de la ventana.

## [0.41.0] - 2026-12-11

Administración puede eliminar registros sin historia con registro de quién lo hizo, y buscador escribible en Consumo por cliente (P43). Migración 0098.

### Agregado

- Insumos › Consumo por cliente: los filtros de cliente y de sede tienen una celda para escribir parte del nombre.

### Cambiado

- Las personas con rol de administración pueden eliminar turnos, turnos de un servicio, servicios, sedes, clientes y empleados sin historia, con las mismas reglas que la dirección. Un administrativo no puede eliminar a una persona con rol de dirección, y nadie puede eliminarse a sí mismo.
- Eventos de seguridad: «Registro eliminado por la dirección» pasa a «Registro eliminado» (la persona que lo hizo sigue a la vista). En un turno eliminado, el detalle suma el cliente y las personas que estaban asignadas.

## [0.40.0] - 2026-12-04

Hoja impresa de jornadas del coordinador reordenada (P42.1), motivo escrito al ajustar stock (P42.2) y notas de la Agenda que se actualizan al instante (P42.3). Migración 0097.

### Agregado

- Agenda: las notas, eventos y Nuevos se actualizan al instante para todas las personas que los tienen, sin esperar el minuto. Si alguien está escribiendo en una nota y otra persona la cambia, no se le borra lo que escribe: al salir del campo aparece «Otra persona cambió esta nota», con «Ver su versión» o «Guardar la mía».
- Insumos: al ajustar stock con el motivo «Otro» aparece «Escribí el motivo». Ese texto se ve como motivo en Movimientos, en el historial del artículo y en el Excel.

### Cambiado

- Hoja de asistencia de un coordinador: la sección de jornadas tiene columnas Fecha, Detalle, Personal supervisado, Inicio, Fin, Pausas, Duración y Horas netas. La fila de la jornada va sombreada y dice cuántas supervisiones tuvo y cuánto duraron. Cada supervisión tiene su horario y su duración en columnas y las personas del turno. La palabra «informativo» se reemplaza por una nota al pie: la duración de las supervisiones está incluida en la jornada y no se suma al total.

## [0.39.0] - 2026-11-30

Agenda personal con «Compartir con la agenda de…» (P40), Notas plegable (P38.3) y menú de colores en columnas (P39.4). Migración 0095.

### Agregado

- Agenda: cada dueño y cada administrador tiene su propia agenda, con eventos, Nuevos y Notas. Nadie más la ve. La Lista de empleados sigue siendo compartida. Lo que ya estaba cargado queda en la agenda de quien lo creó.
- Agenda: «Compartir con la agenda de…» en notas, eventos y Nuevos. Es el mismo elemento en todas las agendas, así que lo que cambia uno lo ven todos. Quien lo recibe puede editarlo y marcarlo como resuelto, y tiene «Quitar de mi agenda». Solo quien lo creó puede eliminarlo. Un ícono indica «Compartido con…» o «De…».
- Agenda: el bloque de Notas se pliega con una flechita, como la Lista de empleados. Plegado, «Agregar» lo despliega.

### Cambiado

- Agenda: el subtítulo pasa a ser «Mi agenda personal».

### Corregido

- El menú «Cambiar color» del calendario del cliente, el cronograma semanal y el calendario del empleado ya no se sale de la pantalla con los 32 colores. Va en dos columnas cuando hay lugar y, si no, en una sola que se puede desplazar.

## [0.38.0] - 2026-11-30

Agenda con detalle de jornada y paneles plegables (P38) y paleta de 32 colores en clientes y calendarios (P39). Migración 0094.

### Agregado

- Agenda: panel nuevo «Detalle de jornada» a la izquierda del calendario. Muestra los eventos del día, con el mismo menú que el detalle del día, y tiene su propio selector de fechas (día anterior, día siguiente, calendario y «Hoy»). Al tocar un día del calendario, el panel pasa a ese día y el día queda marcado.
- Agenda: el panel de la izquierda (Detalle de jornada) y el de la derecha (Notas, Lista de empleados y Calculadora) se pliegan a una tira angosta, como la barra lateral de secciones, y cada usuario los encuentra como los dejó. En pantallas de menos de 1440 px queda uno solo desplegado a la vez.
- Clientes y calendarios: la paleta suma los 20 colores de la Agenda, saturados y pasteles, a los 12 de siempre (32 en total). El selector los muestra en dos grupos, «Clásicos» y «Agenda». Vale para el color del cliente en todos los calendarios, cronogramas, leyendas, impresiones y el mapa, y para el color de las observaciones del calendario del empleado. Ningún cliente cambia de color.

### Cambiado

- Agenda: Notas pasa arriba de la Lista de empleados. La lista se pliega con una flechita junto al botón «WhatsApp», que sigue copiando el parte con la lista plegada, y la calculadora sube.
- Agenda: con el panel de la izquierda plegado, al tocar un día se abre el detalle del día como antes. En los títulos de Nuevos, los días se abrevian (Lun, Mar…) cuando no entran.
- Los clientes nuevos reciben el color menos usado entre los 32.

## [0.37.0] - 2026-11-28

Agenda, la pizarra mensual de la dirección (P37). Migraciones 0092 y 0093.

### Agregado

- Nueva sección «Agenda», para dueños y administradores, que reemplaza la agenda de papel y los anotadores. Tiene un calendario del mes con eventos por día. Al tocar un día se abre el detalle; cada evento tiene Trabajo, Hora, Lugar, Cliente/Persona, Personas y Observación, y un menú para editarlo, marcarlo como resuelto, pintarlo, duplicarlo al mes siguiente o eliminarlo.
- Colores de borde y de relleno elegidos por separado, de una paleta de 20 colores saturados y pasteles, para eventos, bloques de Nuevos, notas y personas. Al marcar algo como resuelto se pinta de verde.
- «Nuevos»: siete columnas, de lunes a domingo, con bloques para lugares, clientes y presupuestos que todavía no se dieron de alta. «Crear cliente» abre el alta de cliente con los datos del bloque ya cargados y lo deja vinculado.
- Notas con check de resuelto, multilínea, y calculadora simple.
- Lista diaria del personal, ordenada por legajo, con el puesto o zona, los turnos y las licencias del día, que salen solos, y renglones libres. Desde el menú de cada persona se puede cambiar el horario o cancelar el turno real. El botón «WhatsApp» copia el parte del día con el formato del grupo.
- Impresión de la Agenda en hoja A4 apaisada y vista adaptada al celular.

## [0.36.0] - 2026-11-27

Planilla de asistencia con turnos asignados (P36). Sin migraciones.

### Agregado

- Ficha del empleado, «Descargar detalle»: si el período llega a hoy o a días futuros, la planilla incluye también los turnos asignados que todavía no se trabajaron. Van con «Asignado, sin trabajar», inicio y fin en blanco para completar y las horas previstas entre paréntesis. Al pie, «Horas trabajadas», «Asignadas sin trabajar (previstas)» y «Total estimado del período», para liquidar antes de fin de mes. Terminado el período, la planilla queda como siempre.
- Coordinadores: en la sección de jornadas de la planilla, cada día desde hoy hasta el fin del período sin jornada registrada sale como fila en blanco «Sin registrar», para completar a mano.

## [0.35.0] - 2026-11-27

Supervisado y sin supervisar (P35). Sin migraciones.

### Agregado

- Supervisiones: pestaña nueva «Sin supervisar», entre «Calificaciones» y «Jornadas», con la cantidad de turnos. Lista los turnos que ya empezaron y que ningún coordinador tomó, uno por fila, con fecha, turno, empleados y asistencia. Se filtra por empleado, cliente, sede y fechas; sin fechas muestra los últimos 7 días.

### Cambiado

- Asistencia y Resumen: la supervisión del turno sale de la columna «Estado» y tiene su propia columna, «Supervisión», con píldoras: «Supervisado» en verde, «Sin supervisar» en rojo y «Supervisando» en el color de «En curso». El nombre del coordinador aparece al pasar el mouse. El color de fondo de la fila no cambia.

## [0.34.1] - 2026-11-26

Coordinadores que también son empleados y contador de sin cubrir (P34.4). Sin migraciones.

### Cambiado

- Celular: quien es coordinador entra directo a la vista de coordinador, aunque también sea empleado. Ve todos los turnos en «Hoy» y en «Próximos días»; sus servicios del día siguen arriba en «Hoy» y el resto en Más → «Mis servicios». Antes entraba a la vista de empleado y en «Próximos días» veía solo sus servicios propios.
- Clientes: en la pestaña «Calendario», «N turnos sin cubrir este mes» cuenta y resalta solo los turnos de hoy en adelante. Los de días pasados siguen marcados en la grilla.

## [0.34.0] - 2026-11-26

Calendario en la ficha del cliente (P34). Sin migraciones.

### Agregado

- Clientes: pestaña nueva «Calendario», la primera de la ficha y la que se abre al entrar. Muestra todos los turnos del mes del cliente en todas sus sedes, con la misma hoja que el calendario del empleado: horas, sede, quién va, «Faltan N» si falta gente y «Sin cubrir» con borde punteado rojo. Se filtra por sede y por empleado, muestra hasta cuatro turnos por día con «+N más», cuenta los turnos sin cubrir del mes y se imprime.
- Calendario del cliente: quien administra turnos puede editar las horas en el lugar, arrastrar un turno a otro día y, desde el ⋮, moverlo o cambiarle el horario, asignar o quitar personas, cambiar el color del cliente y (la dirección) eliminarlo. Cuando el turno se mueve, el horario propio de cada persona se corre con él. El «+» de cada día abre «Nuevo turno» con el cliente, la fecha y la sede ya elegidos y vuelve a la ficha.

### Cambiado

- Clientes: «Sedes» pasa a ser la segunda pestaña de la ficha.
- Calendarios: las casillas de hora tienen las esquinas de arriba redondeadas, como el bloque; los nombres van completos (sin abreviar) y centrados, y la sede queda centrada en su fila. Vale para el calendario del empleado, los fijos sin asignar, el cronograma y las impresiones.

## [0.33.1] - 2026-11-26

Turno nuevo desde el calendario de la ficha del empleado (P33). Sin migraciones.

### Agregado

- Calendario del empleado: el «+» de cada día ahora pregunta si se quiere agregar un turno o una observación. «Agregar turno» abre «Nuevo turno» con la fecha del día y el empleado ya elegidos (se pueden sumar otros hasta completar la dotación); al guardar o cancelar vuelve a la ficha, en el mismo mes, con el turno a la vista. Quien no administra turnos sigue viendo el «+» solo para observaciones.

## [0.33.0] - 2026-11-24

Observaciones de la dirección del 24 nov (P32). Migraciones 0089 y 0090.

### Agregado

- Plantillas de tareas: si hay turnos próximos con tareas distintas a las de la plantilla, aparece un aviso con la cantidad y el botón «Actualizar turnos», que los pone al día de una sola vez. Solo toca turnos que todavía no empezaron y saltea los que ya tienen tareas marcadas.
- Celular: «Próximos días» ahora tiene un minicalendario para elegir cualquier día, desde mañana hasta dentro de 60 días, y ver su detalle. Vale para coordinadores y para empleados.
- Empleados (celular): pantalla nueva «Próximos días» en Más, con sus servicios del día elegido.
- Resumen: los avisos «En camino» aparecen en «Requiere atención», en verde si la persona llega a horario (o no indicó minutos) y en amarillo si llega tarde. Se pueden cerrar con la ✕.

### Cambiado

- Plantillas de tareas: el selector «Ámbito» pasa a llamarse «Sede», y la plantilla del cliente se elige como «Todas las sedes (plantilla del cliente)».
- Empleados (celular): en «Hoy», la sección de próximos días muestra solo «Mañana» y un enlace «Ver próximos días».
- Celular: la barra inferior se sigue viendo en «Próximos días», con «Más» resaltado.

### Base de datos (0089, 0090)

- 0089: `count_outdated_template_shifts` y `reload_template_shift_tasks` para actualizar turnos en lote; `get_supervisor_shifts` y `get_my_services` (con `app.my_services_base`) para consultar un día cualquiera hasta 60 días. `v_my_day` y `v_supervisor_upcoming` no cambian de resultado.
- 0090: `attention_dismissals` y `dismiss_attention` admiten la categoría `onTheWay`.

## [0.32.0] - 2026-11-24

Observaciones de la dirección del 23 nov (P31). Migración 0088.

### Agregado

- Calendario del empleado: «Eliminar turno» en el ⋮, en la tarjeta punteada y en Calendario › Día (solo la dirección).
- Calendario del empleado: observaciones por día con «+», color, edición y eliminación; salen en la impresión del mes.
- Turnos finalizados: la dirección y la administración pueden corregir el horario (Desde y Hasta) y las horas se recalculan dentro de esa franja.
- Servicios: al finalizar o pausar un servicio, la dirección puede eliminar sus turnos futuros en el mismo paso (casilla marcada). La administración ve cuántos quedan.
- Servicios: aviso al elegir como fija a una persona que ya es fija de otro servicio que se superpone.
- Calendario del empleado: «Quitar de fijos» en la tarjeta punteada.
- Coordinadores (celular): «Próximos días» en Más, los 7 días siguientes con «Mis sedes» y «Otras sedes».
- Resumen y Asistencia: segunda línea en el estado con «Supervisado», «Supervisando» o «Sin supervisión».
- Mapa: «Ubicación de las HH:MM» cuando la posición del coordinador es anterior a su último registro.
- Tablas: ancho ajustable y orden por clic en todas las tablas de listado (Clientes, Empleados, Supervisiones, Insumos, Avisos, Asistencia y otras).

### Cambiado

- El color de los turnos sale solo del cliente, en la pizarra semanal y en los calendarios. «Cambiar color del cliente» está en el ⋮ con confirmación.
- Insumos: «Valor del stock» (cantidad × precio de costo) y totales «A precio de costo» y «A precio de venta».
- Celular: al fichar, si la ubicación tarda, se intenta con baja precisión a los 8 s; hay «Reintentar» y ayuda según Android o iPhone.

### Corregido

- Las tarjetas punteadas ya no muestran turnos pasados, finalizados ni cubiertos por otra persona.
- La posición del coordinador se actualiza con cada evento de la jornada (inicio, supervisiones, pausas, cierre).

### Base de datos (0088)

- `employee_fixed_gaps` filtra los turnos pasados, finalizados y con la dotación completa.
- `update_shift_time` admite cambiar la franja de un turno finalizado (misma fecha).
- Tabla `employee_calendar_notes` con `save_employee_calendar_note`, `delete_employee_calendar_note` y `list_employee_calendar_notes`.
- Vista `v_supervisor_upcoming`; `v_assignments_board` suma `supervision_state` y `supervisor_name`; `v_supervisor_status` suma `position_at`.
- `p_geo_reason` en fichajes y supervisiones, con los motivos `permission_denied`, `position_unavailable` y `timeout`.

## [0.31.0] - 2026-11-19

Observaciones de la dirección del 18 nov (P30). Migración 0087.

### Agregado

- Tablas: alto acotado con encabezado fijo, ancho de columnas que se arrastra (con teclado también), orden ascendente, descendente y sin orden, y memoria de anchos y orden en el navegador. En el Resumen, «Servicios de hoy» muestra unas 10 filas con desplazamiento propio.
- Volver al lugar donde estaba: el calendario, la ficha del empleado, Clientes y Planificación conservan el mes, la pestaña y los filtros al volver.
- Ficha del empleado: cronograma semanal editable debajo de las estrellas (arrastrar, duplicar, cambiar color, mover a otro día). Es una pizarra del patrón fijo y no modifica los turnos.
- Calendario del empleado: los fijos que no quedaron asignados en el mes aparecen con el motivo y con «Asignar» o «Reemplazar».
- Licencias: al cargarlas se ve qué turnos se liberan, se suspende el aviso de ausencia y se ofrece reemplazo.
- Turnos: con fecha pasada se puede «Registrar como realizado» (cuenta como horas trabajadas). Si ya hay un turno ese día, el aviso muestra cuál es y permite editarlo, crear igual o cancelar.
- Clientes: los grupos por categoría se contraen y despliegan, con «Contraer todo / Desplegar todo».

### Cambiado

- Ficha del empleado: la pestaña «Cronograma» pasa a llamarse «Calendario». La vista mensual es editable (hora de inicio y fin escrita en el lugar, cliente que abre el turno, arrastrar un turno a otro día, turnos sin cubrir del mes, quitar y deshacer) y desaparece «Semana (editar)». Los bloques de cada turno se sombrean con el color del cliente. La hoja impresa no cambia.
- Clientes: el buscador, el estado y la categoría van en la misma línea.
- Servicios: «Vigente hasta» se puede borrar. Al editar un servicio, el último cambio gana sobre los cambios a mano de los turnos, y se avisa cuántos se reemplazan.

### Corregido

- Editar un cliente muestra su categoría (antes quedaba en blanco).
- Un turno pasado que fallaba al guardar ya no deja un duplicado sin aviso.

### Base de datos (0087)

- `save_employee_leave` con vista previa: libera las asignaciones futuras sin fichaje. La carga directa de licencias queda cerrada.
- `employee_fixed_gaps` y `employee_fixed_pattern`: fijos sin asignar con su motivo y patrón semanal.
- Tabla `employee_week_boards` con `get_employee_week_board` y `save_employee_week_board`.
- `register_past_shift`: turno pasado con asistencia «Carga posterior».
- `create_shift` avisa `SHIFT_DATE_TAKEN` con el turno existente; el cambio de servicio informa los campos reemplazados.

## [0.30.0] - 2026-11-16

Observaciones de la dirección del 14 nov (P29). Migración 0086.

### Agregado

- Resumen: los avisos de «Requiere atención» se cierran con la ✕ y quedan en «Ver cerrados», con quién y cuándo, para reabrirlos. El cierre es compartido entre la dirección y la administración.
- Resumen: las demoras avisadas por el empleado aparecen como alerta, con los minutos y el motivo, hasta que ficha el inicio.
- Resumen: el mapa tiene «Hoy / Todos los clientes» para ver todas las sedes activas, y recuerda la elección.
- Resumen: quien también es empleado ve «Mi turno», con acceso directo a fichar, registrar el fin o abrir su servicio.
- Las cuentas que son administración y empleado entran al panel y pasan a su app de empleado con «Ir a mi app de empleado» / «Volver al panel».
- App del empleado y del coordinador: la observación del turno se muestra como «Mensaje de la oficina» en Hoy, el detalle, el resumen y las supervisiones. Si cambia, avisa «Nuevo mensaje de la oficina».
- Configuración → Usuarios: buscador por nombre, DNI, email o legajo, columna de legajo, orden y filtros que se recuerdan al volver de una ficha.

### Cambiado

- Clientes: un CUIT repetido ya no se rechaza. Se avisa qué cliente lo tiene y se puede «Guardar igual».
- Turnos: el campo de observación explica que sirve para mandarles un recado a los asignados.
- Insumos: sin el permiso «Gestionar stock», los botones de ingreso, retiro, control, ajuste y anulación se ven deshabilitados con la explicación, en lugar de fallar.

### Base de datos (0086)

- El «Mensaje de la oficina» sale de las observaciones del turno (la 0085 leía un campo en desuso).

## [0.29.2] - 2026-11-14

Arreglo de «Gestionar stock» y base de las observaciones de la dirección del 14 nov (P29.1). Migración 0085. Las pantallas de P29 salen en 0.30.0.

### Corregido

- Configuración → Usuarios → «Roles y capacidades»: aparece «Gestionar stock», que faltaba desde 0.25.0. Sin esa capacidad, un administrador ve Insumos pero no puede cargar ni ajustar nada.

### Base de datos (0085, sin cambios visibles todavía)

- Se permite cargar dos clientes con el mismo CUIT (sigue el control de 11 dígitos).
- Cierre compartido de los avisos de «Requiere atención», con limpieza diaria de los de más de 30 días.
- La observación del turno queda disponible para la app del empleado y del coordinador.
- Datos para el mapa con todos los clientes activos y para el listado de usuarios (legajo, DNI y email).

## [0.29.1] - 2026-11-13

Ajustes después del pase de P28 (P28.9), con las respuestas de la dirección del 13 nov. Migración 0084.

### Agregado

- Repetir un turno: antes de crear la repetición, avisa las fechas que ya tienen un turno que se superpone en la sede y ofrece «Repetir igual», «Sacar esas fechas» o «Cancelar».
- Cronograma semanal: «Solo a <nombre>» puede crear un turno nuevo para esa persona. La dirección puede deshacerlo. Si el servicio ya tiene un turno ese día, el nuevo queda como turno manual en la misma sede.
- Hojas impresas de asistencia del empleado y resumen de servicios del cliente: los cierres automáticos salen marcados con «*» y una nota al pie.
- Avisos de licencia: cada turno en conflicto muestra el servicio (o «Turno cargado a mano») y el botón «Ver turno».

### Cambiado

- Al editar un servicio cambiando solo la dotación, la vista previa no crea turnos nuevos y solo ajusta los que ya existen.
- Mensaje más claro al asignar una supervisión a alguien de licencia.

### Corregido

- El cartel «Solo a…» ya no se ensancha con la opción larga ni deja el botón fuera de vista.

### Pruebas y automatización

- pgTAP de 0084, permisos por API (`101-p28-9`) y pruebas E2E `p28-9-*` en escritorio y celular.

## [0.29.0] - 2026-11-12

Observaciones de la dirección del 11 nov (P28.1 a P28.8). Migraciones 0082 y 0083.

### Agregado

- Ficha del empleado: vista semanal del cronograma con arrastre para mover o estirar turnos, panel de turnos sin cubrir, quitar del turno, deshacer y manejo con teclado.
- Servicios: al editar uno, se ofrece aplicar los cambios a los turnos desde una fecha, con vista previa; botón «Actualizar turnos desde…».
- Servicios: la lista muestra los fijos, el turno de hoy o el próximo con sus asignados, y «Sin cubrir» o «Faltan N de M».
- Aviso de servicio o turno duplicado en la misma sede.
- Feriados: al cargar uno sobre turnos de servicios que no trabajan feriados, se ofrece eliminarlos.
- Cierre automático: una hora después del fin programado se registra el fin de las asignaciones con inicio y sin fin. Asistencia lo marca y permite filtrarlo.
- Asistencia: «Corregir» y «Registrar» junto a cada hora.
- Mapa del Resumen con las sedes por comenzar, en curso y finalizadas, y pantalla completa.
- Avisos de choque con el turno en conflicto y el enlace «Ver turno».
- Instalación de la app en iPhone.

### Cambiado

- Cancelar un turno libera a los asignados; el empleado lo sigue viendo como cancelado.
- Se permiten varias licencias el mismo día; cronograma, calendario y hoja de licencias las muestran todas y cuentan una vez los días superpuestos.
- Cargar un feriado en una fecha que ya tiene uno lo actualiza en lugar de fallar.
- Insumos: costo y venta arrancan en 0 y dejan de ser obligatorios. Un admin sin «Gestionar stock» ve cómo pedirla.
- Tablas anchas con desplazamiento horizontal y primera columna fija.

### Corregido

- Los avisos con botón responden aunque haya una hoja o un diálogo abierto.
- Al entrar a una pantalla nueva, la página empieza arriba.

### Pruebas y automatización

- pgTAP de 0082 y 0083 (y pruebas viejas ajustadas a las columnas nuevas), permisos por API (`100-p28`) y pruebas E2E `p28-*`.

## [0.28.1] - 2026-11-03

Corrección del calendario impreso. Sin migraciones.

### Corregido

- «Imprimir calendario» salía en blanco si antes se había abierto cualquier informe o cronograma en la misma sesión.

### Pruebas y automatización

- Se sacó el `it.fails` de `delete_user` (defecto DEF-P27-01 resuelto) y se sumó la prueba real de la Edge Function.

## [0.28.0] - 2026-11-03

Observaciones de los dueños de la reunión del 2 nov (P27.1 a P27.10). Migraciones 0078 a 0081.

### Agregado

- Ficha del empleado: pestaña «Cronograma», con el formato en papel de la empresa.
- Calendario: filtros en las vistas de semana y de día, color por estado en la vista de día, licencias con su motivo, «Imprimir calendario» y asignación de empleados desde «Editar turno». Las acciones se ven en las tres vistas.
- Llegada tarde: se marca desde el Resumen y desde Asistencia de hoy.
- Coordinadores: tarjetas con «Ver actividad» y pestaña «Jornadas» en Supervisiones, desde donde la administración puede finalizar una jornada y corregir cualquier momento.
- Servicios: «Aplicar los fijos» a los turnos ya creados, y al crear o reactivar un servicio se ofrece generar los turnos del mes.
- Clientes: categorías (Configuración > Empresa), listado agrupado por categoría, filtros y total de activos.
- Eliminar turno, servicio, turnos sin historia, sede, cliente y empleado, con vista previa de lo que se pierde. Se bloquea si hay historia y se confirma escribiendo el nombre.
- Planilla de carga inicial: columna «Categoría».

### Cambiado

- Informes de asistencia: salen en A4 horizontal, con pie de firma en conformidad y las licencias día por día.
- Celular del coordinador: supervisa cualquier turno del día, puede cerrar la supervisión sin calificar y puede supervisar de nuevo el mismo turno.
- El color de «Finalizado» pasa a un verde más oscuro.
- En los textos, el rol de dueño se nombra en neutro: «la dirección».

### Seguridad

- Eliminar queda reservado a la dirección. Lo controla la base, además de la pantalla.
- El contacto de la sede lo ven solo la dirección y los administradores. El celular del empleado y del coordinador ya no lo muestra.

### Pruebas y automatización

- pgTAP de las migraciones 0078 a 0081, permisos por API (`99-p27`) y pruebas E2E `p27-*`.

## [0.27.0] - 2026-10-28

Administradores y dueños como empleados (P26.7 a P26.9). Migraciones 0076 y 0077.

### Agregado

- Los administradores y dueños que trabajan pasan a ser empleados completos: tienen ficha laboral (legajo, DNI, disponibilidad), figuran en el listado de empleados y se les pueden asignar turnos. En el celular entran a la app del empleado.
- El alta de un administrador pide la ficha laboral completa y lo suma como empleado.
- Usuarios: «Completar ficha laboral», solo para el dueño, para los administradores y dueños que ya existían. Desde ese momento figuran en Empleados.
- Empleados: filtro de rol «Administración».

### Cambiado

- Cuando un administrador mira la ficha de un dueño o de otro administrador, puede editar los datos laborales (disponibilidad, clientes, licencias), pero no darlo de baja, cambiarle los roles ni ver su acceso. El nombre, el teléfono y el email de contacto quedan de solo lectura: solo el dueño los cambia.
- Un dueño o administrador que trabaja un turno avisa demora o ausencia y anota observaciones con las mismas reglas que cualquier empleado. Sobre los turnos de otras personas sigue actuando como administración.

### Seguridad

- Solo el dueño puede dar de baja como empleado a un dueño o a un administrador. Lo controla la base, además de la pantalla.

### Pruebas y automatización

- pgTAP de las migraciones 0076 y 0077 y permisos por API de la ficha laboral, el alta y la baja del personal administrativo.

## [0.26.0] - 2026-10-28

Credenciales visibles para la administración (P26.1 a P26.4), pedido urgente de la reunión con los dueños del 27 oct. Migración 0075.

### Agregado

- Ficha del empleado: en el bloque principal, visible desde todas las pestañas, aparecen el **usuario** (el email de ingreso, con «Copiar» y «Cambiar») y la **contraseña**. La contraseña está tapada: «Mostrar» la deja visible 30 segundos y «Copiar» la copia sin mostrarla. Debajo se ve de dónde salió y cuándo: «Alta», «Puesta por la administración», «Cambiada por la persona» o «Recuperada por email».
- Usuarios: el menú «…» suma «Ver acceso», con los mismos datos en un panel lateral.
- Quién ve qué: el dueño ve el acceso de todas las personas. Un administrador con el permiso «Gestionar usuarios» ve el de empleados y supervisores, pero no el de dueños ni el de otros administradores.
- Las contraseñas de las cuentas creadas antes de esta versión no se pueden recuperar: la ficha muestra «No disponible» hasta que alguien ponga una nueva con «Cambiar contraseña».
- Eventos de seguridad: «Contraseña consultada por administración», cada vez que alguien la muestra o la copia, y «Contraseña cambiada por la propia persona».

### Cambiado

- «Resetear contraseña» en la ficha del empleado pasa a llamarse «Cambiar contraseña».
- Mi perfil y «Olvidé mi contraseña» cambian la contraseña a través del servidor, para que la copia que ve la administración quede siempre al día. Las dos pantallas avisan que la administración puede ver la contraseña.

### Seguridad

- La copia de la contraseña se guarda cifrada (AES-256-GCM) con una clave que solo tiene la función `admin-users`, distinta en desarrollo y en producción. La base, los respaldos y el panel de Supabase guardan solo texto cifrado, y ningún usuario de la app puede leer la tabla directamente.
- Mostrar el usuario y el estado de la copia no descifra la contraseña ni deja un evento: el evento queda solo cuando alguien pide la contraseña.

### Pruebas y automatización

- Pruebas de la función para cada regla de quién ve a quién, cifrado de ida y vuelta, pgTAP de la migración 0075 y matriz de permisos por API de las acciones nuevas.

## [0.25.0] - 2026-10-28

Módulo E: inventario y control de stock de insumos (P25.1 a P25.8). Migraciones 0069 a 0074.

### Agregado

- Sección «Insumos» en administración, con las pestañas Stock, Movimientos, Faltantes, Consumo por cliente, Controles y Categorías. El número junto a «Insumos» en el menú cuenta los avisos de faltante abiertos.
- Catálogo de artículos: cada presentación es un artículo, con código interno, categoría, imagen, stock mínimo, precio de costo y precio de venta. Los precios guardan historial. En la lista de Stock, una fila amarilla marca «Bajo mínimo» y una roja, «Sin stock».
- Ingresos y devoluciones. Si el costo del ingreso es distinto del vigente, la app pregunta si se actualiza el precio de costo.
- Ajustes con motivo. Los movimientos no se borran ni se editan: un ingreso, una devolución o un retiro cargados por error se corrigen con «Anular», que pide un motivo.
- Movimientos con filtros y «Exportar a Excel».
- Consumo por cliente y por sede, a costo y a venta, con detalle por artículo y Excel.
- Planilla imprimible para contar el depósito. «Cargar control» compara lo contado contra el stock que el sistema tenía a la hora del control y registra las diferencias. La pestaña Controles guarda el historial.
- «Retiro en nombre de»: la oficina registra un retiro a nombre de un empleado o de un coordinador. Puede elegir turnos de 30 días atrás a 7 días adelante, de todos los clientes, y los turnos de la persona elegida salen primero.
- Celular del empleado y del coordinador: pestaña «Insumos» con el catálogo, sin cantidades ni precios. Desde ahí se retira para un turno o para una sede, se avisa un faltante y se ven las respuestas en «Mis avisos».
- Faltantes avisados: el dueño o cualquier administrador los resuelve con una nota.
- Resumen: tarjetas «Faltantes avisados» y «Stock bajo».
- Ficha del empleado y del coordinador: pestaña «Retiros», con el total a venta del período.
- Permiso nuevo «Gestionar stock», para mover stock y cambiar el catálogo. Un administrador sin este permiso puede mirar la sección y resolver faltantes.
- Catálogo inicial, a pedido de los dueños: 4 categorías y 16 artículos precargados, con el stock y los precios en cero y sin mínimo. Hay que completar los precios, los mínimos y los códigos reales de la empresa.
- Guía de Insumos, secciones nuevas en las guías del empleado y del coordinador, bloque G del guion de UAT y capturas.

### Corregido

- Fotos y videos: el visor ya no se vuelve a abrir solo después de «Dejar de conservar» con el filtro «Conservadas».

### Seguridad

- Las funciones de Insumos validan en el servidor el largo de los textos, los rangos de cantidades y precios y la fecha del control, que va desde 30 días atrás hasta ahora.

### Pruebas y automatización

- Pruebas e2e de Insumos por rol, matriz de permisos de las tablas y funciones nuevas, y pruebas pgTAP de las migraciones 0069 a 0074.

## [0.24.0] - 2026-10-26

Ajustes posteriores a P24 que decidió Mike el 26 oct 2026 (P24.8). Migraciones 0065 a 0068.

### Agregado

- Calendario: conmutador «Colorear por: Estado | Cliente» en Mes, Semana y Día. En «Cliente» cada turno toma el color de su cliente y el estado queda en un puntito. La leyenda «Clientes del mes» (o «de la semana») filtra con un clic. Cada persona encuentra el conmutador como lo dejó.
- Cada cliente tiene un color de una paleta de 12. Al crear uno se asigna solo el menos usado; se cambia en «Color en el calendario», en el formulario del cliente, y se ve en su ficha.
- Celular del coordinador: el detalle del turno muestra el contacto de la sede (con el teléfono para llamar), las indicaciones de acceso, el horario del edificio y las restricciones, igual que la pantalla de la supervisión.

### Cambiado

- Detalle del turno (administración): «Quitar supervisión» pasa a «Cancelar supervisión», como en el resto de la app.

## [0.23.0] - 2026-10-26

Módulo P24: coordinación libre y jornada del coordinador, según la reunión del 23 oct 2026 con los dueños (P24.1 a P24.7a). Migraciones 0062 a 0064.

### Agregado

- Jornada del coordinador: «Iniciar jornada», «Pausar» (con motivo opcional), «Reanudar» y «Finalizar jornada». El contador corre segundo a segundo y descuenta las pausas. Las horas del coordinador salen de sus jornadas.
- Cierre automático a las 23:55 (hora de Argentina): las jornadas abiertas se cierran solas con la marca «Cerrada automáticamente». Una supervisión que quede abierta registra su fin y queda «Sin cerrar», con aviso a la administración.
- Celular del coordinador: en Hoy, los turnos del día se dividen en «Mis sedes» y «Otras sedes», con buscador. Cada turno muestra quién lo está supervisando o quién ya lo supervisó.
- Clientes y sedes preferenciales de cada coordinador: se cargan desde la ficha del coordinador o desde la del cliente o la sede. También se cargan desde la planilla de carga inicial, en una columna nueva de la hoja «Supervisores».
- Posición en cada evento de la jornada y de la supervisión. En el mapa del Resumen, el interruptor «Coordinadores» los muestra con su estado. Debajo va la lista «Coordinadores sin ubicación».
- Ficha del coordinador: pestaña «Jornadas», con «Corregir hora», «Agregar pausa», «Quitar pausa» y «Registrar jornada», todo con motivo y traza.
- Asistencia del coordinador: «Descargar detalle» genera el imprimible A4 con las jornadas, las pausas y las supervisiones del período.

### Cambiado

- Se quita la asignación manual de supervisiones: el coordinador elige el turno y toca «Supervisar». Varios coordinadores pueden supervisar el mismo turno y calificar a los mismos empleados. La supervisión es informativa: no suma horas aparte de la jornada.
- Supervisiones (administración): marca «Sin cerrar» y «Cancelar supervisión» con motivo. Ya no hay filtro por estado.
- La capacidad «Asignar supervisiones» pasa a llamarse «Gestionar supervisiones»: habilita las preferencias y cancelar supervisiones.
- Las calificaciones se pueden editar hasta el fin del turno o el fin de la supervisión, lo que ocurra último.
- Guías de uso, problemas frecuentes, guion de UAT y capturas actualizados para la coordinación libre.

### Corregido

- Corregir la hora de fin de una jornada cerrada sola también mueve el fin automático de su supervisión. Cancelar o descartar una supervisión da de baja sus eventos de la jornada.
- La validación de la posición del coordinador al supervisar usa el radio de la sede y la precisión máxima de la empresa.
- Celular: en pantallas más anchas, el cartel «Pausar la jornada» dejaba el botón Pausar fuera de la vista. «¿Descartar la supervisión?» tenía el mismo problema. Ahora los botones van apilados.

### Pruebas y automatización

- Pruebas e2e nuevas del coordinador (jornada, pausas, dos coordinadores en un turno) y de administración, y matriz de permisos de las tablas y RPC nuevas. Se reescribieron las pruebas que asumían la asignación manual.

## [0.22.1] - 2026-10-21

Ajustes de los imprimibles, de las licencias en asistencia y del celular, y cambios en las pruebas automáticas (P19.12 y P19.13). Sin migraciones: son solo cambios de la aplicación y de la automatización.

### Cambiado

- Todos los imprimibles salen siempre en A4: hojas de 210 mm de ancho y páginas completas de 297 mm. El texto de conformidad y las firmas van en la última página y el sobrante queda en blanco.
- En el celular, la vista previa del imprimible se achica para entrar en la pantalla sin desplazamiento horizontal.
- Las columnas cortas, como las horas y las fechas, ya no se parten en dos renglones.
- «Licencias y ausencias» ahora lleva membrete, datos personales, conformidad de ambas partes y firmas, igual que el imprimible de asistencia.
- El detalle de asistencia intercala por fecha las licencias y las inasistencias. Las licencias no suman horas.
- Celular: los objetivos táctiles miden 44 px en el selector de capa del mapa, en la opción «Se repite» y en el enlace al cliente.

### Corregido

- Celular: en Asistencia se perdía el toque en «Registrar en nombre». Al sacar el foco del buscador reaparecía la barra inferior, empujaba el contenido y el toque caía en otro botón. Ahora la barra espera a que termine el gesto.

### Pruebas y automatización

- La corrida nocturna de pruebas e2e quedó estabilizada: se corrigieron pruebas desactualizadas o frágiles y la matriz de permisos pide un token nuevo cuando el anterior está por vencer.
- La corrida nocturna ahora se ejecuta lunes, miércoles y viernes, y la matriz de permisos solo los lunes, para no pasar el límite de ingesta de logs del plan gratis de Supabase. Las corridas a mano pueden elegir si incluyen la matriz de permisos. Este cambio rige desde este pase a producción.

## [0.22.0] - 2026-10-20

Observaciones de la reunión del 19 oct 2026 con los dueños (P19.11). Migraciones 0059 a 0061.

### Agregado

- Detalle del turno: botón «Ausente» en cada empleado asignado. Pide «Con certificado» o «Sin certificado» (obligatorio) y un motivo opcional. En una ausencia ya avisada, también la que avisó el empleado desde el celular, administración puede «Marcar certificado» o «Cambiar» en cualquier momento.
- La ausencia con su certificado se ve en la ficha del empleado (Asistencia), en la línea de tiempo del turno y en Asistencia de hoy.
- Ficha del empleado: imprimible «Licencias y ausencias», con período elegible.
- Editar turno: se puede cambiar la fecha mientras nadie haya fichado; no se ofrecen fechas pasadas. Antes de confirmar avisa si es feriado o si alguien queda fuera de su disponibilidad. Al mover de día se limpian los avisos de demora y de ausencia, que quedan en el historial.
- Al guardar una licencia, si la persona ya tenía turnos asignados en esas fechas, se listan con «Abrir turno» para reasignarlos. No se desasigna nada.

### Cambiado

- «Planificación» pasa a llamarse «Calendario», y «Supervisor» pasa a «Coordinador» en toda la aplicación, incluidos los mensajes de error y la entrega de credenciales. «Supervisión» y «supervisiones» no cambian.
- Las licencias bloquean: un empleado de licencia no se puede asignar a turnos de esas fechas (alta de turno, «Asignar empleado», repeticiones y generación), ni un coordinador de licencia a supervisiones. Tampoco se puede mover un turno a un día de licencia de quien está asignado.
- «Registrar en nombre → Ausencia» también pide el certificado.
- Calendario · semana: se ajusta al ancho de la pantalla, con desplazamiento horizontal de respaldo y la columna de empleados y el encabezado fijos. El horario del turno ya no se corta.
- Calendario · día: entra sin desplazamiento horizontal desde 1024 px; las acciones pasan a ser íconos.

### Corregido

- Los clientes y sedes inactivos ya no aparecen al crear turnos ni servicios.

## [0.21.1] - 2026-10-19

Observaciones de uso posteriores al módulo B1 (P19.9, P19.9b y P19.10). Sin migraciones: son solo cambios de la aplicación.

### Agregado

- Planificación: en la lista de personas para asignar, quien no tiene el rol de empleado aparece con el aviso «Sin rol de empleado».
- Detalle del turno: botón «Quitar» supervisión, con motivo obligatorio.
- Celular: quien es supervisor y también empleado ve «Tus servicios de hoy» en su pantalla Hoy.

### Cambiado

- Resumen: el mapa «Dónde está el equipo» marca las sedes que tienen un turno en la franja de la hora actual, aunque todavía nadie haya fichado.
- Asistencia de hoy y Resumen: las filas «Presente» y «Finalizado» con el fichaje validado van en verde pastel; un fichaje «Sin validar» que nadie corrigió pinta la fila en amarillo.
- Después de guardar un formulario, la flecha «atrás» lleva al nivel superior en lugar de volver al formulario ya guardado.

## [0.21.0] - 2026-10-15

Módulo B1: geolocalización y corrección de fichajes (P22.1 a P22.6b). Incluye además eliminar evidencia del módulo H (P21.8). Migraciones 0052 a 0058.

### Agregado

- Celular · fichaje con ubicación: al registrar el inicio y el fin, el empleado y el supervisor ven un mini mapa con la sede y su círculo (verde dentro, rojo fuera, en vivo), su punto con el círculo de precisión y «Precisión: N m». Con señal imprecisa pueden «Esperar mejor señal» (hasta 30 s) o «Fichar igual» / «Finalizar igual»; nunca se bloquea. Fuera de la zona, un campo opcional pregunta por qué.
- Regla de validación: el fichaje es válido si el círculo de precisión toca el de la sede y la precisión es de 150 m o menos. El resultado («Validado», «Fuera de zona» o «Sin validar») se calcula en la base y queda congelado, aunque después cambie la sede o su radio.
- Celular: pantalla de resultado después de cada fichaje, con la hora y la validación guardada.
- Celular: el historial, el resumen del turno y el detalle de la supervisión muestran la validación de cada fichaje («Fuera de zona (N m)» con la distancia) y «Corregido» si la administración cambió la hora, sin el motivo ni coordenadas.
- Consentimiento de ubicación: se acepta o se retira desde el celular; quien no lo da ficha igual, «Sin validar». Si la empresa cambia el texto, se vuelve a mostrar.
- Resumen: mapa «Dónde está el equipo» con quienes están trabajando, su estado y la sede (solo las sedes con alguien trabajando), refresco cada 45 s, «Mostrar finalizados de hoy», «Trabajando sin ubicación» y «Fuera de zona» en «Requiere atención».
- Clientes y sedes: «Mostrar radios» y «Radio general» (150 m por omisión) en el mapa; «Radio de validación propio» en la sede.
- Asistencia: columna «Validación» y filtro «Solo fuera de zona». En el detalle del turno y de la supervisión: distancia, precisión, motivo, mini mapa e historial de correcciones, con «Corregir hora» y «Marcar como válido» (motivo obligatorio).
- Imprimibles de asistencia y resumen por cliente: la validación de cada inicio y fin, en texto y sin coordenadas.
- Fotos y videos (módulo H): «Eliminar» y «Conservar» / «Quitar Conservar» de a varias en la galería, con confirmación. Lo eliminado deja la constancia «Eliminada por X el día Y» en la galería, el detalle del turno, la supervisión y el celular del empleado. Migración 0058.

### Cambiado

- Mapas: las sedes se marcan con un pin con el isotipo de la empresa, para distinguirlas de las personas.

### Seguridad

- Las coordenadas de los fichajes no se leen desde las tablas: la administración las ve solo por las vistas y funciones de B1, y el celular nunca lee coordenadas guardadas.

## [0.20.0] - 2026-10-14

Ajustes de uso del 14 de octubre (P19.8).

### Agregado

- «Mis servicios anteriores» en el celular del empleado (Más): todos sus turnos de días pasados, de a 20, con el estado, el inicio y el fin reales y las fotos subidas. Cada uno abre su comprobante con las tareas y las fotos. Un día pasado sin registro figura «Sin registro». Migración 0051.
- Detalle del turno en administración: la casilla «Pide fotos» se tilda o destilda ahí mismo, sin entrar a editar.

### Cambiado

- Celular: «Finalizar servicio» y «Cerrar supervisión» son botones grandes, con el mismo peso que «Sacar foto» y «Registrar fin».
- Celular: con el plazo para subir fotos vencido, el bloque «Fotos y videos» muestra el aviso y lo subido, sin los botones apagados.

### Corregido

- Al volver a un turno ya cerrado desde Hoy, el empleado no veía las fotos que había subido. El detalle del servicio ahora muestra «Fotos y videos» y el acceso «Ver resumen».
- Planificación · Día: las columnas no quedaban alineadas entre una franja horaria y otra en escritorio.

## [0.19.0] - 2026-10-13

Módulo H: evidencia fotográfica (fotos y videos de los turnos), acordado con los clientes el 13 de octubre.

### Agregado

- Fotos y videos del turno: el empleado asignado y el supervisor los suben desde el celular, con la cámara o desde la galería. Las fotos se achican a 1280 px (unos 150 KB) y se les quitan los datos ocultos, la ubicación incluida. Los videos son para casos excepcionales: 480p, hasta 30 segundos y 20 MB. Tope de 10 fotos y 2 videos por persona y turno; se puede subir desde el inicio del turno hasta 2 horas después del fin. En las sedes que no permiten fotos no aparecen los botones. Migración 0047.
- «Pide fotos» en el servicio, heredado por sus turnos y editable en cada turno. Al finalizar sin fotos propias, la app advierte y deja seguir; administración ve la marca «Sin fotos» y la cámara de «Pide fotos» en la lista de turnos. Migraciones 0047 y 0048.
- Sección «Fotos y videos» en administración (dueños y administradores): filtros por fechas, cliente, sede, persona y tipo, visor con los datos del turno, «Conservar», descarga de a una o varias juntas en un ZIP, y medidor del espacio usado sobre 1 GB (aviso en el Resumen desde el 70 %). También en el detalle del turno y de la supervisión.
- Borrado automático cada noche: fotos a los 60 días y videos a los 30, plazos que cambia un administrador en «Configuración» → «Empresa». Lo marcado «Conservar» no vence. Del turno queda la constancia.

### Corregido

- «Actualizado hace …» mostraba un número enorme de segundos mientras se recargaban algunas pantallas de administración.
- Una persona desactivada con la sesión todavía abierta podía cambiar su preferencia de alto contraste. Migración 0050.
- Permisos internos de la base revisados y documentados. Migraciones 0049 y 0050.

## [0.18.0] - 2026-10-12

Alto contraste (último punto de la reunión del 9 de octubre) y observaciones de uso de los dueños del 12 de octubre (P19.7).

### Agregado

- Tema de alto contraste: cada persona lo activa en «Mi perfil» → «Accesibilidad» y vale en administración y en el celular. El tema normal no cambia. Migración 0043.
- Servicios: «Se repite» con «Todas las semanas» o «Solo algunas semanas del mes» (1.ª, 2.ª, 3.ª, 4.ª y última), por ejemplo los dos primeros lunes de cada mes. La generación del mes lo respeta. Migración 0044.
- Servicios: «Eliminar» en el menú de cada servicio, para los cargados por duplicado. Borra el servicio y sus turnos después de avisar cuántos; si algún turno tiene fichajes, avisos de asistencia o supervisiones, no deja y sugiere «Dar de baja». Queda registrado en los eventos de seguridad. Migraciones 0044 y 0045.
- Nuevo turno: «Repetir este turno» con la misma regla que los servicios, hasta una fecha de como máximo 3 meses, con aviso previo de cuántos turnos se crean y de los feriados que se saltean. Cada turno queda independiente. Migración 0046.
- Ficha del empleado: la pestaña «Próximos turnos» muestra sus turnos asignados de los próximos 30 días.
- Imprimibles: «Editar texto» en la vista previa para corregir la hoja antes de imprimir (los cambios no se guardan en la app).
- Menú lateral: botón para contraerlo o expandirlo, que se recuerda por persona en cada navegador.

### Cambiado

- El menú lateral se ve completo desde 1024 px de ancho (antes, desde 1280 px; en pantallas con escala de Windows quedaba siempre en íconos).
- Detalle del turno: la observación está siempre a la vista, arriba, con «Guardar» ahí mismo. El botón «Editar dotación y notas» pasa a «Editar dotación».

### Corregido

- Planificación semanal: ya no muestra a las personas quitadas de un turno.
- Calendario: los botones de mes anterior y siguiente se anunciaban en inglés a los lectores de pantalla.

## [0.17.0] - 2026-10-10

Ajustes de la reunión del 9 de octubre (P19.6).

### Agregado

- Avisos y anuncios: sección nueva en administración para publicar anuncios a empleados, supervisores, todos o personas elegidas, con fecha «hasta» opcional. En el celular aparecen arriba de la portada y cada persona los cierra con «Entendido»; administración ve quién lo leyó y cuándo. Migración 0042.
- Turnos «A terminar» (sin hora de fin), en el servicio o turno por turno: las horas van desde el inicio hasta el fichaje de salida; si a las 23:59 nadie fichó la salida, queda «Sin salida» hasta que administración cargue la hora. Migración 0037.
- Nuevo turno: se eligen los empleados al crearlo y quedan asignados; si a alguno no se lo puede asignar, el turno se crea igual y se avisa por qué.
- Servicios: «Empleados fijos», que la generación del mes asigna solos en cada turno nuevo; el resultado informa los que no se pudieron asignar (licencia, disponibilidad, superposición). Migración 0041.
- Foto de clientes, y foto al dar de alta un cliente o un empleado. Migración 0039.
- Datos bancarios (banco, CBU y alias) de clientes y empleados, visibles solo para dueños y administradores; cada empleado ve los suyos en «Más». Migración 0040.
- Observación del turno con la casilla «Mostrar en la impresión» y columna en el imprimible. La ve solo administración. Las notas de turnos existentes pasan a esta observación con la casilla destildada.
- Imprimibles: inasistencias en la planilla, «Nombre y Apellido» y DNI.
- Planificación por día con los nombres de los asignados y del supervisor.
- Licencias: se pueden editar.

### Cambiado

- Tope de horas: cuenta solo lo fichado dentro de la franja del empleado (ni antes del inicio ni después del fin). Recalcula también los meses anteriores. El supervisor no lleva tope. Migraciones 0037 y 0038.
- Empleados ordenados por legajo en todas las listas.
- CUIL y CUIT se escriben sin guiones y se muestran `XX-XXXXXXXX-X` en todos lados.
- Usuarios y roles: muestra las fotos y un clic en la persona abre su ficha.

### Corregido

- Después de publicar una versión nueva, una pantalla que no cargaba mostraba un error en inglés: ahora la app se recarga sola o muestra «Hay una versión nueva de la app» con el botón «Recargar».

## [0.16.4] - 2026-10-09

### Corregido

- Alta de empleados: la ficha se crea directamente con el legajo pedido. Antes nacía con un legajo provisorio que podía coincidir con uno cargado a mano; el alta fallaba diciendo «Ese DNI ya está registrado» y el reintento, «Ese email ya está en uso».
- Alta de personas: ficha, roles y capacidades se guardan juntos (migración 0035). Si algo falla no queda nada a medias, y si un intento anterior dejó la cuenta del mismo email sin ficha ni roles, el alta la retoma con la contraseña y el nombre nuevos en vez de rechazarla.
- Avisos de dato repetido: el DNI repetido dice de quién es («es de Nombre Apellido (legajo N)»), el legajo repetido tiene su propio aviso y el campo correspondiente queda marcado.
- Alta de empleados: el botón «Crear» se deshabilita desde el primer clic, así un doble clic no manda dos altas.
- Alta de empleados: el teléfono cargado en el alta ahora se guarda (antes solo quedaba si después se editaba la ficha). Migración 0036.

## [0.16.3] - 2026-10-08

### Agregado

- Mapas: botón «Mapa / Satélite» arriba a la derecha en el selector de ubicación y en los mapas de clientes y sedes. El satelital usa imágenes de Esri (ArcGIS Location Platform, plan gratuito) con los nombres de calles encima; la clave pública `VITE_ARCGIS_API_KEY` está restringida a los dominios de la app y, si falta, el botón no aparece.

### Cambiado

- Mapas: la rueda del mouse sobre el mapa acerca y aleja también en el alta y edición de sedes y en la ficha de la sede; fuera del mapa sigue desplazando la página.

## [0.16.2] - 2026-10-08

### Corregido

- Usuarios y roles: el menú «Acciones» de cada persona (y el diálogo que abre, como «Editar nombre») ya no se cierra solo cuando termina de cargar «Último ingreso» o cuando la lista se actualiza.

## [0.16.1] - 2026-10-08

### Cambiado

- Asignar empleado: al elegir un empleado, el botón «Asignar» aparece en su misma tarjeta, con el horario que va a cubrir (por defecto, el turno completo). La franja propia queda detrás de «Cambiar horario» y se abre sola si el empleado se superpone con otro turno.

### Agregado

- Planificación · Semana: el nombre de cada empleado lleva a su ficha; en celular, «Ver ficha de …» debajo del selector.

## [0.16.0] - 2026-10-08

### Agregado

- Ajustes pedidos por los dueños en la reunión del 6 de octubre (P19.5):
  - Editar nombre y apellido: el dueño, desde Configuración → Usuarios, para cualquier persona; cada persona, el suyo desde Mi perfil. Queda en Eventos de seguridad.
  - «Estoy en camino» desde el celular, con hora estimada de llegada opcional. En la planilla, fila celeste con «llega ~HH:MM». El aviso vence a la hora estimada + 15 min (sin estimación, al inicio + 15 min) y el celular ofrece «Avisar de nuevo».
  - «Llegada tarde»: fila amarilla durante los primeros 15 minutos sin fichaje; después, «Sin registro».
  - Horas trabajadas en «Servicios de hoy» y en Asistencia de hoy, con tilde verde si alcanzan las previstas o advertencia con el motivo.
  - Calificación promedio en el listado de Empleados y en la ficha.
  - Asistencia de la ficha: horas por turno (también supervisiones), total del período y «Descargar detalle», una hoja membretada A4 con dos firmas para el legajo.
  - Clientes: pestaña «Resumen de servicios» con período, turnos realizados, empleados y horas, imprimible; columna «Horas (mes)» en el listado.
- Migraciones 0032 a 0034: aviso `on_the_way`, `update_person_name`, `notify_on_the_way`, `client_service_summary`, `clients_worked_minutes`, `v_employee_ratings` y columnas de horas en las vistas de asistencia y supervisiones.
- Carga inicial (F19): importador `scripts/import-initial.ts` con validación, simulación y reintento, plantilla versión 2 y `pnpm credenciales:inicial`; guion de UAT, guías por rol y problemas frecuentes.
- Pruebas: suite e2e `tests/e2e-ajustes-reunion/` (escritorio y celular) en el nocturno y matriz de permisos ampliada.

### Cambiado

- «Finalizado» (turno y asignación) pasa a verde; «En curso» del turno, a azul.
- Un turno cancelado se ve «Cancelado» tachado en la planilla y no genera alertas.

### Corregido

- El enlace de «Supervisiones de hoy» en el tablero mide 44 px de alto en el celular.

## [0.15.1] - 2026-10-05

### Cambiado

- Nocturno de e2e (TEST-021): las suites corren en tres tandas en lugar de siete jobs a la vez, con la hora de Argentina fijada; estimado de 35 a 40 minutos. Lo pidió la primera corrida en GitHub, donde App_dev se volvía lenta con siete suites juntas.

### Corregido

- Prueba `planificacion.admin.ts`: «Programado» solo se afirma si faltan más de 2 horas para la franja (antes la app ya muestra «Próximo»).
- Prueba de restauración (TEST-024): esperaba la política `avatars_select_public`, que la migración 0030 reemplazó por `avatars_select_own_or_admin` (SEG-01), y abortaba sin tocar nada.

## [0.15.0] - 2026-10-05

F18: testing integral. Informe completo en `docs/test-report-f18.md`.

### Agregado

- Suites e2e por rol con cuentas fijas (TEST-015 a TEST-018): administración en Chromium, celular y Edge; empleado y supervisor en celular y WebKit; configuración del dueño; autenticación. Conjuntos de cuentas disjuntos por suite (`E2E_CONJUNTO`) y barrido único para correrlas en paralelo.
- Matriz de permisos por API directa (TEST-019): 1.619 casos, cada perfil contra cada tabla, vista, RPC, bucket y acción de `admin-users`.
- Casos borde CB-01 a CB-25 cubiertos (TEST-020), accesibilidad con axe-core en 44 pantallas (TEST-023) y prueba de carga ligera `pnpm test:load` (TEST-022).
- Revisión de seguridad `docs/security-review.md` (TEST-025).
- Nocturno de e2e con jobs paralelos contra `App_dev` (TEST-021), además del disparo manual.
- Vistas recortadas `v_shift_peers` y `v_clients_basic` (migración 0030).
- Detalle del turno (ADM-06): acción «Cancelar turno».
- Workflow `e2e-app-dev.yml` (TEST-021, F18): corre las suites e2e reales contra `App_dev` cada noche (04:30 de Argentina) y a mano, sobre `develop` o la rama elegida, de a una corrida por vez, con guarda contra producción, resumen en Summary y reporte con trazas ante fallas. Usa cuatro secretos `E2E_*`; guía en `docs/deployment.md` sección 14.
- Prueba de restauración de respaldos revisada contra el estado actual y ensayada en Docker (TEST-024): el volcado se inspecciona antes de tocar nada, se comparan las filas de cada tabla, las claves foráneas y los permisos (sin el `GRANT ALL` por defecto de Supabase), se simula una sesión de dueño con el hook de Auth y la RLS, y el resultado queda resumido con tiempos en la pestaña Summary de la corrida.
- `pnpm db:recuperar-dev` (`scripts/recuperar-app-dev.ts`): deja a `App_dev` utilizable después de la prueba de restauración, validando cada paso.
- `scripts/ensayo-restauracion-local.sh`: ensayo completo de respaldo, restauración y recuperación en Docker, sin credenciales.
- Guía `docs/restore-test.md`: clic por clic, qué ver en cada paso, recuperación de `App_dev` y plantilla de acta.

### Corregido

- El empleado ve en Hoy los turnos cancelados, marcados «Cancelado», con sus acciones apagadas (DEF-01).
- «Cerrar sesión» cierra solo el dispositivo actual (DEF-04).
- El mensaje de turno superpuesto nombra al empleado (DEF-03).
- Etiqueta accesible en el botón de la foto de perfil (DEF-A01).
- Permisos (DEF-P01 a DEF-P13): un administrador sin capacidad ya no desactiva a nadie ni actúa sobre otros administradores o dueños; solo el dueño cambia la configuración de la empresa; el supervisor ya no lee datos personales de los empleados; el empleado ya no lee contactos ni notas de compañeros ni datos fiscales del cliente; un usuario desactivado con token vigente ya no lee ni escribe.
- Rendimiento de la RLS: `shift_tasks` de 6,6 s a 86 ms y `v_my_day` de 340 a 13 ms (DEF-P02).

### Seguridad

- Las fotos de perfil ya no se pueden listar sin sesión (SEG-01).
- El logo ya no acepta SVG (SEG-02).
- El límite de `admin-users` cuenta también los intentos rechazados (SEG-03).
- `localhost` sale de los orígenes permitidos de `admin-users` en producción (SEG-07).
- `rls_auto_enable()` sin permiso de ejecución para `anon` y `authenticated` (SEG-08).

## [0.14.0] - 2026-10-02

Responsive y PWA (F17). Toda la administración se usa desde un celular de 390 px sin scroll horizontal, los controles tienen 44 px para tocarlos con el dedo, la app respeta la muesca y la barra de inicio de los teléfonos, y cada pantalla se descarga recién cuando se abre. Sin migraciones.

### Agregado

- Navegadores soportados (P17.1, RESP-002): Chrome 111 o superior (Android 8 o superior) y Safari 16.4 o superior (iPhone), en `browserslist` y en `build.target`. P-090 ratificado; el piso de iPhone pasa de iOS 15 a 16.4 porque Tailwind 4 lo exige.
- Tabbar de administración con "Más" marcado cuando la pantalla es una de sus secciones (P17.1, RESP-004).
- Área segura y teclado virtual (P17.1, RESP-008): `viewport-fit=cover`, cabeceras, tabbar y `ActionBar` crecen con la muesca y la barra de inicio; la tabbar se oculta mientras se escribe en un celular.
- Banner "Instalá la aplicación" también para dueño y administradores en el inicio, en celular (P17.1, COM-06).
- Suite `tests/e2e-responsive/` (P17.2, RESP-003, RESP-005 a RESP-007): pantallas de administración a 390, 768, 1024, 1366 y 1440 px, estructura móvil, objetivos táctiles y pasada por empleado y supervisor con área segura.
- Pestañas que no entran a lo ancho: degradé del lado con contenido oculto y la pestaña elegida centrada (P17.3).
- `pnpm test:lighthouse` sobre staging con comprobación de instalabilidad, y la planilla de prueba en teléfonos `docs/matriz-dispositivos.md` (P17.4, RESP-010, RESP-011, TEST-014).
- Número de versión visible al pie de "Más" y de la barra lateral (ADR-020, P17.6).
- Documentación: `docs/pwa.md` y `docs/features/responsive.md` (P17.6, RESP-012, DOC-017).
- Prueba en tres teléfonos reales (P17.5, RESP-011): Xiaomi con Android 14, Motorola con Android 10 e iPhone 16 Pro Max con iOS 26, resultados en `docs/matriz-dispositivos.md`.
- Flecha atrás en las cabeceras de administración (celular, tablet y compu) en toda pantalla que no sea Hoy, Planificar, Asistencia o Supervisiones (P17.8).
- Barra de marca con el logo y el nombre arriba de la cabecera, en celular y tablet (P17.8).
- "Cerrar sesión" en el "Más" de administración en celular (P17.8).

### Cambiado

- Todos los controles miden 44 px de área de toque por debajo de 768 px: botones, campos, selectores, casillas, interruptores, `SegmentedControl`, enlaces chicos y el zoom del mapa (P17.3). `IconButtonGroup` separa los `IconButton` vecinos.
- Carga diferida por pantalla y librerías separadas (P17.4.1): la descarga inicial pasa de 1.105 kB a 237 kB. Si alguien navega con la app abierta durante un despliegue, se recarga sola una vez.
- Los paneles que abre una acción ocupan toda la pantalla en el celular y quedan como panel lateral en tablet.
- La cabecera de administración en celular y tablet es turquesa, como la de empleado y supervisor (P17.8).
- Los mapas abren centrados en Pergamino y la búsqueda de direcciones prioriza esa zona (P17.8).

### Corregido

- En el login, la frase de soporte y el número de teléfono quedaban en columnas separadas en el celular.
- La lista "Servicios de hoy" del tablero ya no salta al llegar los datos (CLS de 0,31 a 0,01).
- El avatar de empleado y supervisor se anuncia como "Mi perfil, nombre" y el login tiene su región principal (accesibilidad).
- En el iPhone la app quedaba agrandada al tocar un campo: los campos usan letra de 16 px en el celular (P17.8).
- En celulares de más de 480 px de ancho, las pantallas de empleado y supervisor dejaban franjas a los costados (P17.8).

## [0.13.0] - 2026-10-01

Tablero operativo (F16). El resumen de la administración (ADM-02) muestra en un vistazo qué pasa hoy: los números del día, lo que requiere atención con sus acciones directas y la tabla de servicios, y se actualiza solo cada 30 segundos. Sin migraciones.

### Agregado

- Tablero del día en `/admin` (P16.1, DASH-001 a DASH-007, DASH-010):
  - Cinco KPIs: turnos de hoy (con clientes y sedes), presentes, próximos en 2 horas, sin registro y avisos (ausencias y demoras en una tarjeta).
  - "Requiere atención", ordenado por urgencia: sin registro pasada la hora de inicio, en curso pasada la hora de fin, ausencia avisada y turno sin cubrir. Acciones: abrir turno, registrar en nombre de, asignar reemplazo o empleado, y llamar. En el celular muestra las 5 primeras y un botón "Ver las N".
  - "Servicios de hoy" con filtro por franja y las mismas acciones.
  - Actualización cada 30 segundos con el indicador "Actualizado hace…", y supervisiones de hoy como bloque secundario.
  - Versión para celular: KPIs de dos en dos, tarjetas y sin scroll horizontal.
  - Guía técnica en `docs/features/tablero.md`.
- `DataTable` suma el lugar `card: 'actions'`, que pone los botones en una fila propia al pie de cada tarjeta.
- Pruebas (P16.2, DASH-008, DASH-009, TEST-013): suite e2e `tests/e2e-tablero/` (escenario de alertas, acciones, 390 px y permisos), prueba de rendimiento con 24 turnos y 40 asignaciones (máximo medido 856 ms, contra el límite de 1,5 s) y unitarios de bordes del cálculo.

### Corregido

- En Asistencia (ADM-10) en el celular, los botones de cada tarjeta aplastaban el nombre del empleado y se salían de la tarjeta (#98).
- El selector de supervisores de ADM-14 queda en orden alfabético por nombre (#100).

### Cambiado

- El CI tiene 25 minutos de límite en lugar de 15 (#100).

## [0.12.0] - 2026-10-01

Supervisiones y calificaciones (F15). La administración asigna un supervisor a un turno y sigue cada supervisión. El supervisor, desde el celular, ve sus supervisiones del día, registra el inicio y el fin en la sede con la ubicación opcional, califica con estrellas y comentario a cada empleado, cierra la supervisión o la marca como no realizada, y consulta su historial. Trae una migración nueva, `0029_rpc_supervisions.sql`.

### Agregado

- RPC de supervisiones y calificaciones (P15.1, SUP-002 a SUP-007), en la migración `0029_rpc_supervisions.sql`:
  - `assign_supervision` y `cancel_supervision` (dueño, o administrador con `manage_supervisions`). Si el supervisor también trabaja en ese turno, se advierte y se guarda igual.
  - `supervision_check_in` y `supervision_check_out`, con la hora del servidor y la ubicación opcional.
  - `rate_employee`: de 1 a 5 estrellas con comentario. El supervisor edita hasta lo último entre el fin del turno y el fin registrado (P-083); el dueño y el administrador con `edit_ratings`, siempre. Nadie puede calificarse a sí mismo (CB-13).
  - `complete_supervision` y `mark_supervision_not_done` (con motivo obligatorio).
  - `v_supervisions_admin` y `v_my_supervisions`.
  - pgTAP: 77 aserciones nuevas.
- Componente `StarRating` para calificar y mostrar puntajes (P15.2, DS).
- Supervisiones en administración (P15.3, SUP-008 a SUP-012): listado con filtros, asignar supervisión (también desde el detalle del turno), detalle con inicio, fin, criterios y calificaciones, edición de calificaciones, cancelar y marcar como no realizada. Guía técnica en `docs/features/supervisiones.md`.
- App del supervisor en el celular (P15.4 y P15.5, MOB-SUP-002 a MOB-SUP-012 y MOB-SUP-016): Hoy con los próximos días, detalle, registro de inicio y fin, calificar y editar, cerrar con aviso de empleados sin calificar, "No se pudo realizar" e historial.
- Pruebas (P15.6, SUP-013, MOB-SUP-013, MOB-SUP-014): suite e2e `tests/e2e-supervisiones/` para la administración en escritorio y el supervisor a 390 px, con y sin ubicación, y supervisiones y calificaciones en la suite de permisos por API.

### Corregido

- "Marcar como no realizada" ya no exige `manage_supervisions` al administrador, igual que la base (#94).
- "Ver supervisión", después de asignar, abre el detalle en vez de volver al listado; y cerrar una supervisión desde el celular vuelve a Hoy (#95).
- La suite de permisos ya no depende de qué turnos arme el seed cada día, y la prueba pgTAP `0028` ya no falla según la hora del CI.

## [0.11.0] - 2026-09-27

Avisos, demoras y asistencia administrativa (F14). El empleado avisa desde el celular que llega tarde o que no va. La administración sigue la asistencia del día, registra el inicio, el fin o un aviso en nombre del empleado con motivo y hora editable, y cierra asignaciones sin fin. Trae dos migraciones nuevas, `0027_rpc_notices_admin_attendance.sql` y `0028_v_my_day_own_actions.sql`.

### Agregado

- RPC de avisos y asistencia administrativa (P14.1, ABS-002, ATT-007), en la migración `0027_rpc_notices_admin_attendance.sql`:
  - `notify_delay` (minutos obligatorios, de 1 a 600, P-072) y `notify_absence` (motivo obligatorio, con texto si es "Otro", P-073): el empleado avisa antes de la hora de inicio; la administración también puede hacerlo después, mientras no haya inicio registrado.
  - `admin_record_attendance` y `close_assignment`: inicio, fin y cierre manual en nombre del empleado, con motivo obligatorio (P-075) y hora editable desde las 0:00 del día del turno hasta el momento de la carga, nunca futura.
  - `v_assignments_board` y `v_my_day` suman el origen de cada registro y el último aviso.
  - pgTAP: 67 aserciones nuevas.
- Avisos del empleado (P14.2, ABS-004, ABS-005, ABS-009, MOB-EMP-020): pantalla "Avisar" desde Hoy, el detalle del servicio y Más, con confirmación. Hoy muestra el aviso vigente y si lo cargó la administración.
- Asistencia administrativa (P14.3, ATT-010 a ATT-014, ABS-006, ABS-008, ATT-016, ABS-010):
  - Asistencia de hoy (`/admin/asistencia`): tabla en escritorio y tarjetas en el celular, con filtros por estado, cliente y sede, y los estados "Sin registro" y "Salida anticipada".
  - Registrar en nombre del empleado: inicio, fin, cierre, demora y ausencia.
  - Detalle del turno: inicio y fin reales con quién los cargó, y una línea de tiempo de avisos y registros con hora y motivo.
  - Historial de asistencia en la ficha del empleado.
  - Guía técnica en `docs/features/asistencia-y-avisos.md`.
- Pruebas (P14.4, ABS-007, ATT-015, TEST-011): suite e2e `tests/e2e-avisos-asistencia/` para el empleado a 390 px y para la administración en escritorio y en el celular.

### Corregido

- "Cambios desde tu última visita" ya no aparece por las acciones del propio empleado: aviso, inicio, fin u observación. Migración `0028_v_my_day_own_actions.sql` (#84).
- Las pruebas pgTAP `0011` y `0027` fallaban según la hora a la que corría el CI (cerca de la medianoche de Argentina).

## [0.10.0] - 2026-09-26

App del empleado (F13). Desde el celular, el empleado ve su día y los próximos siete, abre el detalle de cada servicio, registra el inicio y el fin con la hora del servidor y la ubicación opcional, marca las tareas, deja su observación y ve el resumen al terminar. La app se instala en Android y avisa cuando no hay conexión. Trae una migración nueva, `0026_rpc_attendance.sql`.

### Agregado

- RPC de asistencia (P13.1, ATT-001 a ATT-004), en la migración `0026_rpc_attendance.sql`:
  - `record_check_in` y `record_check_out`: hora del servidor y ubicación opcional (completa o nada, P-067). El inicio solo se registra el día del turno; el fin, también después (P-069). La asignación pasa a presente y después a finalizada. El turno pasa a en curso y a completado cuando no queda ninguna asignación abierta.
  - `set_assignment_notes`: una observación por empleado en cada turno (P-062), con un máximo de 2000 caracteres. La escritura directa de `assignments.notes` se cerró: queda solo la RPC.
  - `v_my_day` suma la hora de inicio y de fin registradas.
  - pgTAP: 49 aserciones nuevas.
- Pantallas del empleado (P13.2 y P13.3, MOB-EMP-002 a MOB-EMP-016, ATT-005, ATT-006, DOC-013):
  - Hoy: servicio destacado, otros de hoy, próximos días y "Cambios desde tu última visita".
  - Detalle del servicio con la sede, los compañeros, las tareas y la observación.
  - Fichar: consentimiento de ubicación con el texto de la empresa (P-091, P-108). Si la persona sigue sin ubicación, el celular lo recuerda y el registro funciona igual.
  - Servicio en curso con cronómetro, tareas con motivo para "no realizada", observación, finalizar con avisos de tareas pendientes y salida anticipada, y resumen.
  - Más: perfil, supervisión si corresponde, instalar la app y cerrar sesión.
  - Banner de instalación e indicador de sin conexión, que deshabilita lo que guarda datos.
  - Guía técnica en `docs/features/app-del-empleado.md`.
- Pruebas (P13.4 y P13.5, MOB-EMP-017, MOB-EMP-018, TEST-010):
  - Suite e2e `tests/e2e-employee-shift/` a 390 px: turno completo con y sin geolocalización, sin conexión y la pantalla Hoy.
  - Permisos por API de las tres RPC nuevas.
  - Guía para la prueba en un Android real (`docs/testing/prueba-android-empleado.md`), hecha el 26 sep en un Android 14 con Chrome 154.

### Corregido

- El banner de instalación no aparecía si la persona entraba por el inicio de sesión: el aviso de Chrome ahora se captura al arrancar la app (#79).
- Vitest excluye todas las carpetas `tests/e2e*`; una suite e2e nueva ya no rompe el CI.

## [0.9.0] - 2026-09-26

Checklists y tareas (F12). El dueño y los administradores con la capacidad `edit_checklists` arman la plantilla de tareas de cada cliente y, si una sede necesita otra cosa, una plantilla propia copiada de la del cliente. Cada turno nuevo copia la plantilla vigente de su sede o de su cliente, y el administrador marca las tareas desde el detalle del turno. Trae una migración nueva, `0025_rpc_tasks.sql`.

### Agregado

- RPC de tareas (P12.1, TASK-001 y TASK-002), en la migración `0025_rpc_tasks.sql`:
  - `clone_checklist_template`: crea la plantilla propia de una sede copiando los ítems de la del cliente, en el mismo orden y con su obligatoriedad (P-058). Avisa si la sede ya tiene una o si el cliente no tiene ninguna.
  - `update_task_status`: el dueño y los administradores cambian el estado siempre; el empleado, solo mientras está presente en ese turno (P-063). "No realizada" exige motivo.
  - pgTAP: 30 aserciones nuevas, incluido que cambiar la plantilla no altera los turnos ya creados (P-061).
- Plantillas y tareas (P12.2, TASK-003 a TASK-007, TASK-009, DOC-012):
  - ADM-26 plantillas de tareas, en `/admin/tareas`: plantilla del cliente y, por sede, "usa la del cliente" o propia. Ítems con alta, edición, orden con flechas, obligatoria u opcional y baja con confirmación. Sin `edit_checklists`, solo lectura.
  - ADM-06: cambio de estado de cada tarea y "Recargar tareas" en turnos que no empezaron.
  - ADM-21 y ADM-22: resumen de la plantilla y enlace a ADM-26.
- Pruebas (P12.3, TASK-008, TEST-009):
  - Suite e2e `tests/e2e-checklists/`: jerarquía cliente y sede, copia exacta al turno, recarga y cambio de estado, también a 390 px.
  - Permisos por API de plantillas, ítems y las tres RPC.

## [0.8.0] - 2026-09-25

Asignaciones y cronograma (F11). La dueña arma el mes: ve los turnos en calendario, grilla semanal o lista del día, abre cada turno sin cubrir y asigna empleados, con advertencias que no bloquean. Desde el celular puede asignar desde la lista del día. Trae una migración nueva, `0024_rpc_assignments.sql`.

### Agregado

- RPC de asignaciones y dotación (P11.1, ASSIGN-002 a ASSIGN-006), en la migración `0024_rpc_assignments.sql`:
  - `assign_employee`: franja propia opcional (P-046). Rechaza un turno lleno, cancelado, finalizado o ya empezado, un empleado inactivo, una asignación repetida y la superposición con otro turno (`ASSIGNMENT_OVERLAP`). Advierte sin bloquear si el empleado no está habilitado para el cliente (P-034), si está fuera de su disponibilidad o si tiene licencia.
  - `remove_assignment`, con motivo obligatorio, y `update_assignment_time`.
  - `update_shift_details`: dotación y notas de un turno existente. No deja bajar la dotación por debajo de los asignados.
  - Después del inicio del turno, asignar y quitar exigen la capacidad `manage_attendance`.
  - Las cuatro bloquean el turno mientras trabajan (`for update`), así que dos asignaciones simultáneas no superan el cupo.
  - pgTAP: 48 aserciones nuevas.
- Planificación (P11.2, ASSIGN-007 a ASSIGN-010), en `/admin/planificacion`:
  - ADM-03 calendario mensual: chips con cliente · sede · franja y el color del estado, feriados, contador por día, filtros y cualquier mes. Por debajo de 1024 px, lista de días.
  - ADM-04 grilla semanal de empleados por día, con licencias atenuadas. En celular, un empleado por vez.
  - ADM-05 lista del día completa, agrupada por franja.
  - Las lecturas por rango se paginan de a 1000 filas.
- Detalle del turno y asignación (P11.3, ASSIGN-011 a ASSIGN-014, DOC-011):
  - ADM-06 detalle del turno: panel lateral en escritorio y página completa en celular (`/admin/turnos/:id`). Muestra dotación, asignaciones, tareas y supervisiones.
  - ADM-08 asignar empleado: búsqueda, candidatos con sus marcas (habilitado, disponible, de licencia, otros turnos del día; las superposiciones en rojo) y franja propia opcional.
  - Quitar con motivo, cambiar la franja propia y editar dotación y notas, también desde ADM-07.
- Pruebas (P11.4, ASSIGN-015, ASSIGN-016, TEST-008):
  - Suite e2e `tests/e2e-assignments/`: asignar hasta completar, superposición, advertencia, turno cancelado que conserva sus asignaciones y asignación desde el celular.
  - Permisos por API de las cuatro RPC.
  - Un mes con 600 turnos se pinta en ADM-03 en menos de 50 ms después de la carga de datos (el criterio es 1 s).

## [0.7.0] - 2026-09-25

Servicios y generación de turnos (F10). El dueño y los administradores cargan los servicios recurrentes de cada cliente y sede, generan los turnos del mes, crean turnos puntuales, cambian su franja y los cancelan con motivo. Trae una migración nueva, `0023_rpc_shifts.sql`.

### Agregado

- RPC de turnos (P10.1, SHIFT-001 a SHIFT-006), en la migración `0023_rpc_shifts.sql`:
  - `create_shift`: turno puntual, con advertencia `HOLIDAY`.
  - `generate_shifts(año, mes)`: idempotente. Respeta días, vigencia, feriados (`works_on_holidays`) y el estado del servicio, del cliente y de la sede.
  - `update_shift_time`: recalcula las ventanas. Si las asignaciones se superponen, devuelve `ASSIGNMENT_OVERLAP` en lugar del `23P01` crudo.
  - `cancel_shift`: motivo obligatorio. Cancela las supervisiones asignadas y conserva las asignaciones.
  - `reload_shift_tasks`.
  - Las funciones que crean turnos copian el checklist vigente: el de la sede y, si no hay, el del cliente.
  - pgTAP de las cinco RPC y de las restricciones y la RLS de `services` (SERVICE-005).
  - Un mes de 240 servicios (5632 turnos) se genera en unos 6 s.
- Servicios recurrentes (P10.2, SERVICE-001 a SERVICE-004, SERVICE-006):
  - ADM-25: alta y edición, con días, franja, dotación, vigencia, "Trabaja los feriados" marcado por defecto (P-050), horas mensuales informativas, estado y notas.
  - Lista de servicios en la ficha del cliente y en la de la sede. Se pueden pausar, reactivar y finalizar.
- Turnos (P10.3, SHIFT-007 a SHIFT-011, SERVICE-008):
  - ADM-05 "Planificación · día", versión mínima: turnos del día con dotación y estado, fecha navegable, actualización cada 30 s si es hoy.
  - ADM-07: turno puntual con aviso de feriado. En la edición solo se cambia la franja: la dotación y las notas llegan en F11, con `update_shift_details`.
  - ADM-09 "Generar turnos del mes": resumen previo y resultado.
  - Diálogo de cancelación con motivo obligatorio.
  - Las acciones se muestran según la capacidad: `generate_shifts` y `cancel_shifts`.
- Pruebas (P10.4, SERVICE-007, SHIFT-012, TEST-007):
  - Suite e2e `tests/e2e-shifts-services/`, que genera un mes reservado y lejano, porque la generación abarca todo el sistema.
  - Casos de empleado y supervisor contra las RPC de turnos en la suite de permisos por API.

### Corregido

- Las suites e2e `e2e-clients-sites` y `e2e-users` fallaban enteras desde el `PasswordInput`: `getByLabel('Contraseña')` también encontraba el botón "Mostrar contraseña".
- `resolveUserId`, de la suite de permisos, solo leía la primera página de usuarios.

## [0.6.0] - 2026-09-24

Empleados y supervisores (F9). El dueño y los administradores dan de alta a empleados y supervisores con su usuario, gestionan su ficha completa, habilitaciones, disponibilidad y licencias, y encuentran a cualquiera desde el buscador global. Sin migraciones nuevas.

### Agregado

- Mostrar u ocultar la contraseña con un ojito en todos los campos de
  contraseña (P08.6, pedido de Mike): componente `PasswordInput`, que arranca
  siempre oculto y anuncia su estado a lectores de pantalla.
- pgTAP de permisos por rol en empleados (P09.1, EMP-013): escrituras de
  `employees`, habilitaciones, disponibilidad y licencias, y vistas por rol.
- Empleados y supervisores (P09.3, EMP-001 a EMP-005): ADM-16 listado con
  filtros por texto, rol, estado efectivo y cliente habilitado; ADM-18 alta
  con usuario (una sola llamada a la Edge Function `create_user`, sin riesgo
  de usuario huérfano) y edición de datos laborales y personales; ADM-17
  ficha con la pestaña Datos completa y baja en dos pasos con motivo
  obligatorio (revoca el acceso primero, después marca `employees.status`).
  `createAdminUser` de `users.ts` ahora acepta datos de empleado opcionales,
  reutilizado por el alta de ADM-18.
- `AvatarUpload` (P09.2, EMP-011): elegir una foto, recortarla en cuadrado
  (arrastre o teclado, con zoom), redimensionarla a 512×512 en el cliente y
  subirla al bucket `avatars`, o quitarla. Foto en el menú de usuario de la
  topbar, el pie de la sidebar, la cabecera del saludo móvil y COM-04.
- `GlobalSearch` (P09.2, EMP-012, CONFIRMADO en P09.0): buscador global de
  la topbar de `AdminShell` (solo dueño y administradores) contra
  `v_search`, agrupado en Empleados, Clientes y Sedes, con atajo `Ctrl K`/`/`
  y navegación por teclado.
- Ficha del empleado (P09.4, EMP-006 a EMP-010, EMP-015, EMP-016): pestañas
  Habilitaciones (clientes puntuales o todos), Disponibilidad (franjas por
  día), Licencias (alta y baja lógica; la ficha muestra "De licencia" con una
  vigente y una superpuesta se traduce a `LEAVE_OVERLAP`), y Próximos turnos,
  Asistencia y Calificaciones con estado vacío hasta F11. "Editar roles"
  empleado/supervisor desde la ficha, preservando dueño y administrador
  (decisión de Mike). ADM-16 muestra por omisión solo activos y de licencia
  (decisión de Mike).
- Suite e2e `tests/e2e-employees/` (P09.5, EMP-014, TEST-006): alta de
  empleado y de supervisor que entran a su vista, doble rol, baja que revoca
  el acceso, licencias, filtro por omisión, buscador global y 390 px sin
  scroll horizontal.
- Documentación: `docs/features/empleados.md` (DOC-009) y la sección de
  empleados de `docs/api.md`.

### Cambiado

- Los diálogos más altos que la pantalla se desplazan por dentro, sin cortar
  los botones.
- Las pestañas que no entran a lo ancho se desplazan dentro de su barra, sin
  generar scroll horizontal de página.
- La política de contenido (`public/_headers`) admite imágenes `blob:` para
  la vista previa del recorte de la foto de perfil.

### Corregido

- Las fechas sin hora (nacimiento, ingreso, baja) se mostraban un día antes
  por la zona horaria; ahora usan `formatCalendarDate`.

## [0.5.0] - 2026-09-24

Clientes y sedes (F8). El dueño y los administradores dan de alta clientes con sus contactos y sedes con ubicación, y las ven en un mapa. Sin migraciones nuevas.

### Agregado

- pgTAP de permisos por rol en clientes, contactos y sedes (P08.1, CLIENT-007,
  SITE-007): lectura por administrador, escritura con y sin capacidades,
  supervisor y empleado sin escritura, y bajas lógicas ocultas para ellos.
- Componentes de mapa `MapView` y `MapPicker` con Leaflet y OpenStreetMap
  (P08.2, SITE-004, SITE-005): marcadores por estado, popup, encuadre
  automático, búsqueda de direcciones con Nominatim (un pedido por acción, uno
  por segundo, limitado a Argentina) y coordenadas opcionales. Leaflet se
  carga en diferido y no entra al bundle inicial.
- Clientes (P08.3, CLIENT-001 a CLIENT-006, CLIENT-009): ADM-19 listado con
  búsqueda y filtro de estado, ADM-20 alta y edición con ubicación, ADM-21
  detalle con sedes, contactos (alta, edición, principal y baja lógica),
  servicios y tareas, y cambio de estado con la explicación de su efecto. CUIT
  repetido traducido a `CUIT_IN_USE`.
- Sedes (P08.4, SITE-001 a SITE-003, SITE-005, SITE-006, SITE-009, SITE-010):
  ADM-23 alta y edición con ubicación y restricciones, ADM-22 detalle con mapa
  y cambio de estado, ADM-24 mapa de sedes con filtro por cliente (pestaña
  "Mapa" de Clientes), y el componente `SiteInfo` para las vistas de empleado
  y supervisor. Nombre repetido traducido a `SITE_NAME_IN_USE`.
- Suite e2e `tests/e2e-clients-sites/` (P08.5, CLIENT-008, SITE-008,
  TEST-005), con el criterio de aceptación de F8 corrido por un
  administrador, acceso denegado a empleado y supervisor, y capturas a 390 px
  sin scroll horizontal.
- Documentación: `docs/features/clientes-y-sedes.md` (CLIENT-010, DOC-008) y
  las secciones `clients` y `sites` de `docs/api.md`.

### Cambiado

- Subtítulos de rutas sin referencias internas (IDs de pantalla ni parámetros
  de URL).

## [0.4.0] - 2026-09-24

Usuarios, roles y configuración (F7). El dueño administra los accesos desde la plataforma, y una persona desactivada pierde el acceso al instante. Incluye la corrección de la restauración de prueba (TEST-024).

### Agregado

- Edge Function `admin-users` (P07.1, USERS-001 a USERS-006): crear usuario,
  resetear contraseña, cambiar email, cerrar sesiones, desactivar (con motivo
  obligatorio) y reactivar. Verifica el JWT y que el perfil de quien actúa
  siga activo, exige el rol o la capacidad de cada acción, respeta la regla
  del último dueño, limita a 10 acciones por minuto por persona
  (`RATE_LIMITED`) y registra cada acción en `security_events`. Un
  administrador nuevo arranca con todas las capacidades activas.
- ADM-27 "Usuarios y roles" (P07.2, USERS-007 a USERS-011): lista de
  usuarios con roles, estado y último inicio de sesión (solo visible para
  el dueño), alta de administradores, editor de roles y capacidades (solo
  dueño) y las acciones por usuario (resetear contraseña, cambiar email,
  cerrar sesiones, desactivar con motivo obligatorio, reactivar), todas
  con sus errores de dominio traducidos en voseo. Primer dominio de
  `src/api/` con datos reales: patrón documentado en `src/api/README.md`
  (módulo por dominio, `ApiError`, hooks de TanStack Query 5 —
  incorporado en este paquete — con `QueryClient` único en
  `src/lib/queryClient.ts`).
- Configuración (P07.3, USERS-012 a USERS-016, DOC-007): ADM-28 Empresa
  (nombre, logo en el bucket `branding`, teléfono de soporte y texto de
  consentimiento de ubicación; el administrador edita solo el logo, que se ve
  en el ingreso y en la barra lateral), ADM-29 Feriados (lista por año, alta,
  baja lógica y "Cargar feriados nacionales de <año>", calculados para
  cualquier año, con los trasladables según la Ley 27.399), ADM-30 Criterios
  de calificación (guía de texto con vigencia y vista "Ver como supervisor") y
  ADM-31 Eventos de seguridad (filtros por tipo, persona y fecha). ADM-29 a
  ADM-31 son solo del dueño.
- ADM-27 muestra por defecto solo los usuarios activos, con el interruptor
  "Mostrar desactivados" (P07.7).
- Pruebas: suite e2e `tests/e2e-users/` del dueño que crea un administrador y
  le ajusta capacidades, la revocación inmediata, los límites del
  administrador, el último dueño y las pantallas de configuración (P07.4,
  USERS-018); tests Deno de `admin-users` con cliente simulado (TEST-004), que
  el CI corre en cada PR (P07.6).

### Cambiado

- Ventana de revocación cerrada (decisión de Mike, 23 sep 2026): las funciones
  de permisos y las políticas de "fila propia" exigen que el perfil siga
  activo (`0020`, `0022`), así que un token vigente de una persona
  desactivada deja de leer y escribir al instante. `jwt_expiry` baja de 3600
  a 900 segundos: quitar un rol tarda como máximo 15 minutos en surtir
  efecto.
- Los errores que no vienen de una RPC propia (restricciones, permisos de
  RLS) se muestran traducidos al español; ya no llega a la pantalla el texto
  crudo de Postgres.
- El menú desplegable base toma el ancho de su contenido, no el del botón que
  lo abre.

### Corregido

- `admin-users` respondía 500 con mensaje vacío al intentar desactivar a
  cualquier dueño (consulta con dos claves foráneas posibles); ahora responde
  `409 LAST_OWNER` con el último dueño, y todo error inesperado sale con un
  mensaje genérico en español (P07.5).
- `service_role` no podía actualizar `profiles` (el trigger de columnas pasa a
  `security definer`, `0020`).
- Los seeds cargaban los feriados trasladables en su fecha literal y omitían
  Güemes; ahora aplican la regla de la Ley 27.399 (P07.5).
- La restauración de prueba desde R2 (TEST-024, INFRA-024): ya no recrea la
  estructura de `public`, carga los datos con `session_replication_role =
replica` (sin superusuario) y borra los usuarios de `auth` antes de fijarlo,
  para que las cascadas no dejen sesiones huérfanas. Se quita la traba de
  `restore-test.yml`.
- Un pgTAP de feriados usaba fechas relativas a hoy y chocaba con los feriados
  reales de App_dev.

## [0.3.0] - 2026-09-23

Primer pase a producción con la aplicación de verdad: base de datos completa (F4), design system (F5) y autenticación real (F6). No hubo una versión 0.2.0 publicada aparte: el hito de F3 + F4 se juntó con este por decisión de Mike (P04.9), porque sin inicio de sesión no tenía sentido publicarlo en `app.`.

Entornos remotos y Auth (F3 · INFRA-010, INFRA-011, INFRA-019, INFRA-023), CI/CD, Sentry y robots de staging (F3 · INFRA-015 a INFRA-017, INFRA-021, INFRA-022), Cloudflare Pages, R2, respaldos y cabeceras de seguridad (F3 · INFRA-012, INFRA-018, INFRA-020), base del design system (F5 · DS-001, DS-002, DS-017), acciones, entradas, selectores, tarjetas y `StatusBadge` (F5 · DS-003 a DS-007), tablas, avatares, avisos, diálogos, timeline y lista de tareas (F5 · DS-008 a DS-012), `AdminShell`, `MobileShell` y el router con `RequireRole` (F5 · DS-013 a DS-015), más el banner "Entorno de prueba" (INFRA-022), y el cierre de F5: marca de la sidebar e íconos PWA desde un PNG temporal, `vite-plugin-pwa` y `/dev/design` completo (F5 · DS-016, DS-018 a DS-020, RESP-001, DOC-005), el cierre de F3 (F3 · DOC-003, INFRA-024, TEST-024), la revisión visual de cierre de F5 (P05.6), el inicio de F4: extensiones, esquema `app` y enumeraciones, con su runner de pgTAP (F4 · DB-001, DB-002, DB-022, TEST-001), la continuación de F4: personas y acceso, hook de Auth y funciones de permisos (F4 · DB-003, DB-004, DB-005, TEST-002), la continuación de F4: configuración y seguridad, clientes y sedes, y empleados (F4 · DB-006, DB-007, DB-008), la continuación de F4: servicios, turnos, asignaciones, checklists, tareas, asistencia, supervisiones y calificaciones (F4 · DB-009, DB-010, DB-011, DB-012), el SMTP de Resend en Auth, con las plantillas de correo en español (F6 · P06.0, más la parte de plantillas de AUTH-005), el registro del inicio de sesión en `security_events` (F6 · P06.1, AUTH-009, más la parte de base de datos de DOC-006), la autenticación real (F6 · AUTH-001, AUTH-002, AUTH-008, AUTH-010, AUTH-011), las pantallas comunes de autenticación (F6 · AUTH-003 a AUTH-007, DOC-006), el aviso de actualización de la PWA (RESP-009, adelantado de F17) y los e2e de autenticación (F6 · AUTH-012, TEST-003).

### Agregado

- SMTP de Resend en Supabase Auth (P06.0, ADR-022): bloque
  `[auth.email.smtp]` en `supabase/config.toml` (host `smtp.resend.com`,
  puerto 587/STARTTLS, remitente `no-reply@extendiendoservicios.com`,
  nombre visible "Extendiendo Servicios", clave desde
  `env(RESEND_API_KEY)`), aplicado a `App_dev` con `supabase config push`
  (verificado sin diferencias pendientes en el `config diff` posterior).
  `auth.rate_limit.email_sent` sube de 2 a 20 por hora, calculado contra el
  plan gratis de Resend (100/día, 3000/mes) y el uso esperable de la Base
  (recuperación de contraseña y cambio de email, unos sesenta usuarios).
  `auth.email.enable_confirmations` declarado en `false`: el alta de
  usuarios (P-011) la hace siempre un administrador con contraseña inicial,
  sin invitación por correo. Override para `App` en
  `[remotes.produccion.auth.email.smtp]`, con clave propia
  (`RESEND_API_KEY_PROD`) sin aplicar todavía (lo aplica Mike cuando F6
  llegue a producción). `supabase/.env.example` nuevo (documenta
  `RESEND_API_KEY` sin su valor). Dos hallazgos de la CLI 2.117.0
  documentados en `docs/environments.md`: `env(...)` solo se resuelve desde
  `supabase/.env` o el entorno del proceso (nunca la raíz del proyecto ni
  `.env.local`), y si la variable falta, `config push` no falla —empuja el
  texto literal `env(NOMBRE)` como valor, dejando Auth sin poder enviar
  correos sin ningún error visible (mismo patrón silencioso que el
  incidente de P04.9).
- Plantillas de los correos de Auth en español con voseo (parte de
  AUTH-005 que asigna ADR-022; las pantallas COM-02 y COM-03 siguen en
  P06.3): `supabase/templates/recovery.html` (recuperación de contraseña,
  la única que se dispara hoy) y `supabase/templates/email_change.html`
  (hoy inactiva, declarada como red), con sus asuntos en
  `[auth.email.template.*]` de `supabase/config.toml`. HTML de correo: CSS
  en línea, maquetado con tablas, sin fuentes ni imágenes externas, legible
  a 360 px y con el fondo declarado en cada celda para los clientes que
  fuerzan modo oscuro. El botón usa `#356A70` en vez del teal de marca
  porque con texto blanco el teal no llega al contraste mínimo. La duración
  del enlace que anuncia el correo sale de `auth.otp_expiry`, no de una
  suposición. `supabase/templates` queda fuera de Prettier
  (`.prettierignore`): reacomoda el espacio en blanco alrededor de los
  elementos en línea y en un correo eso se ve. Aplicadas a `App_dev` y
  verificadas con un correo real recibido en bandeja de entrada.
- Inicio de F4 (P04.1): migración `0001_extensions_and_schema_app.sql`
  (DB-001) con la extensión `btree_gist`, el esquema `app` y sus primeras
  tres funciones —`app.set_updated_at()` (trigger de trazabilidad),
  `app.local_ts(date, time)` (fecha y hora de Argentina a instante UTC,
  `immutable`, ADR-019) y `app.valid_weekdays(smallint[])`— y migración
  `0002_enums.sql` (DB-002) con las 15 enumeraciones de
  `04_Modelo_de_Datos.md` sección 3. Las dos aplicadas en `App_dev`
  (`pnpm db:push`) y con tipos regenerados sin diferencia
  (`src/lib/database.types.ts`). Runner de pgTAP (DB-022, TEST-001):
  `pnpm db:test` (`scripts/db-test.sh`) corre `supabase test db --linked`
  en una máquina de desarrollo o `--db-url "$SUPABASE_DB_URL_DEV"` en CI;
  convención de test por archivo (transacción con `rollback`, extensión
  `pgtap` creada dentro de esa misma transacción, no en una migración)
  documentada en `supabase/tests/README.md`, con los primeros dos tests
  (`0001_extensions_and_schema_app.test.sql`,
  `0002_enums.test.sql`). `docs/database.md` nuevo (convenciones, esquema
  `app`, enumeraciones, cómo escribir una migración y correr pgTAP).
  Los 31 tests pasan contra `App_dev` (`pnpm db:test`, 2 archivos). Para
  que corrieran hubo que agregar dos líneas a cada archivo: con `--linked`
  la CLI entra con el rol temporal `cli_login_postgres`, que es miembro de
  `postgres` pero no hereda sus permisos (`set local role postgres`), y
  las funciones de pgTAP viven en el esquema `extensions`, fuera del
  `search_path` (`set local search_path`). Verificado además que una
  corrida no deja rastro: se desinstaló `pgtap` de `App_dev`, se corrió
  `pnpm db:test` y al terminar la extensión volvió a no estar (la CLI la
  instala y la desinstala alrededor de la corrida).
- Continuación de F4 (P04.2): migración
  `0003_profiles_roles_capabilities.sql` (DB-003, DB-004, DB-005) con las
  tablas `profiles`, `user_roles` y `admin_capabilities` (RLS habilitada
  de entrada, sin políticas todavía: llegan en `0012`, DB-014), el trigger
  `app.handle_new_user()` sobre `auth.users`, el trigger "último owner"
  (`app.prevent_last_owner_removal()`, código `LAST_OWNER`), las funciones
  de permisos (`jwt_roles`, `jwt_capabilities`, `has_role`, `is_admin`,
  `has_capability`, `require_role`, `require_admin`, `require_capability`,
  todas con `search_path` fijo desde que nacen) y el hook de Auth
  `app.custom_access_token_hook` (agrega los claims `roles`/`capabilities`
  al JWT; `security definer` porque `supabase_auth_admin` no tiene
  `bypassrls` y las tablas que lee ya tienen RLS habilitada). Hook
  habilitado en `supabase/config.toml`
  (`[auth.hook.custom_access_token]`) y aplicado a `App_dev` con
  `supabase config push` (comando documentado en `docs/environments.md`
  para cuando corresponda aplicarlo a `App`, con la advertencia de orden:
  primero la migración, después el `config push`, o se corta el login de
  producción). `tests.as_user(email)` (TEST-002): fixture de pgTAP que
  simula una sesión autenticada fijando `request.jwt.claims` con los
  claims que arma el propio hook; documentado en
  `supabase/tests/README.md`. 96 tests pgTAP pasan contra `App_dev`
  (`pnpm db:test`, 4 archivos); tipos regenerados sin diferencia.
- Continuación de F4 (P04.3): migraciones
  `0004_company_holidays_security_events.sql` (DB-006),
  `0005_clients_sites.sql` (DB-007) y `0006_employees.sql` (DB-008) — los
  maestros: `company_settings` (singleton `id = 1`), `holidays`,
  `security_events` con `app.log_security_event(...)` (uso interno, sin
  `execute` para `authenticated`/`anon`); `clients`, `client_contacts`
  (un solo contacto principal por cliente, índice único parcial) y
  `sites` (nombre único por cliente, `unique (id, client_id)` para las
  FK compuestas que van a agregar `services`/`shifts` en `0007`);
  `employees` (secuencia `employee_number_seq`, editable),
  `employee_client_permissions`, `employee_availability` (check
  `end_time > start_time`) y `employee_leaves` (check
  `ends_on >= starts_on` y restricción de exclusión sobre el rango de
  fechas con `btree_gist`, acotada a `deleted_at is null` para que una
  licencia corregida no siga bloqueando su rango). RLS habilitada en las
  diez tablas desde que nacen, sin políticas todavía (llegan en `0012`,
  DB-014). Tres decisiones menores documentadas en `docs/database.md`:
  `status` de `clients`/`sites`/`employees` nace en `'active'` por
  defecto (el modelo no lo anota); `security_events.actor_id`/
  `target_id` referencian `profiles.id` igual que `user_roles.granted_by`
  en `0003`; ningún `check` de formato para `cuit`/`dni` (el modelo los
  describe en prosa, no como `check`, a diferencia de, por ejemplo, el
  rango horario de `employee_availability`). Las tres migraciones
  aplicadas en `App_dev` (`pnpm db:push`) y tipos regenerados sin
  diferencia. 219 tests pgTAP pasan contra `App_dev` (`pnpm db:test`, 7
  archivos).
- Continuación de F4 (P04.4): migraciones `0007_services_shifts_assignments.sql`
  (DB-009), `0008_checklists_tasks.sql` (DB-010), `0009_attendance.sql`
  (DB-011) y `0010_supervisions_ratings.sql` (DB-012) — el corazón de la
  operación: `services` (días de la semana con `app.valid_weekdays`,
  franja, dotación 1..10, vigencia, `works_on_holidays` default `true`);
  `shifts` (columnas generadas `starts_at`/`ends_at` con `app.local_ts`,
  verificado sin horario de verano en enero y julio, ADR-019; unicidad
  parcial `(service_id, shift_date)` donde un turno cancelado sigue
  bloqueando el día pero uno dado de baja lógica lo libera, ADR-010;
  campos de cancelación con `check` de conjunto); `assignments` (franja
  propia opcional, columnas denormalizadas `shift_date`/`"window"` —
  entre comillas porque `window` es palabra reservada de SQL — mantenidas
  por el trigger `app.sync_assignment_window` tanto al insertar/editar la
  asignación como al cambiar la franja del turno; restricción de
  exclusión `assignments_no_overlap` con `btree_gist`, P-053, verificada
  con turnos que se pisan, adyacentes, con franja propia que evita el
  cruce y con una asignación quitada que libera el rango; unicidad
  parcial `(shift_id, employee_id)` independiente de la exclusión).
  `checklist_templates` (una por cliente y una por sede como máximo,
  ADR-011) y `checklist_template_items` (unicidad `(template_id,
position)` deferrable, para reordenar dos ítems en un solo `update`);
  `shift_tasks` (copia del checklist en el turno, `not_done` exige
  motivo); FK `shifts.checklist_template_id -> checklist_templates`
  agregada acá porque esa tabla no existía todavía en `0007`.
  `attendance_records` (`unique (assignment_id, kind)`, `reason`
  obligatorio si `source = admin`, ADR-009) y `attendance_notices`
  (`minutes_late` 1..600 obligatorio si `kind = delay`, `reason_code`
  obligatorio si `kind = absence`, `reason_text` obligatorio si
  `reason_code = other`, varios avisos por asignación). `supervisions`
  (unicidad parcial `(shift_id, supervisor_id)` entre las no canceladas,
  P-086), `supervision_attendance`, `ratings` (`score` 1..5, `unique
(supervision_id, assignment_id)`) y `rating_criteria`. Completan la
  sección 5 del modelo: `app.current_employee_id()`, `app.shares_shift`
  (en `0007`, ya existían `employees`/`shifts`/`assignments`) y
  `app.supervises_shift` (en `0010`, recién con `supervisions`), las tres
  `security definer` por el mismo motivo que el hook de `0003`. RLS
  habilitada en las trece tablas desde que nacen, sin políticas todavía
  (llegan en `0012`, DB-014). Decisiones menores documentadas en
  `docs/database.md`: `services.site_id`/`shifts.site_id not null`;
  `works_on_holidays`/`checklist_templates.name`/varias columnas
  `position` sin anotación explícita del modelo pero tratadas como
  `not null` por consistencia; un `check` propio de franja en
  `assignments` que en la práctica queda de respaldo porque el
  constructor de `tstzrange` del trigger ya rechaza antes una franja
  invertida (`22000`); el `update` del trigger al cambiar el turno no
  filtra `removed_at is null` (recalcula también asignaciones quitadas,
  sin efecto en ninguna regla vigente). Las cuatro migraciones aplicadas
  en `App_dev` (`pnpm db:push`) y tipos regenerados sin diferencia. 439
  tests pgTAP pasan contra `App_dev` (`pnpm db:test`, 12 archivos).
- Cierre de F3 (P03.7): `.github/workflows/restore-test.yml`
  (`workflow_dispatch` con confirmación `restaurar-app-dev`, sin correr
  todavía — se dispara recién con las tablas de F4, TEST-024).
  `docs/environments.md`/`docs/deployment.md`/`README.md` puestos al día:
  se activaron los tres interruptores de despliegue, primer respaldo real
  verificado, `dev.`/`app.` sirviendo desde Cloudflare Pages con GitHub
  Pages desactivado, el pase `develop → main` con merge commit, el límite
  de `workflow_dispatch` a la rama por defecto, la cuenta de Sentry ya
  creada, y la guía clic por clic de INFRA-024 (avisos de uso de Supabase y
  de fallos de workflows).
- Corrección de P03.7 (decisión de Mike, 19 sep 2026): la restauración de
  prueba ahora repone en `App_dev` el esquema `public` **más los usuarios
  de auth** (`auth.users`, `auth.identities`, lo mínimo para que las
  referencias de `public` hacia `auth.users` cierren) y **borra todo lo
  restaurado antes de terminar** (siempre, incluso si algo falla a mitad de
  camino), porque `dev.` sirve desde `App_dev` y no es un entorno seguro
  mientras esos usuarios sigan ahí. `scripts/restore-from-r2.sh` reescrito:
  verifica que `App_dev` tenga las mismas migraciones que el volcado antes
  de tocar nada (`supabase_migrations.schema_migrations`); restaura `public`
  en tres secciones (`pre-data`/`data`/`post-data`, aprovechando que
  PostgreSQL deja las claves foráneas para `post-data`) para no depender de
  ningún orden entre tablas; agrega el modo `--confirmar-vacio`; nunca
  imprime contenido de ninguna tabla, solo conteos. `restore-test.yml` suma
  un paso `if: always()` que corre ese modo como segunda confirmación,
  independiente de la limpieza del propio script. `docs/deployment.md`
  sección 6.3 registra las dos decisiones con su motivo (en vez de la
  pregunta pendiente de la entrega anterior) y cómo volver a cargar datos
  de prueba después. Sin confirmar: si el rol `postgres` (Session pooler)
  tiene privilegios reales de `INSERT`/`DELETE` sobre `auth.users`/
  `auth.identities` — la documentación pública de Supabase no lo dice
  (dice que `postgres` "has admin privileges" pero recomienda no escribir
  en `auth.users` a mano); queda una consulta de solo lectura para que
  Mike lo confirme antes de la primera corrida real.
- Marca de la sidebar e íconos PWA (DS-018, PNG temporal — decisión de
  Mike del 19 sep 2026 de recortar el isotipo del PNG original en vez de
  esperar el vectorial IF-08; deuda **DS-020** registrada en
  `docs/design-system.md` para cuando llegue): `public/icons/` con los
  recortes que preparó el orquestador desde `Images/` (isotipo blanco a
  34 px con `@2x`/`@3x`, íconos
  PWA 192/512/512 maskable y `apple-touch-icon` 180, todos copiados tal
  cual, sin redibujar ni recolorear). Sidebar de `AdminShell`
  (`AdminSidebar`) reemplaza el lockup completo de P05.4 por el patrón de
  `07` sección 1.5/`Mockup/png/D01.png`: isotipo de 34 px + lockup de
  texto "EXTENDIENDO / SERVICIOS" (dos líneas, 12.5 px/700/mayúsculas/
  tracking 1.3 px) con una regla de 26×2 px debajo, colapsada a solo el
  isotipo, y sin nombres accesibles duplicados (`alt=""` en la imagen
  cuando el texto es visible, `alt="Extendiendo Servicios"` cuando no).
  `index.html`: `apple-touch-icon` al ícono de 180 y `theme-color` al teal
  de marca `#569EA4`, igual que el manifest (antes, `#0E1017` de la
  portada oscura).
  `public/logo.png`/`favicon.png` no se tocan (los sigue usando la
  portada, el 404 y el `og:image`).
- `vite-plugin-pwa` 1.3.0 (RESP-001, P-089): manifest (`name`/`short_name`/
  `description`/`lang: 'es-AR'`/`start_url`/`scope: '/'`/
  `display: 'standalone'` — "pantalla completa" sin la barra del
  navegador, no `fullscreen`, que ocultaría además la barra de estado del
  celular — `theme_color`/`background_color: '#569EA4'`, íconos 192/512
  `purpose: 'any'` + 512 `purpose: 'maskable'`), service worker
  (`strategies: 'generateSW'`) con precache exclusivo del build
  (`globPatterns` de JS/CSS/HTML/fuentes/íconos, sin `runtimeCaching`:
  ninguna llamada a Supabase, Nominatim ni OpenStreetMap se cachea) y
  `navigateFallback: '/index.html'` para la SPA.
  `registerType: 'prompt'` sin ninguna interfaz todavía (decisión del
  orquestador: el service worker nuevo queda esperando —
  `skipWaiting`/`clientsClaim` nunca se llaman solos, verificado en
  `dist/sw.js` — y se activa recién cuando se cierran todas las pestañas,
  para no interrumpir a un empleado fichando; el aviso "hay una versión
  nueva" es RESP-009, F17). `devOptions.enabled: false`: sin service
  worker en `pnpm dev`. Verificado que `/dev/*` no queda en el precache
  (`pnpm build` + `grep` sobre `dist/sw.js`), y con Playwright contra
  `pnpm preview` que el service worker se registra (`state: 'activating'`
  en la primera instalación) y el manifest se lee
  (`content-type: application/manifest+json`) sin errores de consola.
- `public/_headers` (INFRA-018, de infra-devops — este paquete solo
  agregó las reglas de caché, sin tocar el resto): dos bloques nuevos,
  `/sw.js` y `/manifest.webmanifest`, con `Cache-Control: no-cache` (sin
  hash de contenido en el nombre de archivo, a diferencia de
  `dist/assets/*`, así que sin esto un CDN o el navegador podrían
  quedarse con una copia vieja y una actualización del build no llegaría
  nunca a una app ya instalada). Verificado con `wrangler pages dev` que
  las dos rutas combinan este `Cache-Control` con las cabeceras de
  seguridad del bloque `/*` existente (CSP, HSTS, etc.), sin perder
  ninguna.
- `/dev/design` completo (DS-016): `DropdownMenu` ("más acciones" de una
  fila y menú de usuario de la sidebar), `Drawer`/`Sheet` (452 px a la
  derecha, cabecera/cuerpo con scroll/pie a ancho completo — hasta ahora
  solo se veía el `Sheet side="bottom"` del menú "Más"), `ActionBar`
  (ejemplo de M16 dentro del contenedor móvil de 390 px) y
  `StagingBanner` (con una réplica estática al lado, porque el componente
  real solo se ve con `VITE_APP_ENV=staging`). Inventario completo contra
  `07` sección 2 en el reporte del encargo.
- `docs/design-system.md` (DS-019/DOC-005): documento cerrado de F5 —
  secciones nuevas de marca (DS-018/DS-020) y PWA (RESP-001) con el
  detalle de cada decisión, inventario de `/dev/design` (DS-016) y ajuste
  de las notas de P05.4 que quedaban desactualizadas.

- Shells y router (DS-013 a DS-015, P05.4): `AdminShell`
  (`src/app/shells/AdminShell.tsx`) con sidebar teal de 236 px (las ocho
  secciones de P-121, colapsa a íconos de 60 px entre 1024 y 1279 px con
  `Tooltip`, tabbar inferior por debajo de 1024 con un menú "Más" en
  `Sheet` para el resto de las secciones), topbar con menú de usuario
  (`DropdownMenu`, agregado en este paquete) y punto de extensión para el
  buscador global (P09.0, sin ningún input real todavía); `MobileShell`
  (`src/app/shells/MobileShell.tsx`) para empleado y supervisor, con
  cabecera de saludo o navbar de subpágina según la ruta, tabbar propio de
  cada rol (con el `Fab` "Fichar" integrado en el de empleado) y
  `ActionBar` (`src/app/shells/ActionBar.tsx`) para las acciones al pie de
  una subpágina. Router (`src/app/router.tsx`, `src/app/routes/*`) con las
  51 rutas de `05_Pantallas_y_Navegacion.md` sección 5 como placeholders
  (título, `screenId` y "Pantalla en construcción."), un `RequireRole`
  (`src/features/auth/RequireRole.tsx`) por grupo (`/admin`, `/app`,
  `/sup`, y `/perfil` con el shell según el rol) sobre una sesión
  provisoria (`src/features/auth/session.ts`) que P06.2 reemplaza sin
  tocar rutas ni shells (ver `docs/design-system.md`), 404 con la marca
  (`src/pages/common/NotFoundPage.tsx`) y `AdminShell`/`MobileShell`
  detrás de `React.lazy` para que el celular no baje el código de
  administración (ni viceversa).
- `/dev/rol` (solo en desarrollo, mismo patrón que `/dev/design`): simula
  un rol (dueño, administrador, empleado, supervisor, o empleado y
  supervisor a la vez) para recorrer los shells antes de que exista
  AUTH-002; se guarda en `localStorage`
  (`src/features/auth/devRole.ts`). Ni la página ni la clave de
  `localStorage` quedan en `dist/` (verificado con `pnpm build` + `grep`
  sobre el bundle).
- `StagingBanner` (`src/components/StagingBanner.tsx`, INFRA-022): franja
  "Entorno de prueba…" (`role="status"`) cuando `VITE_APP_ENV=staging`,
  montada una sola vez en `RootLayout` (`router.tsx`) para que la vean
  todos los layouts, portada incluida, sin tocar cada uno por separado.
  Nunca en `production` ni en `local`.
- Tests de Testing Library para `RequireRole` (sin sesión, rol de otra
  vía, sin ningún rol, rol correcto, más de un rol a la vez), `AdminShell`
  (colapso de la sidebar y aparición del tabbar según el ancho, mismo
  criterio de `matchMedia` simulado que P05.3) y `StagingBanner` (los tres
  entornos). E2e nuevo
  (`tests/e2e/protected-route-redirect.spec.ts`): una ruta protegida sin
  sesión termina en `/ingresar` para `/admin`, `/app` y `/sup`.

- Acciones (DS-003): `Button` restyleado (`variant`: `primary`/`ghost`/
  `dark`/`destructive`/`link`; `size`: `sm`/`md`/`mobile`; ícono a la
  izquierda; estado `loading` con spinner, deshabilita y lo informa a
  lectores de pantalla), `IconButton` (34×34) y `Fab` ("Fichar", 46 px,
  elevado -14 px sobre la tabbar).
- Entrada (DS-004): `Input`/`Textarea` restyleados (ícono, `error`,
  variante `mobile`), `Select` restyleado, `Combobox` con búsqueda (sobre
  `command` + `popover`), `Switch`/`Checkbox`/`RadioGroup` restyleados y
  `ToggleRow` (fila de toggle con título y ayuda).
- Selección y fecha/hora (DS-005): `SegmentedControl` (con variante móvil y
  opción crítica en rojo, patrón ARIA `radiogroup`/`radio` con teclado),
  `OptionCard`, `Stepper`, `WeekdayPicker` (`0` = domingo), `TimeInput` y
  `DatePicker`/`MonthPicker` en español con la semana desde el lunes.
- Presentación (DS-006): `Card` restyleado (`CardHeader`, variantes
  `flush` y `hero`), `KpiCard` (`accent`/`ok`/`warn`/`crit`), `EmptyState`
  y `ProgressBar` (`ok`/`warn`).
- Estados (DS-007): `StatusBadge` y el mapa único de estados en
  `src/components/status/` (`07` sección 3 completa, con los derivados
  `uncovered`/`upcoming`/`no_record`/`early_leave` y el sufijo "· n min"),
  más el helper de filas de tabla `crit`/`warn`.
- `/dev/design` (adelanto parcial de DS-016): vidriera de los componentes
  de este paquete con sus variantes y estados, solo en desarrollo
  (`import.meta.env.DEV`, no queda en el build de producción).
- Tests de Testing Library para `Button` (loading), `StatusBadge` (mapeo
  completo y sufijo de minutos), `SegmentedControl` (teclado y ARIA),
  `Stepper` (límites) y `WeekdayPicker` (valor y orden).
- `afterEach(cleanup)` en `src/test/setup.ts`: sin `test.globals` en
  Vitest, `@testing-library/react` no encontraba un `afterEach` global del
  que colgar su limpieza automática entre tests, y el DOM de cada
  `render()` se acumulaba dentro del mismo archivo. No afectaba a los
  tests existentes (uno por archivo) pero rompía cualquier suite con más
  de un `it()`, como las de este paquete.
- Corrección de un bug heredado de DS-002: los componentes shadcn
  (`checkbox`, `switch`, `radio-group`) usaban clases `data-checked:`
  asumiendo un atributo booleano que Radix nunca agrega (la versión
  instalada usa `data-state="checked"`), así que el estado marcado nunca
  se veía. Se corrigió a `data-[state=checked]:` en los tres, más
  `OptionCard`.
- Tokens nuevos en `tokens.css`: `--r-xs` (radio de `Checkbox`),
  `--primary-200`, `--sh-hero` y `--ring-soft` (ver `docs/design-system.md`
  para el detalle de cada uno).
- Proyecto de Cloudflare Pages `extendiendoservicios-app` (cuenta
  `extserviciosapp@gmail.com`, sin proyecto de Git conectado: el build lo
  hace GitHub Actions) y bucket R2 privado `es-backups` (clase Standard, sin
  acceso público, con las reglas de ciclo de vida `retencion-diaria` —30
  días, prefijo `diarios/`— y `retencion-mensual` —370 días, prefijo
  `mensuales/`—), creados con `wrangler` (INFRA-012, INFRA-020).
- `scripts/backup-to-r2.sh`: `pg_dump --format=custom` de `App` → cifrado
  simétrico con `gpg` (AES256, `BACKUP_PASSPHRASE`) → subida a R2 por su API
  S3, con el prefijo de retención (`diarios/`/`mensuales/`) según el día.
  Instala un cliente de PostgreSQL 17 desde el repositorio oficial (PGDG) si
  el runner no lo trae, porque los proyectos de Supabase corren Postgres
  17.6. El volcado sin cifrar nunca se sube ni queda en disco más que en un
  directorio temporal que se borra siempre (`trap`). Lo reutilizan
  `.github/workflows/backup.yml` (cron diario 03:00 Argentina, más
  `workflow_dispatch`, detrás del interruptor `BACKUP_ENABLED`) y el volcado
  previo obligatorio de `deploy-production.yml` antes de cualquier
  migración en producción (ADR-015), al que se le agregó el secreto
  `CLOUDFLARE_ACCOUNT_ID` que le faltaba para poder armar el endpoint de R2
  (INFRA-018).
- `scripts/restore-from-r2.sh`: baja un respaldo de R2, lo descifra y lo
  restaura con `pg_restore --clean --if-exists` **solo en `App_dev`** (nunca
  lee ninguna variable de producción); exige el argumento de confirmación
  `restaurar-app-dev` y, si la terminal es interactiva, una segunda
  confirmación escrita. Paso a paso y advertencias en `docs/deployment.md`;
  la restauración real sobre un proyecto remoto queda para P03.7 (TEST-024).
- `public/_headers`: `Strict-Transport-Security`, `X-Content-Type-Options`,
  `Referrer-Policy`, `X-Frame-Options`, `Permissions-Policy` (solo
  geolocalización propia, el resto de las funciones sensibles en cero) y
  `Content-Security-Policy` con `connect-src`/`img-src` acotados a los dos
  proyectos de Supabase, la ingesta de Sentry (región UE), Nominatim y los
  tiles de OpenStreetMap (`03` sección 3.6, ADR-016, ADR-017). `style-src
'self' 'unsafe-inline'`: comprobado con Playwright contra un build real
  que sonner (`Toaster`) necesita `'unsafe-inline'` para su hoja de estilos
  inyectada por `document.createElement('style')`, mientras que el
  posicionamiento de Radix/Floating UI no lo necesita (usa CSSOM, no el
  atributo `style`). `deploy-staging.yml` ahora inserta
  `X-Robots-Tag: noindex` dentro del mismo bloque `/*` de `dist/_headers` en
  vez de sobrescribirlo (INFRA-018, INFRA-022).
- `.github/workflows/ci.yml`: un solo job (`CI`, nombre estable para la
  futura protección de ramas) en cada Pull Request a `develop` o `main` con
  `pnpm install --frozen-lockfile`, lint, typecheck, `format:check`, test,
  build y Playwright (solo `chromium`, contra el build local; navegadores
  instalados en el runner en cada corrida). Los pasos de `db:types --check`
  y pgTAP quedan escritos pero condicionados a que exista al menos una
  migración o un test de base (`supabase/migrations/`, `supabase/tests/`):
  se saltean con un mensaje explícito mientras F4 no los agregue (INFRA-015).
- `.github/workflows/deploy-staging.yml` (push a `develop`) y
  `.github/workflows/deploy-production.yml` (push a `main`, con el
  environment `production` y revisor Mike): `db push` y `functions deploy`
  de `admin-users` condicionados igual que en CI; build con las variables
  del entorno correspondiente; despliegue a Cloudflare Pages con
  `pnpm exec wrangler pages deploy`; smoke test de Playwright contra la URL
  publicada. Producción exige además un volcado previo de `App` a R2
  (ADR-015) que falla a propósito si `scripts/backup-to-r2.sh` no existe
  todavía (pendiente de P03.4), y no crea la etiqueta de versión (la crea
  el orquestador). Ninguno de los dos hace nada remoto todavía: ambos
  workflows completos quedan detrás de las variables de repositorio
  `STAGING_DEPLOY_ENABLED`/`PRODUCTION_DEPLOY_ENABLED` (INFRA-016,
  INFRA-017).
- `@sentry/react` inicializado en `src/lib/sentry.ts`, llamado desde
  `main.tsx`: no hace nada sin `VITE_SENTRY_DSN` (test en
  `src/lib/sentry.test.ts`); con DSN, `environment` = `VITE_APP_ENV`,
  `release` = la versión de `package.json`, `sendDefaultPii: false`, sin
  Session Replay ni tracing. `vite.config.ts` agrega `@sentry/vite-plugin`
  solo si hay `SENTRY_AUTH_TOKEN`: sube los source maps a la región UE de
  Sentry (`url: 'https://de.sentry.io/'`, organización
  `extendiendo-servicios`) y los borra de `dist/` en el mismo paso del
  build (`sourcemaps.filesToDeleteAfterUpload`, verificado incluso cuando
  la subida falla); una falla al subir no bloquea el build
  (`errorHandler`). Sin el token, no se generan `.map` en absoluto
  (INFRA-021).
- `public/robots.txt` con `Disallow: /` en los tres entornos: la
  aplicación es una herramienta interna con login, no un sitio público
  (recomendación justificada en el reporte del encargo, no una decisión
  cerrada). `deploy-staging.yml` además agrega la cabecera
  `X-Robots-Tag: noindex` generando `dist/_headers` en el propio build
  (INFRA-022).
- `packageManager` fijado en `package.json` (`pnpm@12.4.2`) para que
  `corepack enable` resuelva la misma versión de pnpm en cualquier
  máquina y en los tres workflows nuevos, sin repetirla a mano.
- `docs/deployment.md` (primera versión, DOC-003): los cinco workflows,
  qué dispara cada uno, los interruptores de despliegue, la aprobación
  manual de producción, el rollback (`03` sección 16) y los secretos que
  usa cada workflow.
- `docs/environments.md`: nota sobre `VITE_SUPABASE_URL`,
  `VITE_SUPABASE_ANON_KEY` y `VITE_SENTRY_DSN` como secretos de GitHub
  (no solo variables de Pages), porque el build lo hace GitHub Actions y
  no el build integrado de Cloudflare Pages.

- `App_dev` vinculado (`supabase link --project-ref anesttvrnpsaaaxaquce`);
  `supabase/config.toml` con `project_id` significativo y `major_version = 17`
  verificado contra los proyectos remotos (INFRA-010).
- Configuración de Auth versionada en `supabase/config.toml`: sin registro
  público, contraseña mínima de 8 caracteres, JWT de 1 hora, sesión
  persistente sin expiración por tiempo ni por inactividad, `site_url` y
  URLs de redirección de `App_dev`, y un bloque `[remotes.produccion.auth]`
  con los valores de `App` listo para cuando Mike decida aplicarlo
  (INFRA-011). Aplicado hoy solo en `App_dev` con `supabase config push`.
- `.github/workflows/keepalive.yml`: consulta semanal (`select 1`, más
  `workflow_dispatch`) a `App_dev` por el Session pooler, para evitar la
  pausa por inactividad del plan sin cargo (INFRA-019).
- `docs/environments.md`: entornos, cuentas con sus refs de proyecto, tabla
  de variables y secretos, cómo vincula cada desarrollador y los comandos
  preparados para que Mike cargue los secretos de GitHub (INFRA-023).
- `wrangler` como dependencia de desarrollo (`pnpm exec wrangler`), con los
  scripts de instalación de `esbuild` y `workerd` habilitados en
  `pnpm-workspace.yaml` (los únicos que necesita para funcionar).
- Tokens del design system en `src/styles/tokens.css` (color, foco, radios,
  sombras y contenedores de `07_Design_System.md` sección 1), mapeados a las
  variables que espera shadcn/ui y a la paleta de Tailwind CSS 4 (`@theme`,
  ADR-021), con breakpoints `sm` 480, `md` 768, `lg` 1024, `xl` 1280
  (DS-001).
- Tailwind CSS 4 con `@tailwindcss/vite`, y Inter self-hosted en
  `public/fonts/` (pesos 400/500/600/700, subset latin,
  `font-display: swap`, sin Google Fonts en runtime) (DS-001).
- shadcn/ui sobre Radix, con `components.json` y los componentes base
  (button, input, select, dialog, sheet, table, tabs, badge, alert, field
  —reemplazo de `form`—, calendar, popover, command, avatar, skeleton,
  sonner, tooltip, switch, checkbox, radio-group) en `src/components/ui/`,
  conectados a los tokens (DS-002).
- Utilidades de formato de fecha, hora y duración en español de Argentina,
  con zona fija `America/Argentina/Buenos_Aires` (`src/lib/format.ts`,
  ADR-019, DS-017).
- `docs/design-system.md` (DOC-005, en curso).
- `DataTable` sobre TanStack Table 8 (`src/components/DataTable.tsx`,
  DS-008): encabezado y celdas de `07` sección 2.3, variante `compact`,
  ordenamiento por columna, paginación por rango controlada desde afuera
  (`pagination`/`onPaginationChange`/`pageCount`/`rowCount`), filas
  `crit`/`warn` con el helper de `src/components/status`, estado de carga
  con `Skeleton` y estado vacío con `EmptyState`. Por debajo de 1024 px
  (`05` sección 7) se renderiza como una lista de `RowCard`, con
  `meta.card`/`meta.cardLabel` por columna definiendo qué muestra la
  tarjeta — ver `useMediaQuery` (`src/hooks/useMediaQuery.ts`), nuevo.
  `ui/table.tsx` restyleado (encabezado `#FAFBFC`, mayúsculas 10 px,
  celdas 12 px).
- `Avatar` (`src/components/Avatar.tsx`) de 28 px con foto o iniciales,
  sobre los seis colores fijos del mockup asignados por hash
  determinístico del id (DJB2), y `PersonCell` (nombre 600 + subtítulo
  11 px) (DS-009). `ui/avatar.tsx` restyleado a un único tamaño real
  (`default` 28 px / `compact` 26 px, en vez de los `default`/`sm`/`lg`
  genéricos de shadcn).
- `Alert` restyleado con las variantes `crit`/`warn`/`info` de `07`
  sección 2.3, colores exactos de `.a-crit`/`.a-warn`/`.a-info`
  (`ds.css`); `ConfirmDialog` (`src/components/ConfirmDialog.tsx`),
  diálogo de confirmación con motivo obligatorio (botón de confirmar
  deshabilitado mientras el motivo esté vacío, motivo devuelto recortado
  en `onConfirm`) — reutilizable para cancelar turno, quitar asignación y
  cerrar asignación (SHIFT-011) (DS-010).
- `Timeline` (puntos `pending`/`on`/`ok`/`crit`), `Tabs` restyleado
  (subrayado teal de 2 px, se simplifica a esa única variante — la
  variante "píldora" ya la cubre `SegmentedControl`), `Breadcrumb`
  restyleado (agregado con la CLI de shadcn), `Tooltip` restyleado (fondo
  `--dark`, 11 px, con los tres estados reales de Radix:
  `delayed-open`/`instant-open`/`closed`) (DS-011).
- `TaskList`/`TaskItem` (`src/components/TaskList.tsx`,
  `TaskItem.tsx`, DS-012): casilla de 22 px con los cuatro estados de
  `shift_tasks.status`, variante `done` atenuada, variante "next"
  resaltada (calculada por `TaskList`: la tarea `in_progress`, o si
  ninguna lo está, la primera `pending`), "no realizada" con motivo
  obligatorio (reutiliza `ConfirmDialog`), etiqueta "Opcional" cuando
  `is_required` es falso (P-059), modo solo lectura (sin acciones, sin
  callbacks), objetivo táctil de 44 px en la casilla sin cambiar su
  tamaño visual. No llama a ninguna API: solo avisa por callback.
- `/dev/design` completado con ejemplos realistas de la Base: una
  `DataTable` de "Servicios de hoy" con estados mezclados (incluida una
  fila `crit` — sin registro — y una `warn` — salida anticipada), una
  `TaskList` interactiva y otra solo lectura (checklist de M10), una
  `Timeline` de una asignación, los seis colores de `Avatar`, `Alert` con
  las tres variantes, disparadores de `Toast` y de `ConfirmDialog`, y
  `Tabs`/`Breadcrumb`/`Tooltip`/`Skeleton`. `<Toaster />` montado una sola
  vez en `main.tsx`.
- Tests de Testing Library para `DataTable` (ordenamiento, paginación por
  rango y el cambio a `RowCard` por debajo de 1024 px, simulando
  `window.matchMedia`), `Avatar` (hash estable, fallback a iniciales),
  `ConfirmDialog` (confirmar deshabilitado sin motivo, motivo devuelto
  recortado) y `TaskItem` ("no realizada" exige motivo, solo lectura no
  dispara callbacks, etiqueta "Opcional", atenuado con hora de
  finalización).
- Registro del inicio de sesión en `security_events` (P06.1, AUTH-009,
  P-104): migración `0019_security_events_sign_in.sql` con
  `app.log_sign_in()` (trigger `security definer` sobre
  `after insert on auth.sessions`) y el trigger `trg_log_sign_in`. Se
  confirmó en vivo contra `App_dev`, entre las dos alternativas que
  dejaba abiertas `06_API.md` sección 1, que el trigger sobre
  `auth.sessions` (en vez de una Edge Function `log-sign-in`) es viable:
  el rol de las migraciones puede crearlo, la tabla trae `ip` como
  esperaba el plan, y un login real seguido de un refresco de token
  mostró que cada sesión nueva es un `insert` (dispara el evento una vez
  por inicio de sesión real) mientras que el refresco solo actualiza la
  fila existente (no duplica el evento). Lo central de la tarea: un
  fallo al registrar el evento no puede cortar el login -- `app.
log_sign_in()` envuelve la llamada a `app.log_security_event(...)`
  (0004) en su propio `exception when others`, así que aunque
  `security_events.actor_id` no encuentre la fila de `profiles`
  correspondiente (u ocurra cualquier otro error, presente o futuro), el
  `insert` en `auth.sessions` -- y con él, el login -- se completa
  igual; se deja un `raise warning` en los logs de Postgres para poder
  detectarlo. Probado con pgTAP
  (`supabase/tests/0019_security_events_sign_in.test.sql`, 12
  aserciones: estructura, camino feliz con `ip`/`details.session_id`,
  que un refresco simulado no duplica el evento, camino de fallo sin
  `profile` que no revienta el `insert`, y que la función no se puede
  invocar directamente) y verificado con un login real contra una cuenta
  del seed (`andrea.rios@extendiendoservicios.com`), con la fila de
  prueba y la sesión limpiadas después. Documentado en
  `docs/database.md` (parte de base de datos de DOC-006, ya que
  `docs/security.md` todavía no existe -- llega completo en F6 con las
  pantallas de Auth).
- Autenticación real (P06.2, AUTH-001, AUTH-002, AUTH-008, AUTH-010,
  AUTH-011): cliente de Supabase tipado (`persistSession`,
  `autoRefreshToken`), `AuthProvider`/`useAuth` (sesión, perfil, roles y
  capacidades desde los claims del JWT, `signOut`, `refreshProfile`) y
  `RequireRole` sobre esos claims. `devRole.ts` borrado: `/dev/rol` pasa a
  hacer un login real contra una cuenta del seed y sigue fuera de `dist/`.
- Pantallas comunes de autenticación (P06.3, AUTH-003 a AUTH-007,
  DOC-006): COM-01 Ingreso (logo y teléfono de soporte desde
  `v_public_branding`), COM-02 Recuperar, COM-03 Restablecer, COM-04
  Perfil propio y COM-05 Sin acceso; `/` redirige según sesión y rol, y
  `authErrors.ts` traduce los errores de Auth al español sin delatar qué
  emails tienen cuenta.
- Aviso de actualización de la PWA (RESP-009, adelantado de F17):
  `PwaUpdateProvider` (chequeo cada hora y al volver de segundo plano,
  `SKIP_WAITING` y recarga recién con el worker nuevo activo) y
  `PwaUpdateBanner` en los tres shells. Sin esto, quien tuviera la PWA
  instalada podía quedarse con una versión vieja indefinidamente.
  `workbox-window` 7.4.1 como dependencia directa.
- e2e de autenticación (P06.4, AUTH-012, TEST-003): suite
  `tests/e2e-auth/` contra `App_dev` con su propio config de Playwright
  (`chromium` y `mobile` a 390 px) y el script `pnpm test:e2e:auth`, fuera
  de los workflows de CI y de despliegue. Cubre el ingreso por rol,
  credenciales erróneas con mensaje idéntico exista o no el email,
  recuperación de punta a punta, persistencia de sesión y cuenta
  baneada, con cuentas descartables que se borran al final. Unitario de
  `homePathForRoles` (`src/features/auth/session.test.ts`).

### Corregido

- Revisión de P05.4 (orquestador):
  - Con contenido más alto que la ventana, la cabecera y el tabbar de los
    dos shells se iban con el scroll. En el celular, el botón "Fichar"
    quedaba fuera de la pantalla hasta llegar al final. Ahora scrollea el
    documento: la topbar, la navbar de subpágina y los tabbar son
    `sticky`, y la sidebar es `sticky` con el alto de la ventana y scroll
    propio. `<main>` dejó de ser contenedor de scroll, así que `ActionBar`
    se ancla a la ventana; además ocupa todo el ancho (márgenes negativos
    sobre el `p-4` de `<main>`). El saludo de la raíz sí se va con el
    scroll.
  - `RequireRole`: con un rol que no corresponde a la vía, redirige a la
    vía propia (`homePathForRoles` en `session.ts`) y no a `/sin-acceso`,
    como pide `05` sección 5. `/sin-acceso` queda para quien no tiene
    ningún rol.
  - Sidebar: los `<li>` de cada sección estaban directo dentro de `<nav>`;
    ahora van en un `<ul>`, y cada `<nav>` lleva su nombre ("Operación",
    "Configuración") también expandida.
  - Los nombres de ejemplo del simulador de rol (`devRole.ts`) llegaban a
    `dist/`. Ahora quedan como código muerto en el build.
  - `index.html` declaraba `color-scheme: dark`, heredado de la portada
    provisoria, y `body` no tenía color propio: el texto sin clase salía
    blanco sobre el fondo claro de los shells. Ahora es `light` y `body`
    usa `--text` y `--bg`. La portada define sus propios colores y no
    cambia.
- `ui/button.tsx`: `<Button asChild>` (usado por primera vez en este
  paquete, en `/dev/rol`) rompía siempre con "Slot failed to slot onto its
  children" — `Slot.Root` (Radix) exige exactamente un elemento hijo, y el
  `return` de `Button` le pasaba tres nodos sueltos (ícono/spinner,
  `children`, texto de carga para lectores de pantalla). Se corrigió
  armando un único nodo: con `asChild` es directamente `children`; sin
  `asChild`, los tres de antes dentro de un solo `<>` (a un `<button>` real
  no le importa recibir un Fragment). Test de regresión en
  `button.test.tsx`.
- `ui/dropdown-menu.tsx` (agregado en este paquete): mismo bug de
  `data-open:`/`data-closed:` que el resto de los componentes shadcn del
  repo (ver más abajo) — corregido a `data-[state=open]:`/
  `data-[state=closed]:` en `DropdownMenuContent`, `DropdownMenuSubTrigger`
  y `DropdownMenuSubContent`, antes de que este paquete llegara a usarlo.
- Bug heredado de DS-001/DS-002 (P05.1): `dialog.tsx`, `sheet.tsx`,
  `popover.tsx`, `select.tsx`, `tooltip.tsx`, `tabs.tsx`, `separator.tsx`
  y `command.tsx` usaban clases como `data-open:`, `data-closed:`,
  `data-horizontal:`, `data-active:` o `data-selected:`, asumiendo
  atributos booleanos (`data-open`, presencia) que Radix/cmdk nunca
  agregan: Radix escribe `data-state="open"/"closed"/"active"` y
  `data-orientation="horizontal"/"vertical"` (verificado leyendo el
  código fuente de cada paquete en `node_modules`), y cmdk escribe
  literalmente `data-selected="true"/"false"` (verificado con un test:
  React nunca omite un `data-*` en `false`, lo serializa como texto) —
  en los dos casos la clase nunca podía coincidir. Se corrigió a
  `data-[state=open]:`, `data-[orientation=horizontal]:`,
  `data-[selected=true]:`, etc. en los ocho archivos. `field.tsx` tenía
  el mismo bug en `has-data-checked:`, corregido a
  `has-data-[state=checked]:`.
- Ninguna de esas animaciones de apertura/cierre funcionaba por una
  segunda razón, independiente de la anterior: las clases que las
  implementan (`animate-in`, `fade-in-0`, `zoom-in-95`,
  `slide-in-from-*`, etc.) no existen en Tailwind CSS 4 puro — las trae
  el paquete `tw-animate-css`, no instalado acá (no está en la lista de
  librerías aprobadas del plan, y es una utilidad CSS, no una pieza de
  UI). Se reimplementó el subconjunto que usan esos componentes a mano
  con `@utility` de Tailwind 4 en `src/styles/animations.css` (nuevo),
  leyendo `--tw-duration` (la misma variable que fija la utilidad núcleo
  `duration-*`) con un techo de 150 ms (`07` sección 5) si no se indica
  ninguna. `sheet.tsx` además bajó su `duration-200` a `duration-150`
  para no superar ese máximo. `prefers-reduced-motion` ya estaba cubierto
  de forma global en `globals.css` (P05.1); no hizo falta repetirlo acá.
- `tsconfig.json`: se sacó `compilerOptions.baseUrl` (P05.1 lo había
  agregado; TypeScript 6 lo marca obsoleto). El alias `@/*` lo sigue
  resolviendo `paths` solo (sin `baseUrl`, válido con `moduleResolution`
  `bundler`), y la CLI de shadcn lo sigue encontrando igual — probado en
  este paquete agregando y descartando `breadcrumb` (ahora sí lo
  necesitábamos, para DS-011).
- `/dev/design`: los textos de ejemplo de `KpiCard` usaban términos de
  módulos futuros ("tolerancia", "reemplazo pendiente", "Sin fichar").
  Se reemplazaron por los KPIs reales de la Base (`05_Pantallas_y_Navegacion.md`
  ADM-02): turnos hoy, presentes, próximos (2 h), sin registro, avisos de
  ausencia y demora.
- Revisión visual de cierre de F5 (P05.6, orquestador), a 1440, 1024, 768
  y 390 px:
  - Sidebar colapsada (1024 a 1279 px): cada link medía 16 px de ancho,
    lo mismo que el ícono, y el resaltado del activo era una franja
    angosta. Ahora es un cuadrado de 44 px.
  - Color de borde por defecto en `globals.css`. En Tailwind 4, `border`
    sin color usa el color del texto: el borde de `Sheet` (el menú "Más" y
    el drawer) salía casi negro.
  - `Sheet` a los costados: 452 px desde 768 px y toda la pantalla por
    debajo, como pide `07` sección 2.4 (antes, tres cuartos del ancho y
    como máximo 384 px).
  - Objetivos táctiles de 44 px en móvil (`07`): avatar y "Volver" de
    `MobileShell`, menú de usuario de `AdminShell`, la X de `Sheet` y
    `Dialog` y "Volver al inicio" del 404. Se agranda el área con un
    `::after`, sin cambiar cómo se ven.
  - Textos de shadcn que habían quedado en inglés: "Close" pasa a
    "Cerrar" (`Sheet`, `Dialog`) y `CommandDialog` pasa a "Buscar".
  - `/dev/design`: el ejemplo de tres columnas de `Field` volvía a usar
    "Tolerancia (min)", un término de módulos futuros (P-068). Ahora
    muestra "Inicio / Fin / Dotación", los campos de ADM-07.
  - `/dev/rol`: la opción elegida usaba `bg-primary-050`, una clase que
    no existe; pasa a `bg-primary-50`.
- `vite.config.ts`: los source maps se generan con `sourcemap: 'hidden'`.
  El JS publicado ya no apunta a un `.map` que se borra después de
  subirlo a Sentry (Sentry los asocia por debug ID).

### Quitado

- `next-themes`: solo lo usaba `sonner.tsx` para leer el tema del
  sistema operativo/navegador. La Base es solo modo claro (P-118): se
  saca la dependencia y se fija `theme="light"` en el `Toaster`.
- `public/CNAME` y `public/.nojekyll`: restos del despliegue estático de
  GitHub Pages, que Vite copiaba a `dist/`. Cloudflare Pages no los usa
  (INFRA-013, P03.6).

### Dependencias

- Agregado `@tanstack/react-table` `8.21.3` (publicado el 14 de abril de 2025) para `DataTable` (DS-008). ADR-021 pedía probar primero la mayor
  estable (9): se instaló `9.2.4` (28 de agosto de 2026) y se descartó —
  su API pública principal (`useTable` + `tableFeatures`, por _slots_) es
  incompatible con el patrón `useReactTable`/`ColumnDef`/`flexRender` que
  usan shadcn/ui y prácticamente todo el ecosistema; la única forma de
  recuperar esa API en la 9 es `@tanstack/react-table/legacy`, una capa
  de compatibilidad que la propia librería marca `@deprecated` en cada
  export ("compatibility layer for migrating from v8", no pensada para
  código nuevo). Se usó la cláusula de excepción de ADR-021 ("si resulta
  incompatible con los componentes de shadcn/ui, 8") y se instaló la 8.
- Quitado `next-themes` `0.4.6` (ver "Quitado" arriba).

## [0.1.0] - 2026-09-18

Repositorio base: scaffold del proyecto, herramientas de calidad y documentación
inicial (F2 · INFRA-001 a INFRA-009, DOC-001, DOC-002).

### Agregado

- Proyecto Vite + React 19 + TypeScript 6.0 estricto + React Router 7 en modo
  SPA, con alias `@/` (INFRA-002).
- ESLint 9 (typescript-eslint, react-hooks, jsx-a11y), Prettier y EditorConfig
  (INFRA-003).
- Vitest + Testing Library + jsdom, con un test de humo (INFRA-004).
- Playwright con proyectos chromium, webkit y mobile a 390 px (INFRA-005).
- Husky + lint-staged: en cada commit corren ESLint (`--fix`) y Prettier sobre
  los archivos en stage, y `pnpm typecheck` sobre todo el proyecto
  (INFRA-006).
- `supabase init`, `.env.example` y los scripts `db:push`, `db:types`,
  `db:test` (INFRA-007).
- Estructura de carpetas de `03_Plan_Maestro_Tecnico.md` sección 3.4, con un
  `README.md` en cada carpeta clave (INFRA-008).
- Página "en construcción" en `src/pages/common/` como shell mínimo del
  frontend, reemplazando la portada estática anterior de GitHub Pages.
- Plantilla de Pull Request (`.github/PULL_REQUEST_TEMPLATE.md`) con las
  secciones qué, cómo probar, tarea del backlog y migraciones incluidas
  (INFRA-009).
- Este `CHANGELOG.md` (INFRA-009).
- `README.md` raíz reescrito: qué es la plataforma, estado actual, cómo
  instalar y correr el proyecto, scripts disponibles y flujo de ramas
  (DOC-001).
- `docs/architecture.md` con la arquitectura y el stack del Plan Maestro
  (sección 1 y 2), y copia de los ADR (`ADR-001` a `ADR-021`) en `docs/adr/`
  (DOC-002).
- `.gitattributes` que fija los finales de línea en LF (`text=auto eol=lf`),
  para que `pnpm format:check` no falle en Windows después de un `clone` o un
  `checkout` (INFRA-006).

### Corregido

- Se fijó `prettier` en `3.9.6` (en vez de `3.9.8`, publicada menos de un día
  antes) y se eliminó la excepción `minimumReleaseAgeExclude` que saltaba la
  protección de pnpm contra versiones recién publicadas.
- Se formateó todo el repositorio con Prettier (`README.md`,
  `src/pages/common/ConstructionPage.css`, `tests/e2e/construction-page.spec.ts`)
  y se agregaron los scripts `format` y `format:check`.

[0.1.0]: https://github.com/extendiendoservicios/extendiendoservicios-app/releases/tag/0.1.0
