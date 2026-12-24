# Base de datos

Fuente: `04_Modelo_de_Datos.md` (`Docs/Plan_Maestro/` fuera de este repo), completo. Este
archivo resume lo que ya está aplicado en `App_dev` y cómo trabajar sobre `supabase/`; el modelo
completo (todas las tablas, RLS, vistas, RPC) sigue siendo la fuente de verdad y se cita por
sección. Se actualiza en el mismo PR que agregue o cambie algo de lo que describe (crece
paquete a paquete, F4 en adelante).

## Motor y entornos

Postgres 17 (`17.6.1.166` verificado en `App` y `App_dev`, ADR-021) en dos proyectos Supabase de
la organización `bpcfjqvpdfmepiohltbz`: `App` (producción, ref `fysuppdadwvabrjpnnoh`) y
`App_dev` (desarrollo y staging, ref `anesttvrnpsaaaxaquce`). Sin Supabase local (ADR-014): las
migraciones se escriben y se aplican contra `App_dev` con `pnpm db:push`; Docker se prende solo
como herramienta para correr pgTAP y los tests de la Edge Function (ADR-023). Detalle de cuentas
y variables en `docs/environments.md`.

## Diagrama de entidades (04 sección 1)

Reproducido de `04_Modelo_de_Datos.md` sección 1 (DOC-004, P04.6): mismo diagrama, no se
duplica ni se actualiza por separado -- si el modelo cambia una relación, este bloque se copia de
nuevo desde ahí en el mismo PR.

```mermaid
erDiagram
    auth_users ||--|| profiles : "mismo id"
    profiles ||--o{ user_roles : tiene
    profiles ||--o{ admin_capabilities : "si es administrador"
    profiles ||--o| employees : "datos laborales"
    employees ||--o{ employee_client_permissions : habilitado_en
    employees ||--o{ employee_availability : declara
    employees ||--o{ employee_leaves : tiene
    clients ||--o{ client_contacts : tiene
    clients ||--o{ sites : tiene
    clients ||--o{ employee_client_permissions : habilita
    clients ||--o{ services : contrata
    sites ||--o{ services : recibe
    clients ||--o{ checklist_templates : define
    sites o|--o{ checklist_templates : "ajusta (opcional)"
    checklist_templates ||--o{ checklist_template_items : contiene
    services ||--o{ shifts : genera
    sites ||--o{ shifts : ubica
    shifts ||--o{ assignments : dota
    employees ||--o{ assignments : cumple
    shifts ||--o{ shift_tasks : "checklist copiado"
    assignments ||--o{ attendance_records : "inicio y fin"
    assignments ||--o{ attendance_notices : "demora o ausencia"
    shifts ||--o{ supervisions : supervisado_por
    employees ||--o{ supervisions : supervisa
    supervisions ||--o{ supervision_attendance : "inicio y fin"
    supervisions ||--o{ ratings : produce
    assignments ||--o{ ratings : "califica a"
    rating_criteria }o--|| company_settings : "guía vigente"
    holidays }o--|| company_settings : calendario
    profiles ||--o{ security_events : actor
```

## Convenciones (04 sección 0)

| Convención     | Regla                                                                                                                                                                                                                                                                                                                                                         |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Esquemas       | `public` para las tablas y vistas de negocio; `app` para funciones auxiliares de permisos, trazabilidad y utilidades. Nunca al revés.                                                                                                                                                                                                                         |
| Nombres        | Identificadores en inglés, `snake_case`, tablas en plural. Las etiquetas que ve el usuario van en español con voseo.                                                                                                                                                                                                                                          |
| Claves         | `id uuid default gen_random_uuid()` en todas las tablas, salvo `profiles` (mismo `id` que `auth.users`) y `company_settings` (fila única).                                                                                                                                                                                                                    |
| Trazabilidad   | `created_at timestamptz default now()`, `updated_at timestamptz` (mantenido por el trigger `app.set_updated_at`), `created_by uuid`, `updated_by uuid` en toda tabla de negocio.                                                                                                                                                                              |
| Baja lógica    | `deleted_at timestamptz null` en los maestros. Nada se borra físicamente; las políticas RLS de roles no administrativos filtran `deleted_at is null`.                                                                                                                                                                                                         |
| Fechas y horas | Instantes en `timestamptz` (UTC en disco). Fechas de calendario en `date`, franjas en `time`, interpretadas siempre en `America/Argentina/Buenos_Aires` (única zona del sistema, ADR-019) con `app.local_ts(date, time)`. La hora de cada registro la pone `now()` dentro de la función SQL, nunca el reloj del cliente. Sin turnos que crucen la medianoche. |
| Estados        | Enumeraciones de Postgres (sección siguiente). Las transiciones válidas se verifican dentro de las funciones RPC. Los estados derivados ("sin cubrir", "sin registro", "próximo", "salida anticipada") se calculan en vistas y no se persisten.                                                                                                               |
| Coordenadas    | `latitude`/`longitude numeric(9,6)`, `accuracy_m numeric(7,1)`. Sin PostGIS: no hay cálculos geográficos en la Base.                                                                                                                                                                                                                                          |
| Acceso         | Todo acceso del frontend pasa por PostgREST con RLS. Las operaciones con reglas usan funciones `security definer` que verifican rol y capacidad adentro, con `search_path` fijo. Nunca `service_role` en el navegador.                                                                                                                                        |

## Esquema `app`

Funciones auxiliares de permisos, trazabilidad y utilidades (04 sección 5). No contiene tablas.

De `0001_extensions_and_schema_app.sql` (DB-001):

| Función                          | Firma                                          | Uso                                                                                                                                                                                                                                                                                                                                                                                                        |
| -------------------------------- | ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.set_updated_at()`           | `() returns trigger`                           | Trigger `before update`: fija `updated_at = now()`. Se agrega en cada tabla de negocio con esa columna, desde `0003` en adelante.                                                                                                                                                                                                                                                                          |
| `app.local_ts(p_date, p_time)`   | `(date, time) returns timestamptz` `immutable` | Instante UTC de una fecha y hora locales de Argentina. Base de las columnas generadas `starts_at`/`ends_at` de `shifts` (04 sección 2.3, migración `0007`). Inmutable porque la zona no tiene horario de verano desde 2009 (ADR-019): el desplazamiento (`-03:00`) es constante todo el año, se verificó con una fecha de enero y una de julio (`supabase/tests/0001_extensions_and_schema_app.test.sql`). |
| `app.valid_weekdays(p_weekdays)` | `(smallint[]) returns boolean` `immutable`     | Verdadero si el arreglo no es nulo, tiene al menos un valor, todos entre 0 (domingo) y 6 (sábado), sin repetidos. Usada por el check de `services.weekdays` (04 sección 2.3, migración `0007`, todavía no escrita).                                                                                                                                                                                        |

De `0003_profiles_roles_capabilities.sql` (DB-003, DB-004, DB-005; todas con
`set search_path = public, app, pg_temp`, como exige `03_Plan_Maestro_Tecnico.md` sección 15):

| Función                                | Firma                                               | Uso                                                                                                                                     |
| -------------------------------------- | --------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `app.jwt_roles()`                      | `() returns app_role[]` `stable`                    | Roles de la sesión actual (claim `roles` del JWT, sección 7.1). Arreglo vacío si no hay ninguno.                                        |
| `app.jwt_capabilities()`               | `() returns text[]` `stable`                        | Capacidades de la sesión actual (claim `capabilities`, solo se completa para `admin`). Arreglo vacío si no hay ninguna.                 |
| `app.has_role(p_role)`                 | `(app_role) returns boolean` `stable`               | True si la sesión tiene ese rol.                                                                                                        |
| `app.is_admin()`                       | `() returns boolean` `stable`                       | True si la sesión es `owner` o `admin`.                                                                                                 |
| `app.has_capability(p_capability)`     | `(admin_capability) returns boolean` `stable`       | True para `owner` siempre; para `admin`, si la capacidad está en el JWT.                                                                |
| `app.require_role(variadic p_roles)`   | `(app_role[]) returns void` `stable`                | Corta con `FORBIDDEN` si la sesión no tiene ninguno de los roles indicados.                                                             |
| `app.require_admin()`                  | `() returns void` `stable`                          | Corta con `FORBIDDEN` si la sesión no es `owner` ni `admin`.                                                                            |
| `app.require_capability(p_capability)` | `(admin_capability) returns void` `stable`          | Corta con `FORBIDDEN` si la sesión no tiene la capacidad indicada.                                                                      |
| `app.handle_new_user()`                | `() returns trigger` `security definer`             | Trigger `after insert on auth.users`: crea la fila de `profiles` (nombre y apellido desde `raw_user_meta_data`; si faltan, queda `''`). |
| `app.prevent_last_owner_removal()`     | `() returns trigger`                                | Trigger `before delete or update on user_roles`: rechaza (`LAST_OWNER`) quitar el rol `owner` a la última persona que lo tiene.         |
| `app.custom_access_token_hook(event)`  | `(jsonb) returns jsonb` `stable` `security definer` | Hook de Auth (sección siguiente).                                                                                                       |

De `0004_company_holidays_security_events.sql` (DB-006):

| Función                                                                             | Firma                                                                                       | Uso                                                                                                                                                                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.log_security_event(p_event_type, p_actor_id, p_target_id?, p_details?, p_ip?)` | `(security_event_type, uuid, uuid, jsonb, inet) returns security_events` `security definer` | Inserta una fila en `security_events` y la devuelve (04 sección 5). Uso interno: solo la llaman funciones `security definer` del sistema (dueñas: `postgres`, igual que la función); no es una RPC de la sección 9, así que se le revocó el `execute` que Postgres concede a `public` por defecto -- verificado en `App_dev` que `authenticated` recibe `permission denied for function log_security_event` (`42501`). |

De `0007_services_shifts_assignments.sql` (DB-009):

| Función                        | Firma                                                | Uso                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.sync_assignment_window()` | `() returns trigger`                                 | Trigger: mantiene `assignments.shift_date`/`"window"` (rango `[)` en UTC de la franja efectiva). `before insert or update of shift_id, start_time, end_time on assignments` recalcula la fila propia; `after update of shift_date, start_time, end_time on shifts` recalcula las asignaciones vigentes del turno (04 sección 2.3, P-053). |
| `app.current_employee_id()`    | `() returns uuid` `stable` `security definer`        | `auth.uid()` si la sesión tiene fila en `employees` (cualquiera sea su `status`), `null` si no. `security definer` porque `employees` ya tiene RLS habilitada y la función se evalúa dentro de políticas de otras tablas desde `0012`.                                                                                                    |
| `app.shares_shift(p_shift_id)` | `(uuid) returns boolean` `stable` `security definer` | True si la sesión tiene una asignación vigente (`removed_at is null`) en ese turno (P-103, "ver compañeros").                                                                                                                                                                                                                             |

De `0010_supervisions_ratings.sql` (DB-012):

| Función                            | Firma                                                | Uso                                                                                                                             |
| ---------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| `app.supervises_shift(p_shift_id)` | `(uuid) returns boolean` `stable` `security definer` | True si la sesión tiene una supervisión no cancelada sobre ese turno. Pendiente desde `0007` porque dependía de `supervisions`. |

Con esto queda completa la sección 5 del modelo (todas las funciones auxiliares de `app` ya
existen).

De `0011_views.sql` (DB-013), auxiliar nuevo -- no está en la lista de la sección 5 del modelo,
se agrega para las columnas derivadas de las vistas que necesitan "hoy" en Argentina:

| Función       | Firma                      | Uso                                                                                                                                             |
| ------------- | -------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.today()` | `() returns date` `stable` | Fecha de hoy en `America/Argentina/Buenos_Aires` (ADR-019). Usada por `v_employees` (licencia vigente) y `v_my_day` (ventana de 7 días, P-093). |

Además, `0001` agrega la extensión `btree_gist` (esquema `extensions`), que usan las
restricciones de exclusión de `employee_leaves` (`0006`) y `assignments` (`0007`).

## Personas y acceso (04 sección 2.1, migración `0003`)

`profiles` (una fila por persona con usuario; `id` = `auth.users.id`, la crea
`app.handle_new_user()`), `user_roles` (roles por persona, PK `(profile_id, role)`, ADR-007) y
`admin_capabilities` (capacidades por administrador, PK `(profile_id, capability)`, ADR-006). El
owner tiene todas las capacidades implícitamente y no aparece en esta tabla. La regla "siempre
queda al menos un owner" la aplica el trigger `app.prevent_last_owner_removal()` (código de error
`LAST_OWNER`, antes de borrar o actualizar la última fila `owner` de `user_roles`).

**RLS habilitada, todavía sin políticas.** Las tres tablas nacen con
`alter table ... enable row level security` en la misma migración que las crea, aunque las
políticas de la sección 7.2 llegan recién en `0012_rls_policies.sql` (DB-014). Esto no es
opcional: se verificó en `App_dev` que el ACL por defecto del esquema `public` ya concede
`select/insert/update/delete` a `anon` y a `authenticated` en cuanto `postgres` crea una tabla
ahí (`select * from pg_default_acl where defaclnamespace = 'public'::regnamespace`), así que sin
`enable row level security` inmediato cualquier tabla nueva quedaría expuesta por PostgREST desde
el momento en que la migración se aplica y hasta que 0012 agregue las políticas -- inaceptable
porque `App_dev` también sirve de staging. **Toda migración de acá en adelante que cree una tabla
tiene que habilitar RLS en el mismo archivo**, aunque sus políticas lleguen después. Mientras no
hay políticas, el acceso queda denegado a todos salvo el dueño de la tabla y los roles con el
atributo `bypassrls` (`postgres`, `service_role`; se comprobó con
`select rolname, rolbypassrls from pg_roles` que ni `authenticated`/`anon` ni
`supabase_auth_admin` lo tienen).

`authenticated` tiene `usage` sobre el esquema `app` desde esta migración (antes no tenía ni eso,
verificado con `has_schema_privilege`): sin ese grant de esquema, ninguna política RLS que use
`app.has_role(...)` (o cualquier otra función auxiliar) podría evaluarse desde una sesión
autenticada en `0012`, sin importar el `execute` de la función en sí (Postgres ya concede
`execute` a `public` -- y por lo tanto a `anon`/`authenticated` -- al crear una función nueva,
salvo que se revoque explícitamente). No se le da a `anon`, que no participa de ninguna política
basada en rol (sección 7.2: "anon solo `v_public_branding`").

## Hook de Auth: `app.custom_access_token_hook` (04 sección 7.1, DB-004; endurecido en 0016)

Agrega los claims `roles` (siempre) y `capabilities` (solo si el rol `admin` está entre los
roles de la persona) a cada JWT, leyendo `user_roles`/`admin_capabilities`. **Desde
`0016_hardening.sql`**, antes de leer esas tablas verifica que exista una fila en `profiles` con
`is_active = true` y `deleted_at is null` para ese `user_id`; si no (inactivo, dado de baja, o
-- caso defensivo -- la fila de `profiles` todavía no existe), arma `roles`/`capabilities` vacíos
sin lanzar excepción: el hook nunca corta el login del sistema entero, solo le deja a esa persona
un JWT sin ningún rol (`RequireRole` y las políticas RLS la mandan a COM-05 "sin acceso"). Antes
de esa migración, una persona desactivada seguía recibiendo roles en cualquier JWT que se le
emitiera hasta que se le revocaran las sesiones aparte. Habilitado en
`supabase/config.toml` (`[auth.hook.custom_access_token]`, `uri =
"pg-functions://postgres/app/custom_access_token_hook"`) y aplicado a `App_dev` con
`pnpm exec supabase config push` (`docs/environments.md` tiene el detalle de cuentas y el
comando para que Mike lo aplique a `App` cuando corresponda).

Sigue el patrón oficial de Supabase para el "Custom Access Token Hook"
(<https://supabase.com/docs/guides/auth/auth-hooks/custom-access-token-hook>): firma
`(event jsonb) returns jsonb` que devuelve el mismo `event` con `claims` modificado
(`jsonb_set`), y los grants que solo permiten invocarlo a `supabase_auth_admin`:

```sql
grant usage on schema app to supabase_auth_admin;
grant execute on function app.custom_access_token_hook(jsonb) to supabase_auth_admin;
revoke execute on function app.custom_access_token_hook(jsonb) from public, anon, authenticated;
```

Verificado en `App_dev`: `authenticated` recibe `permission denied for function
custom_access_token_hook` (`42501`) al intentar llamarlo.

**Diferencia deliberada con el ejemplo oficial:** la documentación de Supabase no marca su
función de ejemplo `security definer` y en cambio le da a `supabase_auth_admin` acceso directo a
la tabla que consulta. Acá no alcanza, porque esta base habilita RLS en cuanto crea cada tabla
(sección anterior) y `supabase_auth_admin` **no** tiene el atributo `bypassrls` (verificado con
`select rolbypassrls from pg_roles`; sí lo tienen `postgres` y `service_role`). Por eso
`app.custom_access_token_hook` es `security definer`: corre con los permisos de quien aplicó la
migración, sin pasar por RLS, y no hace falta darle a `supabase_auth_admin` acceso directo a
`user_roles`/`admin_capabilities`.

## Configuración y seguridad (04 sección 2.6, migración `0004`)

`company_settings` (singleton, `id smallint primary key check (id = 1)`: nombre, logo -- bucket
`branding` --, teléfono de soporte, texto de consentimiento de ubicación, `updated_by`/
`updated_at`; sin `created_at`/`created_by`, mismo criterio que `admin_capabilities` en `0003` --
`updated_at` nace `not null default now()` en vez de en null, porque es el único rastro temporal
de la fila). La fila la crea el seed (`DB-019`/`DB-020`), no esta migración: `App_dev` queda con
la tabla vacía hasta ese paquete (probado con el chequeo de RLS sin políticas).

`holidays` (`id`, `holiday_date unique`, `name`, traza + `deleted_at`; ni `holiday_date` ni
`name` se anotaron `not null` porque el modelo tampoco lo hace para esta tabla, a diferencia de
otras fechas del sistema como `shifts.shift_date`). `generate_shifts` (`0013`) la va a usar para
no crear turnos de servicios con `works_on_holidays = false`.

`security_events` (`id`, `event_type not null`, `actor_id`/`target_id` -- ambos referencian
`profiles.id`, igual criterio que `user_roles.granted_by` en `0003`: el nombre ya dice que
apuntan a una persona --, `details jsonb`, `ip inet`, `created_at`). Tabla de solo inserción: sin
`updated_at`/`updated_by`/`deleted_at`. Índices de 04 sección 8: `(created_at desc)` y
`(actor_id)`. Se escribe únicamente a través de `app.log_security_event(...)` (sección anterior),
desde funciones `security definer` del sistema o desde la Edge Function `admin-users` (conexión
`service_role`, que hace `insert` directo porque `bypassrls` la exime de RLS sin pasar por esta
función).

Las tres tablas nacen con RLS habilitada y sin políticas (llegan en `0012`, DB-014).

### Registro del inicio de sesión (04 sección 2.6, P-104; migración `0019`, AUTH-009)

`app.log_sign_in()`: trigger `after insert on auth.sessions` que inserta un evento `sign_in` en
`security_events` en cada inicio de sesión real (`04` sección 2.6, P-104). `06_API.md` sección 1
dejaba la vía PROPUESTA entre dos alternativas (trigger sobre `auth.sessions` o Edge Function
`log-sign-in`); se confirmó el trigger con evidencia en vivo contra `App_dev`:

- El rol con el que corren las migraciones puede crear el trigger (probado con `create trigger`
  dentro de una transacción con `rollback`).
- Columnas reales de `auth.sessions` en esta versión de GoTrue (Postgres 17.6.1.166):
  `id`, `user_id`, `created_at`, `updated_at`, `factor_id`, `aal`, `not_after`, `refreshed_at`,
  `user_agent`, `ip`, `tag`, `oauth_client_id`, `refresh_token_hmac_key`,
  `refresh_token_counter`, `scopes`. El evento guarda `actor_id` (`user_id`), `ip` y, en
  `details`, el `session_id` y el `user_agent`.
- `auth.sessions` es la tabla correcta: un login real (`grant_type=password`) contra una cuenta
  del seed creó una fila nueva; un refresco posterior del token (`grant_type=refresh_token`) de
  esa misma sesión actualizó la fila existente (mismo `id`) en vez de crear una nueva. Un trigger
  `after insert` dispara entonces una vez por sesión real (una por dispositivo/pestaña), no en
  cada refresco automático del cliente (`autoRefreshToken`). La Admin API (creación de usuario,
  reseteo de contraseña, cierre de sesión) no inserta filas en `auth.sessions`, así que la Edge
  Function `admin-users` (F7) no va a disparar `sign_in` espurios.

**Lo central de la tarea: un fallo al registrar el evento no puede cortar el login.**
`security_events.actor_id` referencia `profiles(id)` sin `on delete`/`on update` especial: si esa
fila no existiera todavía cuando se crea la sesión (no debería pasar -- `app.handle_new_user()`
crea `profiles` en la misma transacción del alta en `auth.users`, y toda alta pasa por la Edge
Function `admin-users` o `scripts/seed-dev.ts` -- pero "no debería" no es "no puede"), la llamada
a `app.log_security_event(...)` cortaría por violación de clave foránea. Por eso
`app.log_sign_in()` envuelve esa llamada en su propio bloque `exception when others`: cualquier
error se atrapa ahí, se deja un `raise warning` en los logs de Postgres (mensaje
`app.log_sign_in: ...`) y la función igual devuelve `new`, así el `insert` original en
`auth.sessions` -- y con él, todo el login -- se completa sin enterarse de que el registro del
evento falló. Probado en vivo (transacción con `rollback`, sin dejar rastro): con un `user_id`
sin `profiles` correspondiente, el `insert` en `auth.sessions` vive igual y `security_events`
queda en cero filas para ese actor.

Riesgo de una actualización futura de GoTrue: el trigger vive en `auth.sessions`, objeto del
esquema `auth` gestionado por Supabase -- mismo riesgo que corre `trg_handle_new_user` sobre
`auth.users` desde `0003` (DB-004). Si GoTrue agrega/renombra una columna que el trigger usa, la
función sigue existiendo pero falla en tiempo de ejecución (atrapado por el `exception`, sin
avisar); se detecta revisando los `WARNING` en Logs > Postgres Logs del panel, o notando que
`security_events` deja de sumar filas `sign_in` pese a haber logins. Si GoTrue recrea
`auth.sessions` entera (`drop table` + `create table`, no solo `alter table`), el trigger
desaparece con la tabla y no vuelve a crearse solo: se detecta con `select tgname from pg_trigger
where tgrelid = 'auth.sessions'::regclass` después de cualquier actualización de versión de
Supabase notificada por la plataforma, y hace falta una migración nueva para recrearlo.

## Clientes y sedes (04 sección 2.2, migración `0005`)

`clients` (`legal_name not null`, `trade_name`, `cuit unique`, `admin_address`,
`latitude`/`longitude numeric(9,6)`, `status client_status not null default 'active'` --
decisión menor: el modelo no anota un valor por defecto, pero toda alta de pantalla nace
operable --, `notes`, traza + `deleted_at`). `CUIT_IN_USE` (06_API.md sección 15) sale de la
restricción `unique` sobre `cuit`, sin `check` de formato: el modelo describe "11 dígitos" en
prosa, no como un `check` explícito (a diferencia de, por ejemplo,
`employee_availability.end_time`), así que esa validación queda para el formulario (zod) y no
para la base.

`client_contacts` (`client_id not null`, `name not null`, `role_title`, `phone`, `email`,
`is_primary not null default false`, traza + `deleted_at`). Índice único parcial
`client_contacts_one_primary_per_client_idx` sobre `(client_id) where is_primary and
deleted_at is null`: a lo sumo un contacto principal por cliente entre los vigentes; los
contactos no principales no tienen límite.

`sites` (`client_id not null`, `name not null`, `address not null`, `city`,
`latitude`/`longitude`, `contact_name`/`contact_phone`, `access_instructions`,
`building_hours`, `phone_restricted`/`photos_not_allowed not null default false` -- informativos,
P-029 --, `restrictions_notes`, `status site_status not null default 'active'` -- mismo criterio
que `clients.status` --, traza + `deleted_at`). Nombre único por cliente entre las sedes vigentes
(`sites_client_id_name_key`, índice parcial `where deleted_at is null`, `SITE_NAME_IN_USE`).
`unique (id, client_id)` (además de la primary key en `id`) para que `services` y `shifts`
(`0007`, DB-009) puedan declarar la FK compuesta `(site_id, client_id) references
sites (id, client_id)` y así la base garantice que la sede referenciada pertenece de verdad al
cliente referenciado. Índice `sites_client_id_idx` (04 sección 8) para el listado y el mapa por
cliente.

Las tres tablas nacen con RLS habilitada y sin políticas (llegan en `0012`, DB-014).

## Empleados (04 sección 2.1, migración `0006`)

`employees` (`profile_id primary key references profiles`, `employee_number not null unique
default nextval('employee_number_seq')` -- editable, P-036 --, `dni not null unique`, `cuil`,
`address`, `birth_date`, `hire_date`, datos de contacto de emergencia, `status employee_status
not null default 'active'` -- decisión menor, mismo criterio que `clients.status` --,
`terminated_at`, `notes`, traza + `deleted_at`). "De licencia" no es un valor de `status`: se
deriva de `employee_leaves` en la vista `v_employees` (`0011`, todavía no escrita).
`employee_number_seq` es una secuencia de Postgres común (`owned by
employees.employee_number`); sus valores no son transaccionales -- un `rollback` no los
"devuelve" -- lo cual es el comportamiento estándar y no afecta a la numeración real (el legajo
es editable).

`employee_client_permissions` (`employee_id`, `client_id`, `created_by`, `created_at`, primary
key `(employee_id, client_id)`; sin `updated_at`/`deleted_at`, tal cual lo lista el modelo).
Lista vacía para un empleado = habilitado para todos los clientes (P-034).

`employee_availability` (`id`, `employee_id not null`, `weekday smallint not null check
(weekday between 0 and 6)`, `start_time`/`end_time not null check (end_time > start_time)`,
traza sin `deleted_at` -- el modelo la trata como "traza" simple, no como maestro, a diferencia
de `employee_leaves`).

`employee_leaves` (`id`, `employee_id not null`, `starts_on not null`, `ends_on` nulo = licencia
abierta, `reason`, traza + `deleted_at`, `check (ends_on is null or ends_on >= starts_on)`).
Restricción de exclusión `employee_leaves_no_overlap` con `btree_gist` (instalada por `0001`):
`exclude using gist (employee_id with =, daterange(starts_on, coalesce(ends_on, 'infinity'),
'[]') with &&) where (deleted_at is null)` -- bloquea dos licencias vigentes superpuestas del
mismo empleado; el `where` es una decisión menor (no la escribe el modelo, pero sigue el mismo
criterio que va a usar la exclusión de `assignments` en `0007` con `removed_at is null`) para que
una licencia corregida (dada de baja lógica) no siga bloqueando el rango de fechas que ocupaba.

Las cuatro tablas nacen con RLS habilitada y sin políticas (llegan en `0012`, DB-014).

## Servicios, turnos y asignaciones (04 sección 2.3, migración `0007`)

El corazón de la operación. `services` (acuerdo recurrente: `client_id not null`, `site_id not
null` -- FK compuesta `(site_id, client_id) references sites (id, client_id)`, igual criterio que
la de `sites` en `0005` --, `weekdays smallint[] not null check (app.valid_weekdays(weekdays))`,
franja `check (end_time > start_time)`, `required_staff smallint not null default 1 check
(between 1 and 10)`, `valid_from`/`valid_to`, `works_on_holidays not null default true` --
decisión menor, P-050 queda POR CONFIRMAR en F10 --, horas informativas, `status service_status
not null default 'active'`, traza + `deleted_at`).

`shifts` (ocurrencia fechada: `service_id` nulo = turno puntual, `client_id`/`site_id not null`
con la misma FK compuesta, `shift_date`/franja/`required_staff` con los mismos checks que
`services`, `status shift_status not null default 'scheduled'`, `generated not null default
false`, `checklist_template_id uuid` **sin FK todavía** -- `checklist_templates` nace en `0008`,
después en el orden de la sección 11; la FK se agrega ahí con `alter table` --, campos de
cancelación con `check` de conjunto -- `cancelled_at`/`cancelled_by`/`cancel_reason` obligatorios
los tres cuando `status = 'cancelled'` --, traza + `deleted_at`). Columnas generadas `starts_at`/
`ends_at timestamptz generated always as (app.local_ts(shift_date, start_time/end_time)) stored`
(ADR-019; probado con una fecha de enero y otra de julio, mismo desplazamiento `-03:00`, sin
horario de verano). Unicidad parcial `shifts_service_id_shift_date_key` sobre `(service_id,
shift_date) where service_id is not null and deleted_at is null` (ADR-010): un turno **cancelado**
(`status = 'cancelled'`, `deleted_at` sigue `null`) **sigue bloqueando** el día -- la restricción
solo excluye `deleted_at is null`, no el `status` --; un turno **dado de baja lógica** (`deleted_at`
no nulo) sí libera el día. Índices de 04 sección 8: `(shift_date)`, `(site_id, shift_date)`,
`(status) where status in ('scheduled','assigned','in_progress')` (el par `(service_id,
shift_date)` ya lo cubre el índice único parcial, no se duplica).

`assignments` (empleado × turno: `start_time`/`end_time time null` -- franja propia opcional,
P-046 --, con un `check` propio (`end_time > start_time` cuando ambas puntas vienen indicadas,
decisión menor: el modelo no lo pide explícito) que en la práctica queda de respaldo porque el
constructor de `tstzrange` del trigger ya rechaza antes una franja invertida con `22000`, ver test;
`status assignment_status not null default 'expected'`; baja lógica con `removed_at`/`removed_by`/
`removed_reason`, los dos últimos obligatorios cuando el primero no es nulo; **sin** `deleted_at`
-- el modelo la lista como "Traza" simple --; `shift_date date not null`/`"window" tstzrange not
null` denormalizadas, con la columna citada entre comillas dobles porque `window` es palabra
reservada de SQL, verificado al aplicar la migración: `syntax error at or near "window"`).

El trigger `app.sync_assignment_window()` mantiene `shift_date`/`"window"`: `before insert or
update of shift_id, start_time, end_time on assignments` recalcula la fila propia leyendo el
turno referenciado (franja efectiva = la propia si existe, si no la del turno; rango `"[)"` --
media abierta -- para que dos turnos consecutivos sin hueco, por ejemplo 08-12 y 12-16, no se
consideren superpuestos); `after update of shift_date, start_time, end_time on shifts` recalcula
las asignaciones **vigentes** que referencian ese turno cuando cambia la fecha o la franja
(`update_shift_time`, fase 10/11, todavía no escrita). Verificado en `App_dev`: al correr el
turno de 08:00 a 07:00, la asignación sin franja propia pasa de `[11:00,15:00)` a `[10:00,15:00)`
UTC (07:00-12:00 ART) mientras que la asignación con franja propia (09:00-10:00 ART) no se mueve.
**Corregido en `0016_hardening.sql` (P04.5 tramo B):** hasta esa migración, la rama de `shifts`
recalculaba también las asignaciones quitadas (`removed_at not null`) -- el comentario de la
función y el de esta migración ya decían "vigentes", pero el código no filtraba por eso todavía.
`0016` agrega `and a.removed_at is null` al `where` de esa rama; probado en transacción deshecha
con una asignación vigente y otra quitada del mismo turno: al mover el turno, solo la vigente
recalculó su `window`, la quitada conservó el valor con el que quedó al quitarse.

Restricción de exclusión `assignments_no_overlap` (P-053) `exclude using gist (employee_id with
=, "window" with &&) where (removed_at is null)`: bloquea que el mismo empleado tenga dos
asignaciones vigentes con ventanas superpuestas (verificado: dos turnos que se pisan -> `23P01`;
adyacentes o con franja propia que evita el cruce -> entran; una asignación quitada libera el
rango). Unicidad parcial `assignments_shift_id_employee_id_key` sobre `(shift_id, employee_id)
where removed_at is null`: un empleado no puede tener dos asignaciones vigentes del mismo turno,
_independiente_ de si las franjas se pisan o no (verificado con dos franjas que no se solapan:
igual la rechaza la unicidad, no la exclusión). Índices de 04 sección 8: `(employee_id,
shift_date)`, `(shift_id) where removed_at is null`.

`app.current_employee_id()` (`auth.uid()` si existe fila en `employees`, sea cual sea su
`status`) y `app.shares_shift(p_shift_id)` (asignación vigente del usuario en ese turno) nacen acá
porque ya existen `employees`/`shifts`/`assignments`; ambas `security definer` por el mismo motivo
que el hook de `0003` (evaluarse dentro de políticas de otras tablas desde `0012` sin pasar de
nuevo por RLS). `app.supervises_shift` queda para `0010` (necesita `supervisions`).

Las tres tablas nacen con RLS habilitada y sin políticas (llegan en `0012`, DB-014).

## Checklists y tareas (04 sección 2.4, migración `0008`, ADR-011)

`checklist_templates` (`client_id not null`, `site_id null` -- FK compuesta `(site_id, client_id)
references sites (id, client_id)`, con `MATCH SIMPLE` la restricción no se evalúa cuando `site_id`
es nulo --, `name not null` -- decisión menor, el modelo no lo anota pero toda plantilla necesita
nombre --, `is_active not null default true`, traza + `deleted_at`). Único parcial
`checklist_templates_client_site_key` sobre `(client_id, coalesce(site_id,
'00000000-0000-0000-0000-000000000000')) where deleted_at is null`: una plantilla por cliente y
una por sede como máximo, entre las vigentes.

`checklist_template_items` (`template_id not null`, `position not null` -- decisión menor, igual
criterio que `name` arriba --, `title not null`, `description`, `is_required not null default
true` P-059, traza + `deleted_at`). Unicidad `(template_id, position) deferrable initially
deferred`: permite reordenar dos ítems en un solo `update` (intercambiar posiciones) sin que la
restricción se dispare a mitad de camino -- probado con un `update ... case id when ...`; para
verlo fallar dentro de un test pgTAP (que nunca hace `commit`) hace falta forzar `set constraints
... immediate` después del insert duplicado, porque un constraint diferido recién se evalúa al
terminar la transacción o cuando se pide explícitamente.

`shift_tasks` (copia del checklist en el turno, ADR-011: `shift_id not null`, `position`,
`title not null`/`is_required not null` copiados sin default propio, `status task_status not null
default 'pending'`, `not_done_reason` obligatorio si `status = 'not_done'` (check), traza **sin**
`deleted_at` -- el modelo la lista solo "Traza"). Índice `(shift_id, position)` (04 sección 8).

Este archivo también agrega la FK que había quedado pendiente en `0007`:
`shifts.checklist_template_id references checklist_templates (id)` (sin `checklist_templates` no
existía todavía cuando se creó `shifts`).

Las tres tablas nacen con RLS habilitada y sin políticas (llegan en `0012`, DB-014).

## Asistencia (04 sección 2.3, migración `0009`, ADR-009)

`attendance_records` (inicio y fin por asignación: `assignment_id not null`, `kind
attendance_kind not null`, `recorded_at not null` -- la pone `now()` dentro de la RPC, nunca el
reloj del cliente --, coordenadas `numeric(9,6)`/`numeric(7,1)` opcionales -- solo si el empleado
concede el permiso, ninguna pantalla de la Base las muestra --, `source attendance_source not
null`, `recorded_by`, `reason` obligatorio cuando `source = 'admin'` (check), `unique
(assignment_id, kind)`: un `check_in` y un `check_out` por asignación). Índice `(assignment_id)`
(04 sección 8).

`attendance_notices` (avisos de demora y ausencia: `assignment_id not null`, `kind notice_kind not
null`, `minutes_late` obligatorio y en `1..600` cuando `kind = 'delay'` (check), `reason_code
absence_reason` obligatorio cuando `kind = 'absence'` (check), `reason_text` obligatorio cuando
`reason_code = 'other'` (check), `reported_by`, `source not null`). Varios avisos por asignación
permitidos (probado: demora + dos ausencias sobre la misma asignación, las tres filas quedan).
Índice `(assignment_id, created_at desc)` (04 sección 8, "último aviso").

Solo estructura: las reglas de negocio (ventana de aviso, transición de la asignación) las
verifican las RPC de asistencia (`0014`, fase 13/14). Las dos tablas nacen con RLS habilitada y
sin políticas (llegan en `0012`, DB-014).

## Supervisiones (04 sección 2.5, migración `0010`)

`supervisions` (una por turno y supervisor entre las no canceladas: `shift_id not null`,
`supervisor_id not null references employees (profile_id)`, `status supervision_status not null
default 'assigned'`, `assigned_by`/`assigned_at not null default now()` -- decisión menor, mismo
criterio que otras columnas `created_at`-like con default `now()` --, `not_done_reason` obligatorio
si `status = 'not_done'` (check), `cancel_reason` obligatorio si `status = 'cancelled'` (check),
`general_notes`, `criteria_snapshot jsonb`, traza **sin** `deleted_at`). Único parcial
`supervisions_shift_id_supervisor_id_key` sobre `(shift_id, supervisor_id) where status <>
'cancelled'` (P-086, sin supervisión espontánea): cancelar una libera el par para una nueva.
Índices `(supervisor_id, status)`, `(shift_id)` (04 sección 8).

`supervision_attendance` (inicio y fin de la supervisión, por sede: mismas columnas y mismo
criterio que `attendance_records` -- hora del servidor, coordenadas opcionales sin validar,
ADR-009 --, `unique (supervision_id, kind)`).

`ratings` (calificación por asignación: `supervision_id not null`, `assignment_id not null`,
`score smallint not null check (between 1 and 5)`, `comment`, traza sin `deleted_at`,
`updated_by` distingue ediciones administrativas, `unique (supervision_id, assignment_id)`). La
RPC `rate_employee` (`0015`, todavía no escrita) va a verificar que `assignment_id` pertenezca al
turno de la supervisión; esta migración no agrega ese `check` porque cruza dos tablas y el modelo
lo deja para "RPC y trigger" si hace falta. Índice `(assignment_id)` (04 sección 8).

`rating_criteria` (guía de texto, sin puntaje por criterio: `position`, `title not null`,
`description`, `valid_from not null default current_date`, `valid_to null` -- cerrar un criterio
es poner `valid_to`, no se borra, P-087 --, traza sin `deleted_at`).

`app.supervises_shift(p_shift_id)` (existe supervisión no cancelada del usuario sobre ese turno)
nace acá porque necesitaba esta tabla; queda pendiente desde `0007`. Con esto se completa la
sección 5 del modelo.

Las cuatro tablas nacen con RLS habilitada y sin políticas (llegan en `0012`, DB-014).

## Vistas (04 sección 4, migración `0011`, DB-013)

Las diez vistas de `04_Modelo_de_Datos.md` sección 4, todas `with (security_invoker = true)`: la
visibilidad de FILAS la deciden las políticas RLS de las tablas base (`0012`), no la vista -- la
vista solo proyecta y calcula columnas derivadas.

Agrega `app.today()` (`() returns date` `stable`), auxiliar nuevo que no está en la lista de
`04` sección 5: fecha de hoy en `America/Argentina/Buenos_Aires` (ADR-019), para no repetir
`(now() at time zone 'America/Argentina/Buenos_Aires')::date` en cada vista que la necesita
(licencia vigente de `v_employees`, ventana de 7 días de `v_my_day`).

| Vista                  | Filas                                                                                                             | Columnas derivadas (decisión de implementación)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| ---------------------- | ----------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `v_employees`          | `employees` join `profiles`                                                                                       | `effective_status` = `on_leave` si hay una `employee_leaves` vigente hoy (`deleted_at is null`, `starts_on <= hoy <= coalesce(ends_on, hoy)`), si no `employees.status`. `roles`: `array_agg` de `user_roles.role` (orden del enum, no alfabético: `owner, admin, supervisor, employee`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `v_shifts_board`       | `shifts` join `clients`/`sites`, conteos de `assignments`                                                         | `assigned_count`/`present_count`/`finished_count`/`absent_count`/`delayed_count` sobre asignaciones vigentes (`removed_at is null`). `display_status`: `uncovered` si `status not in (in_progress, completed, cancelled)` y `assigned_count < required_staff` y (`now() > starts_at` o hay alguna asignación vigente `absence_notified`); `upcoming` si `status in (scheduled, assigned)` y `starts_at` está entre ahora y ahora + 2 horas; si no, el `status` real. La fórmula exacta de `uncovered` es una decisión de implementación (04 la describe en prosa, sin álgebra booleana) documentada en el comentario de la migración.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `v_assignments_board`  | `assignments` join `shifts`/`clients`/`sites`/`profiles`, `attendance_records`, `attendance_notices`              | Franja efectiva: `coalesce(start_time/end_time, turno)` y `lower/upper(assignments."window")`. `display_status = no_record` si `status in (expected, delay_notified)` y ya pasó el inicio efectivo (P-071). `minutes_late`/`minutes_early_leave` (P-076): minutos entre el registro y la hora efectiva, solo si el registro llegó después del inicio (o antes del fin, para early leave) -- `minutes_late` no está en `02_Decisiones.md`, se implementó por simetría con `minutes_early_leave`, que sí. Incluye asignaciones quitadas (`removed_at not null`): la fila queda para historia (04 sección 2.3), quien consuma la vista filtra si las quiere. Desde `0027` (F14, P14.1): `check_in_source`/`check_in_recorded_by`, `check_out_source`/`check_out_recorded_by` (origen y responsable de cada registro, `employee_app`/propio o `admin`/quien lo cargó en nombre, P-075) y `last_notice_kind`/`last_notice_minutes_late`/`last_notice_reason_code`/`last_notice_reason_text`/`last_notice_reported_by`/`last_notice_source`/`last_notice_at` (el aviso más reciente de la asignación por `created_at`, `null` si nunca avisó nada) -- columnas nuevas al final, para ADM-06/ADM-10/ADM-11. |
| `v_my_day`             | `assignments` propias (`employee_id = auth.uid()` en la definición, no solo por RLS) de hoy y los próximos 7 días | `is_today`, `tasks_total`/`tasks_done` (conteo de `shift_tasks`), `changed_since_last_seen` (P-092): compara, por separado, el último cambio de la asignación y el del turno contra `profiles.last_seen_changes_at` (`coalesce` con `-infinity` si nunca abrió Hoy: todo se marca como cambiado) -- desde `0028` (P14.2) IGNORA el cambio si `updated_by` de esa fila es el mismo `employee_id` de la asignación (ver sección propia más abajo). Desde `0026` (F13, ATT-003): `check_in_at`/`check_out_at`. Desde `0027` (F14, P14.1): `site_city`/`site_latitude`/`site_longitude` (pendiente anotado desde P13.2), y los mismos `check_in_source`/`check_in_recorded_by`/`check_out_source`/`check_out_recorded_by`/`last_notice_*` de `v_assignments_board` (para "Avisaste demora de 15 min", P14.2) -- columnas nuevas al final.                                                                                                                                                                                                                                                                                                                                                                |
| `v_supervisions_admin` | `supervisions` join `shifts`/`clients`/`sites`/`profiles`                                                         | `ratings_count`, `ratings_avg` (`numeric(3,2)`, promedio simple del turno -- P-088: los promedios por empleado son módulo F). Desde `0029` (SUP-006): `start_time`/`end_time`/`starts_at`/`ends_at` (franja del turno), `criteria_snapshot` y `assigned_employees_count` (empleados asignados vigentes del turno, para "calificaciones cargadas / empleados", ADM-13) -- columnas nuevas al final.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| `v_my_supervisions`    | `supervisions` propias (`supervisor_id = auth.uid()` en la definición)                                            | `assigned_employees`: `jsonb` con los empleados asignados vigentes del turno (id, nombre, estado; desde `0029` también `check_in_at`, "inicio real", SUP-03). Desde `0029` (SUP-006): `site_city`/`site_latitude`/`site_longitude`/`site_contact_name`/`site_contact_phone`/`site_access_instructions`/`site_building_hours`/`site_phone_restricted`/`site_photos_not_allowed`/`site_restrictions_notes` (dirección con enlace a mapas, contacto de la sede, instrucciones de acceso y restricciones que pedía SUP-03) -- columnas nuevas al final.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| `v_public_branding`    | `company_settings` (fila `id = 1`)                                                                                | Solo `name`, `logo_path`, `support_phone` (04 sección 7.2): no expone `location_consent_text` ni `updated_by`/`updated_at`. Única vía de `anon` hacia `company_settings`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `v_people_basic`       | `profiles`                                                                                                        | Solo `profile_id`, `first_name`, `last_name`, `avatar_path` (04 sección 7.2, P-103): la vista recorta columnas; qué personas ve cada rol lo decide la RLS de `profiles`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| `v_clients`            | `clients`, conteos de `sites`/`services`                                                                          | `sites_count` (sedes vigentes, `deleted_at is null`, sin filtrar por estado), `active_services_count` (`services.status = active` y vigente).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `v_search`             | `employees`+`profiles`, `clients`, `sites` (unión)                                                                | PROPUESTO (06_API.md sección 3): forma común `kind` (`employee`/`client`/`site`), `id`, `title`, `subtitle`, `search_text` (concatenación en minúsculas, pensada para `.ilike('search_text', '%término%')` desde el cliente). Forma a confirmar con EMP-012 (F9) si hace falta full-text search de verdad.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |

Detalle completo (fixtures, casos borde probados) en `supabase/tests/0011_views.test.sql` y
`supabase/tests/0011_views_my_day_supervisions_search.test.sql`.

## Políticas RLS (04 sección 7.2, migración `0012`, DB-014)

Tabla por tabla, sobre las 23 tablas de negocio (más dos políticas de `anon` sobre
`company_settings`, ver abajo). Convenciones:

- Roles y capacidades se leen del JWT con `app.is_admin()`, `app.has_role(...)`,
  `app.has_capability(...)`, sin subconsultas contra `user_roles`/`admin_capabilities` (04 sección
  7.1: el hook ya los puso en el token). Las subconsultas que sí aparecen resuelven "¿esta fila
  pertenece a un turno mío?" contra `assignments`/`supervisions`/`shifts` (equivalente por-fila de
  `app.shares_shift`/`app.supervises_shift` cuando la tabla no tiene un `shift_id` propio).
- Donde la escritura es "RPC" en `04` sección 7.2 (turnos, asignaciones -- salvo notas propias --,
  asistencia, tareas, supervisiones, calificaciones), esta migración no agrega política de
  insert/update/delete para ningún rol: esas RPC (fases 10 a 15) son `security definer` y no
  necesitan grant de `authenticated`.
- Ningún rol tiene política de `delete`: nada se borra físicamente (P-014, P-105); la baja es
  siempre `update` (`deleted_at`, `removed_at`, `status`).
- Las tablas con `deleted_at` filtran `deleted_at is null` en las políticas de supervisor/empleado
  (04 sección 0); owner/admin ven todo, incluidas las filas dadas de baja lógica.
- `to authenticated` en todas las políticas salvo las dos de `anon` sobre `company_settings`.

> **Actualización de P18.6 (migración `0030`):** lo que sigue describe el criterio de `0012`. El
> "riesgo residual aceptado" de `profiles` quedó superado: Mike decidió resolver el recorte de
> columnas con vistas (ver "Correcciones de P18.6"). Las políticas
> `profiles_select_employee_teammates`, `profiles_select_supervisor_team` y
> `employees_select_supervisor_team` ya no existen, el empleado ya no lee `clients` ni las
> asignaciones de sus compañeros, y todas las políticas pasaron a `(select app.fn())` y a conjuntos
> por turno.

**Límite real de "solo columnas" en Postgres (decisión de Mike, tramo A de P04.5).** RLS es por
fila, no por columna. `04` sección 7.2 pide, para `profiles` (empleado: compañeros) y
`clients`/`client_contacts` (empleado: clientes de sus turnos), exponer "solo columnas" limitadas
a quien de otro modo vería la fila completa. Como las diez vistas de `0011` son `security_invoker`
(para que la RLS de las tablas base decida qué filas se ven), la única manera de que
`v_people_basic` muestre compañeros es que la política de `profiles` le dé al empleado acceso de
FILA a esas personas -- no hay forma de restringir, encima, las columnas que ve _solo para esas
filas_ sin un grant de columnas distinto por fila (que Postgres no ofrece). Resolución, distinta
según la tabla:

- `profiles`: se mantiene el acceso de fila del empleado a los perfiles de sus compañeros de turno
  (`profiles_select_employee_teammates`), sin restricción de columna en este tramo. **Riesgo
  residual aceptado por Mike:** un cliente API que consulte `profiles` en crudo para la fila de un
  compañero puede leer `contact_email`/`phone` además de nombre y foto (lo único que el frontend
  muestra, vía `v_people_basic`).
- `client_contacts`: acá sí se cierra el acceso del empleado -- `client_contacts_select_shift_party`
  es solo para `supervisor`. Los datos de contacto (teléfono, email) de la gente del cliente no los
  necesita un empleado, a diferencia del nombre del cliente en `clients`, que sí conserva su acceso
  de fila para empleado (mismo riesgo residual que `profiles`, pero acotado a
  `legal_name`/`trade_name`/`cuit`/etc., de menor sensibilidad que un teléfono o email personal).

**Guard de rol en las políticas "propias" de supervisión (decisión de consistencia, tramo A).**
`supervisions_select_own`, `supervision_attendance_select_own` y `ratings_select_own_supervision`
verifican `app.has_role('supervisor')` además de `supervisor_id = auth.uid()`. Sin ese chequeo, a
alguien a quien le quitaron el rol supervisor le seguirían apareciendo sus supervisiones,
asistencias y calificaciones pasadas por esta vía -- no es una brecha grave (ya fue supervisor de
esa fila, no ve datos ajenos), pero rompe el patrón del resto de las políticas de rol no
administrativo del archivo, que siempre exigen el rol vigente en el JWT antes de mirar la relación
de fila.

**`company_settings` y `anon`.** Es la única tabla con una política para `anon`
(`company_settings_select_anon`, `using (true)`): necesaria para que `v_public_branding` funcione
bajo `security_invoker`. A diferencia de `profiles`/`clients`, acá no hay riesgo residual de
"fila ajena con más columnas de las debidas": `company_settings` es un singleton (una sola fila
para todo el mundo), así que el recorte de columnas para `anon` (`name`, `logo_path`,
`support_phone`) sí se puede lograr con un grant de columnas más adelante (`0017_grants.sql`,
DB-017, tramo B) sin el problema de "misma fila, columnas distintas según quién mira" que sí tienen
`profiles`/`clients`. Hasta que ese grant llegue, `anon` ve la fila completa de `company_settings`
por el ACL por defecto del esquema (nota de seguridad de `0003`); `v_public_branding` igual solo
proyecta las tres columnas públicas.

**Columnas de `profiles` y `assignments.notes`: resuelto en `0017_grants.sql` (DB-017, tramo B).**
El `update` propio de `profiles` (`profiles_update_own`) y el `update` de `assignments.notes` por
el empleado (`assignments_update_own_notes`) están limitados por fila en `0012` (`id =
auth.uid()`; `employee_id = auth.uid()` y turno no `completed`); la restricción de columna llegó
con `0017`: `grant update (notes) on assignments to authenticated` alcanza solo (no hay otro caso
que necesite más columnas por esa vía), pero `profiles` necesitó además un trigger
(`app.enforce_profile_self_update_columns`) porque el mismo rol de Postgres (`authenticated`)
tiene que poder editar todas las columnas cuando es owner/admin y solo cinco cuando es la propia
persona -- ver la sección "Grants" más abajo para el detalle completo de por qué un grant de
columna solo no alcanza ahí.

Detalle completo (RLS por rol, con las filas exactas esperadas sobre fixtures) en
`supabase/tests/0012_rls_policies.test.sql`,
`supabase/tests/0012_rls_policies_clients_sites_services_shifts.test.sql`,
`supabase/tests/0012_rls_policies_assignments_attendance_tasks.test.sql`,
`supabase/tests/0012_rls_policies_supervisions_ratings_settings.test.sql` y
`supabase/tests/0012_rls_policies_employees_writes.test.sql` (EMP-013, F9: el `update` de
`employees` -- incluido que el legajo es editable y sigue siendo único en un `update`, no solo en
el `insert` -- y el `update`/`delete` de `employee_client_permissions`, `employee_availability` y
`employee_leaves`, que `0012_rls_policies.test.sql` no había cubierto; además `v_employees` y
`v_search` respetando esa misma RLS a través de `security_invoker` cuando se consultan como una
persona con rol `employee`). Estos dos criterios de
aceptación de F4 tienen un test explícito: un empleado autenticado no lee `ratings` (ni siquiera la
propia, P-084) ni asignaciones de turnos ajenos (P-103: sí lee las propias y las de compañeros del
mismo turno); `anon` no lee ninguna tabla de negocio salvo lo que expone `v_public_branding`. Desde
`0017_grants.sql` (tramo B) esto además se cumple a nivel de ACL, no solo de RLS: `anon` ni
siquiera tiene el privilegio de tabla sobre el resto (ver la sección "Grants" más abajo).

## RPC de usuarios, roles y capacidades (04 sección 9, migración `0013`, DB-015)

Las únicas tres RPC de la fase 4 (04 sección 11: "las RPC de negocio... no se escriben en la fase
4"; estas tres son la excepción explícita, listadas en `04` sección 9). Viven en el esquema
`public` (no `app`): `supabase/config.toml` solo expone `public`/`graphql_public` a PostgREST.

| RPC                                                                                         | Quién                                                                                                                                                               | Qué hace                                                                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `set_user_roles(p_profile_id uuid, p_roles app_role[])`                                     | Owner sin restricciones (sujeto a `LAST_OWNER`); admin con `manage_users` solo si el conjunto resultante no incluye `owner`/`admin` y la persona no los tenía antes | Reemplaza el conjunto de roles de una persona (`delete` + `insert`, dispara `app.prevent_last_owner_removal` cuando corresponde). `ROLE_REQUIRES_EMPLOYEE` si el conjunto incluye `employee`/`supervisor` sin fila en `employees`. Devuelve `app_role[]` (no hay una única fila de tabla que devolver: la operación toca varias filas de `user_roles`). Evento `roles_changed`. |
| `set_admin_capability(p_profile_id uuid, p_capability admin_capability, p_enabled boolean)` | Solo owner                                                                                                                                                          | Upsert sobre `admin_capabilities`. `ADMIN_ROLE_REQUIRED` (código propio, no está en la tabla de `06` sección 15) si `p_profile_id` no tiene rol `admin`. Evento `capabilities_changed`.                                                                                                                                                                                         |
| `mark_changes_seen()`                                                                       | Cualquier autenticado, sobre la propia fila                                                                                                                         | `update profiles set last_seen_changes_at = now() where id = auth.uid()`. Sin parámetros.                                                                                                                                                                                                                                                                                       |

`ROLE_REQUIRES_EMPLOYEE` y `ADMIN_ROLE_REQUIRED` no tenían mensaje en voseo asignado en `06_API.md`
sección 15 (el primero solo estaba citado como código en la sección 2.2); se redactaron como
decisión menor: "Ese rol necesita datos de empleado cargados primero." y "Esa persona no tiene rol
de administrador." respectivamente.

Detalle completo en `supabase/tests/0013_rpc_users.test.sql` (25 aserciones).

## RPC de turnos (04 sección 9, 06 sección 7, migración `0023`, SHIFT-001 a SHIFT-005, P10.1)

Las cinco RPC de `create_shift`, `generate_shifts`, `update_shift_time`, `cancel_shift`,
`reload_shift_tasks`. El plan nombraba este archivo `0013_rpc_shifts.sql` (04 sección 11), pero
ese número ya lo usa `0013_rpc_users.sql` desde P04.5 (las migraciones no reservan números,
decisión del 21 sep 2026); toma el siguiente libre, `0023`. Viven en `public` (no `app`):
`supabase/config.toml` solo expone `public`/`graphql_public` a PostgREST.

Dos auxiliares internos en `app` (uso exclusivo de estas RPC, `execute` revocado a
`public`/`anon`/`authenticated`, mismo criterio que `app.log_security_event`):

| Función                                              | Qué hace                                                                                                                                                                                                                                                          |
| ---------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app.checklist_template_for(p_client_id, p_site_id)` | Devuelve el `id` de la plantilla vigente: la de la sede si existe, si no la del cliente, `null` si no hay ninguna (P-058).                                                                                                                                        |
| `app.copy_checklist_to_shift(p_shift_id)`            | Reemplaza `shift_tasks` del turno por los ítems de la plantilla vigente (borra e inserta de nuevo) y fija `shifts.checklist_template_id` (P-061, ADR-011). La usan `create_shift`, `generate_shifts` y `reload_shift_tasks` para no triplicar la lógica de copia. |

| RPC                                                                                                       | Quién                    | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| --------------------------------------------------------------------------------------------------------- | ------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `create_shift(p_client_id, p_site_id, p_date, p_start, p_end, p_required_staff, p_service_id?, p_notes?)` | O, A                     | Turno puntual o manual (P-045). `CLIENT_NOT_ACTIVE`/`SITE_NOT_ACTIVE` si el cliente o la sede no están activos; `INVALID_TIME_RANGE` si `end <= start`. Copia el checklist vigente. Devuelve `jsonb`: `{"shift": <fila>, "warnings": [...]}`; `"HOLIDAY"` (informativo, no bloquea) si la fecha es feriado.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `generate_shifts(p_year, p_month)`                                                                        | O; A + `generate_shifts` | Genera los turnos faltantes del mes para los servicios `active` vigentes con cliente y sede activos: respeta `weekdays`, vigencia, feriados (`works_on_holidays`) y la unicidad `(service_id, shift_date)`; nunca toca un turno existente (P-044, ADR-010). Copia el checklist en cada turno creado. Idempotente. Devuelve `jsonb`: `{"created", "skipped", "holidays_skipped"}` (enteros). Opera sobre **todos** los servicios activos del sistema para ese año/mes, sin filtro por cliente (06 sección 6) -- ver "Rendimiento" más abajo sobre cómo se midió con `App_dev` en uso.                                                                                                                                                                                                                                                                |
| `update_shift_time(p_shift_id, p_start, p_end)`                                                           | O, A                     | Cambia la franja de un turno (04 sección 6.1). Permitido en `scheduled`/`assigned` (cambia inicio y fin); en `in_progress` solo el fin (si `p_start` difiere del actual, `SHIFT_NOT_EDITABLE`); nunca en `completed`/`cancelled` (`SHIFT_COMPLETED`/`SHIFT_CANCELLED`). `INVALID_TIME_RANGE` si `end <= start`. El trigger `app.sync_assignment_window` (0007) recalcula la ventana de las asignaciones vigentes; si eso deja a un empleado con dos asignaciones superpuestas, Postgres dispara `exclusion_violation` (`23P01`) sobre `assignments_no_overlap` -- la RPC lo anticipa con un bloque `exception when exclusion_violation` y lo traduce a `ASSIGNMENT_OVERLAP` con mensaje en voseo (pendiente anotado desde P04.4, verificado en vivo el 21 sep 2026, ver "Pendiente" de `12_Registro_de_Progreso.md`). Devuelve la fila de `shifts`. |
| `cancel_shift(p_shift_id, p_reason)`                                                                      | O; A + `cancel_shifts`   | Motivo obligatorio (`CANCEL_REASON_REQUIRED`); `SHIFT_CANCELLED`/`SHIFT_COMPLETED` si ya está en ese estado. Cancela las supervisiones `assigned`/`in_progress` de ese turno. Las asignaciones **no** se tocan: quedan para historia (P-049). Devuelve la fila de `shifts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| `reload_shift_tasks(p_shift_id)`                                                                          | O; A + `edit_checklists` | Reemplaza las tareas del turno por las de la plantilla vigente (ADR-011). Solo si el turno sigue `scheduled`/`assigned` (si no, `SHIFT_NOT_EDITABLE`). Devuelve `setof shift_tasks` (mismo criterio que `set_user_roles`, 0013, para operaciones que reemplazan un conjunto de filas, no una única "fila afectada").                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |

Decisiones menores (06 sección 15 no traía mensaje en voseo para varios de estos códigos, mismo
caso que `ROLE_REQUIRES_EMPLOYEE`/`ADMIN_ROLE_REQUIRED` en `0013_rpc_users.sql`): se redactaron
`SHIFT_CANCELLED` ("Este turno está cancelado."), `SHIFT_COMPLETED` ("Este turno ya terminó."),
`SHIFT_NOT_EDITABLE` ("El turno ya está en curso: solo se puede cambiar la hora de fin." /
"Este turno no admite ese cambio en su estado actual.", según el caso), `CANCEL_REASON_REQUIRED`
("Indicá el motivo.") y `SHIFT_NOT_FOUND` ("No encontramos ese turno." -- ni siquiera está en la
lista de códigos de `06` sección 7, pero hace falta uno para "ese turno no existe"; mismo hint que
ya usaba `app.sync_assignment_window`, 0007).

Detalle completo en `supabase/tests/0023_rpc_shifts.test.sql` (40 aserciones: `create_shift`,
`update_shift_time` incluida la traducción de `ASSIGNMENT_OVERLAP`, `cancel_shift`,
`reload_shift_tasks`, permisos por rol) y `supabase/tests/0023_rpc_shifts_generate.test.sql`
(17 aserciones: `generate_shifts`, ver más abajo por qué no fija los totales exactos del sistema).
`supabase/tests/0023_service_005.test.sql` (SERVICE-005, 6 aserciones) completa lo que
`0007`/`0012` no cubrían de `services`: la FK compuesta funciona de verdad (no solo existe en el
catálogo) y la RLS de escritura niega a supervisor y empleado.

### Por qué los pgTAP de `generate_shifts` no fijan los totales exactos del sistema

`generate_shifts` opera sobre **todos** los servicios `active` vigentes del sistema para el
año/mes pedido, sin filtro por cliente (06 sección 6, sin límite de horizonte, P-054). `App_dev`
también es el proyecto de staging con datos reales de uso (`12_Registro_de_Progreso.md`, sección
"Pendiente"): si existe algún servicio real con `valid_to` abierto (vigencia sin fin), también
genera turnos para cualquier mes futuro, incluido el 2199 que usan los tests. Se comprobó en vivo:
una primera versión de los tests, con los totales de `created`/`skipped`/`holidays_skipped`
fijados a mano para las fixtures del archivo, falló porque `generate_shifts(2199, 3)` devolvió
`created: 373` en lugar de los `37` esperados solo de la fixture -- la diferencia son servicios
reales de `App_dev` que también caen en ese mes. Por eso el archivo de test:

- fija con exactitud los conteos **por `service_id`** de la fixture (no dependen de datos ajenos);
- para el total del sistema, verifica un **mínimo** (`cmp_ok(created, '>=', 37, ...)`) y la
  **consistencia interna** (la cantidad de filas nuevas en `shifts` para el mes coincide
  exactamente con `created`, sin importar cuántas sean);
- para la segunda corrida (idempotencia), verifica que `created = 0` exactamente -- esa aserción
  sí es determinística sin importar los datos reales, porque una corrida inmediatamente después de
  otra siempre tiene que crear cero turnos.

## RPC de asignaciones y dotación (04 sección 9, 06 sección 7 y 8, migración `0024`, ASSIGN-002 a ASSIGN-004, P11.1)

Las cuatro RPC de `assign_employee`, `remove_assignment`, `update_assignment_time`,
`update_shift_details`. Ratificado por Mike el 25 sep 2026 (P11.0, `02_Decisiones.md`): P-034
(habilitación por cliente advierte, no bloquea; lista vacía = habilitado para todos), P-046
(franja propia opcional por asignación), P-054 (sin límite de horizonte).

| RPC                                                            | Quién                                                      | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| -------------------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `assign_employee(p_shift_id, p_employee_id, p_start?, p_end?)` | O, A (después del inicio del turno: + `manage_attendance`) | Verifica turno no cancelado/completado (`SHIFT_CANCELLED`/`SHIFT_COMPLETED`), empleado activo (`EMPLOYEE_NOT_ACTIVE`), franja propia dentro de la del turno (`ASSIGNMENT_TIME_OUT_OF_SHIFT`), que no esté ya asignado a ese turno (`ALREADY_ASSIGNED`), cupo (`SHIFT_FULL`) y superposición (exclusión gist traducida a `ASSIGNMENT_OVERLAP`). Si el turno ya empezó (`now() >= starts_at`) y quien llama no tiene `manage_attendance`, `SHIFT_STARTED`. Devuelve `jsonb`: `{"assignment": <fila>, "warnings": [...]}` con `NOT_ENABLED_FOR_CLIENT` (P-034), `OUTSIDE_AVAILABILITY` (P-035), `ON_LEAVE` (P-033) -- ninguna bloquea. Si esta asignación completa la dotación, el turno pasa de `scheduled` a `assigned`. |
| `remove_assignment(p_assignment_id, p_reason)`                 | O, A (después del inicio del turno: + `manage_attendance`) | Baja lógica con motivo obligatorio (`REASON_REQUIRED`). `ASSIGNMENT_NOT_FOUND` si no existe o ya fue quitada. `ASSIGNMENT_STARTED` si la asignación ya tiene inicio registrado (`status in ('present','finished')`): no se quita, se cierra con `close_assignment` (F14, todavía no escrita). Si el turno ya empezó y falta `manage_attendance`, `SHIFT_STARTED` (decisión menor, simetría con `assign_employee`: el encargo P11.1 pide cubrir este caso con pgTAP para las dos RPC). Si la dotación queda incompleta, el turno vuelve de `assigned` a `scheduled`.                                                                                                                                                     |
| `update_assignment_time(p_assignment_id, p_start?, p_end?)`    | O, A                                                       | Cambia la franja propia (P-046). Solo antes del inicio efectivo (`lower(assignments."window")`, no el estado -- una asignación puede seguir `expected` pasada su hora si nadie marcó el check-in, P-068): `ASSIGNMENT_STARTED` si ya pasó. `ASSIGNMENT_NOT_FOUND`, `INVALID_TIME_RANGE`, `ASSIGNMENT_TIME_OUT_OF_SHIFT` (fuera de la franja del turno), `ASSIGNMENT_OVERLAP` (exclusión traducida, mismo criterio que `update_shift_time`, 0023). El trigger `app.sync_assignment_window` (0007) recalcula la ventana.                                                                                                                                                                                                  |
| `update_shift_details(p_shift_id, p_required_staff, p_notes)`  | O, A                                                       | Edita dotación y notas administrativas -- corrige `06_API.md` sección 7, que traía "editar notas: update `shifts.notes`" (`0012_rls_policies.sql` no admite escritura directa de `shifts`; pendiente anotado en `12_Registro_de_Progreso.md`, P10.3). `SHIFT_NOT_FOUND`/`SHIFT_CANCELLED`/`SHIFT_COMPLETED`. `REQUIRED_STAFF_RANGE` si `p_required_staff` no está entre 1 y 10 (evita el `check_violation` crudo de `shifts_required_staff_check`, 0007). `REQUIRED_STAFF_BELOW_ASSIGNED` si queda por debajo de los asignados vigentes. Recalcula `scheduled`/`assigned` según la nueva dotación (04 sección 6.1). Devuelve la fila de `shifts`.                                                                       |

Decisiones menores (documentadas también en el reporte de la tarea):

- "Después del inicio del turno" se interpreta como `now() >= shifts.starts_at` (la hora de
  reloj), no el estado `in_progress` -- un turno puede seguir `scheduled`/`assigned` después de su
  hora de inicio si todavía nadie registró el check-in (P-068 permite el check-in en cualquier
  momento del día del turno).
- `ALREADY_ASSIGNED`, `ASSIGNMENT_TIME_OUT_OF_SHIFT`, `ASSIGNMENT_NOT_FOUND`,
  `REQUIRED_STAFF_RANGE`, `REQUIRED_STAFF_BELOW_ASSIGNED` son códigos nuevos, no estaban en `06`
  sección 15 (se agregaron ahí, con los que ya faltaban de `0023`: `INVALID_WEEKDAYS`,
  `SHIFT_CANCELLED`, `SHIFT_COMPLETED`, `SHIFT_NOT_EDITABLE`, `CANCEL_REASON_REQUIRED`,
  `SHIFT_NOT_FOUND`, y también `EMPLOYEE_NOT_ACTIVE`/`NOT_ENABLED_FOR_CLIENT`/
  `OUTSIDE_AVAILABILITY`/`ON_LEAVE`, que ya estaban nombrados en la sección 8 pero sin mensaje en
  voseo).
- `OUTSIDE_AVAILABILITY` no advierte si el empleado no declaró ninguna disponibilidad (mismo
  criterio que `employee_client_permissions` vacía = habilitado para todos, P-034): "no declaró
  nada" no es lo mismo que "nunca está disponible". El modelo no lo dice para disponibilidad, es
  la lectura simétrica más razonable.
- `ON_LEAVE` se evalúa contra `shift_date` (el día del turno que se está asignando), no contra
  "hoy": sin límite de horizonte (P-054) se puede planificar cualquier mes.
- Transiciones `scheduled ↔ assigned` (ASSIGN-004) van dentro de cada RPC, no en un trigger aparte
  -- mismo criterio que `cancel_shift` (0023), que también actualiza `supervisions` dentro de la
  propia función. Un trigger sobre `assignments` correría también en los `insert`/`update` de
  `record_check_in`/`record_check_out`/`notify_*` (F13/F14, todavía no escritas), que no deberían
  mover `shifts.status` entre `scheduled`/`assigned`.

`v_shifts_board` y `v_assignments_board` (04 sección 4, ASSIGN-005): revisadas contra la sección 4
del modelo -- ya traían los derivados que pide (`uncovered`/`upcoming` en la primera, `no_record`
en la segunda, desde `0011_views.sql`/`0018_performance_shifts_board.sql`, DB-013/DB-024). No
hizo falta agregar columnas ni tocar el índice de rendimiento de `0018`; se agrega cobertura
pgTAP de esos derivados junto con las transiciones en `supabase/tests/0024_rpc_assignments.test.sql`.

Detalle completo en `supabase/tests/0024_rpc_assignments.test.sql` (43 aserciones: las cuatro RPC,
las advertencias de `assign_employee`, las transiciones `scheduled ↔ assigned`, `SHIFT_STARTED`/
`ASSIGNMENT_STARTED` con y sin `manage_attendance`, permisos por rol, y que un turno cancelado
conserva sus asignaciones).

### Cómo se verificó sin Docker Desktop disponible (P11.1)

`pnpm db:test` (`supabase test db --linked`) necesita Docker Desktop corriendo (ver
`supabase/tests/README.md`); el 25 sep 2026, al ejecutar esta tarea, Docker Desktop no llegó a
levantar el motor en la máquina de desarrollo (sin proceso `vmmem`/WSL2 activo tras varios
minutos de espera). Verificación alternativa, documentada acá para que quede el rastro: se aplicó
`0024` a `App_dev` con `supabase db push --linked` (limpio, sin `drift`), y se corrió el archivo
de test completo con `supabase db query --linked -f ...` envuelto en una copia temporal que
inserta cada línea de diagnóstico de pgTAP (`has_function`/`throws_ok`/`is`/`isnt`/`finish()`) en
una tabla temporal y la selecciona al final -- `db query` normalmente solo devuelve el resultado
del último `select` del archivo, no de cada uno. Las 43 aserciones de
`0024_rpc_assignments.test.sql` dieron `ok`, dentro de la misma transacción con `rollback` final
(sin dejar rastro en `App_dev`). La copia temporal no se subió al repositorio (vivió en el
scratchpad de la sesión). **Pendiente para quien corra la suite con Docker disponible:** confirmar
`pnpm db:test` completo (todos los `.sql` de `supabase/tests/`), que es la forma oficial y la que
corre en CI.

## RPC de tareas y checklists (04 sección 6.3 y 9, 06 sección 9, migración `0025`, TASK-001, F12 · Checklists y tareas, P12.1)

`clone_checklist_template` y `update_task_status`. `create_shift`, `generate_shifts` y
`reload_shift_tasks` (que copian y recargan el checklist del turno) ya se habían escrito en
`0023_rpc_shifts.sql` (F10); este paquete no las toca.

| RPC                                                  | Quién                                                                   | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ---------------------------------------------------- | ----------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `clone_checklist_template(p_client_id, p_site_id)`   | O; A + `edit_checklists`                                                | Crea la plantilla propia de una sede copiando los ítems (mismo orden y obligatoriedad) de la plantilla del cliente (P-058). `CLIENT_NOT_ACTIVE`/`SITE_NOT_ACTIVE` si el cliente o la sede no existen, no están activos o la sede no pertenece al cliente (mismo criterio que `create_shift`, 0023). `SITE_TEMPLATE_EXISTS` (código nuevo) si la sede ya tiene su propia plantilla. `CLIENT_TEMPLATE_NOT_FOUND` (código nuevo) si el cliente todavía no tiene una plantilla propia (`site_id is null`) para copiar. Devuelve la fila de `checklist_templates` nueva.                                                                                                |
| `update_task_status(p_task_id, p_status, p_reason?)` | E (asignación propia `present` en el turno de la tarea); O, A (siempre) | Cambia el estado de una tarea (04 sección 6.3). `TASK_NOT_FOUND` (código nuevo) si no existe. Empleado: necesita una asignación vigente (`removed_at is null`) en el turno de la tarea con `status = 'present'` -- la ventana entre `record_check_in` y `record_check_out` (F13, P-063); si no, `TASK_LOCKED`. Cualquier otro rol sin permiso (supervisor incluido): `FORBIDDEN`. `not_done` exige motivo (`REASON_REQUIRED`); `not_done_reason` se limpia al salir de `not_done`. Completa `status_changed_at`/`status_changed_by`. Sin validación de "transición inválida": 04 sección 6.3 permite moverse libremente entre los cuatro estados de `task_status`. |

## RPC de asistencia del empleado y observación (04 sección 6.1, 6.2, 9, 06 sección 8 y 10, migración `0026`, ATT-001, ATT-002, F13 · App del empleado, P13.1)

`record_check_in`, `record_check_out` y `set_assignment_notes`. Las RPC de avisos y de asistencia
administrativa (`notify_delay`, `notify_absence`, `admin_record_attendance`, `close_assignment`)
son F14, `0027_rpc_notices_admin_attendance.sql` -- ver la sección siguiente.

| RPC                                                              | Quién                                            | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `record_check_in(p_assignment_id, p_lat?, p_lng?, p_accuracy?)`  | E (propia)                                       | Inserta `check_in` con `now()` (P-066). `ASSIGNMENT_NOT_FOUND` si no existe o fue quitada; `NOT_YOUR_ASSIGNMENT` si es de otro empleado; `SHIFT_CANCELLED`/`SHIFT_COMPLETED` según el turno; `NOT_TODAY` si `shifts.shift_date <> app.today()` (P-068: en cualquier momento del día del turno, sin ventanas); `COORDINATES_INCOMPLETE`/`COORDINATES_OUT_OF_RANGE` (códigos nuevos, ver más abajo) para la ubicación opcional (P-067, ADR-009); `ALREADY_CHECKED_IN` si ya había un `check_in`. Asignación (`expected`/`delay_notified`/`absence_notified`) → `present`; turno (`scheduled`/`assigned`) → `in_progress` con el primer inicio del turno.                                                                                                                     |
| `record_check_out(p_assignment_id, p_lat?, p_lng?, p_accuracy?)` | E (propia)                                       | Inserta `check_out` con `now()`. `ASSIGNMENT_NOT_FOUND`, `NOT_YOUR_ASSIGNMENT`, `SHIFT_CANCELLED`, `NOT_CHECKED_IN` si no hay `check_in` previo, `ALREADY_CHECKED_OUT` si ya había `check_out`, mismas `COORDINATES_*` que el inicio. **Sin `NOT_TODAY`**: P-069 (sin cierre automático a fin de día) permite cerrar un turno de hoy un día después, así que el fin no se compara contra `app.today()`. Asignación → `finished`; turno → `completed` solo cuando **ninguna** asignación vigente del turno queda fuera de `finished`/`absence_notified` (04 sección 6.1) -- un turno con dos empleados no se completa hasta que el segundo también cierre o avise ausencia.                                                                                                 |
| `set_assignment_notes(p_assignment_id, p_notes)`                 | E (propia, turno no `completed`); O, A (siempre) | Observación del servicio, una por asignación (P-062, ratificado el 26 sep 2026, P13.0). `ASSIGNMENT_NOT_FOUND` si no existe. Empleado sobre asignación ajena, o cualquier otro rol (supervisor incluido): `FORBIDDEN`; empleado con el turno ya `completed`: `SHIFT_COMPLETED`. Texto vacío o solo espacios se guarda como `null`; por encima de 2000 caracteres, `NOTES_TOO_LONG` (código nuevo, también hay un `check` en la tabla como defensa en profundidad). Reemplaza el mecanismo de escritura directa por PostgREST que habían dejado preparado `0012_rls_policies.sql`/`0017_grants.sql` (política `assignments_update_own_notes` y `grant update (notes)`): esta migración los revoca, `set_assignment_notes` queda como única vía de escritura de esa columna. |

Decisiones menores (documentadas también en el reporte de la tarea):

- Coordenadas: "todas o ninguna" (`COORDINATES_INCOMPLETE`, código nuevo) y rangos físicos de un
  GPS -- latitud -90..90, longitud -180..180, precisión >= 0 (`COORDINATES_OUT_OF_RANGE`, código
  nuevo): `06_API.md` no listaba estos dos códigos, el modelo solo da el tipo de las columnas
  (`numeric(9,6)`/`numeric(7,1)`), no un rango.
- `SHIFT_COMPLETED` se agrega como guarda extra en `record_check_in`, aunque `06` sección 10 solo
  pide "turno no cancelado" para esa RPC: defensa en profundidad, por simetría con el resto de las
  RPC del proyecto (nunca debería darse en la práctica, porque un turno pasa a `completed` recién
  cuando todas sus asignaciones vigentes ya están `finished`/`absence_notified`).
- "Fin posterior al inicio" (04 sección 6.2) no se verifica con una comparación explícita: los dos
  instantes los pone `now()` del servidor (P-066) en momentos distintos de la sesión, así que el
  fin es, por construcción, posterior salvo que el reloj del servidor retroceda entre una llamada y
  la otra -- caso que ninguna otra RPC de este proyecto contempla.
- `set_assignment_notes` usa el mismo árbol de permisos que `update_task_status` (0025): admin
  siempre puede; empleado solo sobre su propia asignación vigente; cualquier otro caso (incluido el
  empleado sobre una asignación ajena) corta con `FORBIDDEN`, no con `NOT_YOUR_ASSIGNMENT` (que
  queda reservado para `record_check_in`/`record_check_out`, donde la propiedad de la asignación es
  la única condición de la RPC).
- Tope de 2000 caracteres para `assignments.notes`: decisión menor, el modelo (P-062) solo pide "un
  campo de texto" sin acotar el largo.

`v_my_day` (04 sección 4, ATT-003): ya existía desde `0011_views.sql` con casi todo lo que pide `08`
F13 (sede, cliente, franja efectiva, estado de asignación y de turno, tareas resumidas, observación,
`changed_since_last_seen`, próximos 7 días); esta migración le agrega `check_in_at`/`check_out_at`
(`create or replace view`, columnas nuevas al final) porque hasta ahora no existía ninguna RPC que
generara esos registros. `mark_changes_seen()` ya existía desde `0013_rpc_users.sql` (fase 4) y
sigue igual.

Detalle completo en `supabase/tests/0026_rpc_attendance.test.sql` (49 aserciones: las dos RPC de
asistencia con y sin ubicación, todos los rechazos, las transiciones de asignación y de turno
-- incluido un turno con dos empleados que no se completa hasta que el segundo también cierra --,
`set_assignment_notes` por rol y con el turno completed, `v_my_day` por rol con los 7 días y
`changed_since_last_seen` antes y después de `mark_changes_seen`, y que el empleado no puede
escribir `attendance_records` ni `assignments.notes` directo por PostgREST). También se actualizaron
dos tests de `0012`/`0017` que asumían el mecanismo de escritura directa de `notes` que esta
migración reemplaza (`0012_rls_policies_assignments_attendance_tasks.test.sql`,
`0017_grants.test.sql`).

Decisiones menores (documentadas también en el reporte de la tarea):

- El permiso de `clone_checklist_template` es exactamente `app.require_capability('edit_checklists')`
  (el owner siempre tiene todas las capacidades, `app.has_capability`, 0003/0020) -- mismo criterio
  que `reload_shift_tasks` (0023).
- `CLIENT_TEMPLATE_NOT_FOUND` no exige `is_active = true` en la plantilla del cliente: una
  plantilla desactivada sigue siendo "la plantilla del cliente" para copiar (`is_active` es un
  estado de presentación, no una baja lógica; 04 sección 2.4 los distingue de `deleted_at`).
- `SITE_TEMPLATE_EXISTS` se verifica ANTES del insert, en vez de dejar que la unicidad parcial de
  `0008` (`checklist_templates_client_site_key`) lo capture como `23505` crudo -- mismo criterio
  que el resto de las RPC del proyecto.
- La plantilla nueva copia el `name` de la del cliente tal cual, sin sufijo ("(sede)" o similar):
  el modelo no pide un nombre distinto; la pantalla de administración (fuera de este paquete)
  decide cómo mostrarla.
- `update_task_status` no tiene una única llamada a `require_role`/`require_capability` porque el
  permiso depende de datos (06 sección 9: "E con asignación propia `present`, O, A"): la función
  arma su propia rama (`app.is_admin()` siempre puede; `app.has_role('employee')` requiere la
  asignación `present`; cualquier otro caso corta con `FORBIDDEN` antes de llegar a `TASK_LOCKED`,
  que es específicamente "sos empleado pero no es tu ventana", no "no tenés ningún permiso").
- Reordenar ítems de una plantilla en un solo lote (06 sección 9: "Reordenar: update de `position`
  en lote") ya funciona sin RPC nueva: la unicidad `(template_id, position)` de
  `checklist_template_items` nació `deferrable initially deferred` en `0008` (para exactamente este
  caso), así que un `update` con `case` que intercambia la posición de dos ítems, o un upsert en
  lote por PostgREST, no falla a mitad de camino. Verificado con pgTAP en
  `0008_checklists_tasks.test.sql` (ya existía) y con las RLS/grants de `edit_checklists` sobre
  `checklist_templates`/`checklist_template_items` (`0012`/`0017`, sin cambios necesarios en este
  paquete).
- "Una plantilla por cliente y una por sede", "la copia al turno usa la de la sede si existe, si no
  la del cliente" y "`reload_shift_tasks` solo en turnos no empezados" ya tenían pgTAP propio desde
  F4/F10 (`0008_checklists_tasks.test.sql`, `0023_rpc_shifts.test.sql`); no se repiten en este
  paquete. Sí se agregó el que faltaba: "cambiar la plantilla no altera turnos existentes" (P-061),
  en `0025_rpc_tasks.test.sql`.

Detalle completo en `supabase/tests/0025_rpc_tasks.test.sql` (30 aserciones: las dos RPC, sus
códigos de error, permisos por rol -- owner, admin con y sin `edit_checklists`, supervisor,
empleado con asignación `present`/sin asignación/con asignación ya finalizada -- y la prueba de
P-061 sobre `create_shift`).

## RPC de avisos y asistencia administrativa (04 sección 6.2, 9, 06 sección 10 y 11, migración `0027`, ABS-002, ATT-007, F14 · Ausencias y demoras, asistencia administrativa, P14.1)

`notify_delay`, `notify_absence`, `admin_record_attendance` y `close_assignment` -- las cuatro RPC
que faltaban de `04` sección 9 y `06` sección 10 y 11. Decisiones ratificadas por Mike el 26 sep
2026 (P14.0, `02_Decisiones.md`): P-072 (minutos obligatorios en la demora), hora editable en
`admin_record_attendance`/`close_assignment` (`p_at` opcional, entre las 0:00 del día del turno,
hora de Argentina, y `now()`, nunca futura), y ausencia en nombre del empleado aceptada después del
inicio efectivo mientras la asignación no tenga inicio registrado.

| RPC                                                                 | Quién                                                                | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `notify_delay(p_assignment_id, p_minutes, p_reason_text?)`          | E (propia); O, A + `manage_attendance` (en nombre)                   | Aviso de demora (P-072, P-074). Solo antes del inicio efectivo, para todos los llamadores -- `TOO_LATE_TO_NOTIFY` si no (sin excepción para el aviso en nombre, ratificado el 26 sep 2026). `p_minutes` obligatorio, 1..600 (`MINUTES_REQUIRED`, mismo tope que el `check` de la tabla, `0009`). `ASSIGNMENT_NOT_FOUND`, `NOT_YOUR_ASSIGNMENT` (empleado sobre asignación ajena), `FORBIDDEN` (supervisor, o admin sin `manage_attendance`), `SHIFT_CANCELLED`/`SHIFT_COMPLETED`, `ASSIGNMENT_STARTED` (ya `present`/`finished`). Inserta `attendance_notices` (`kind = delay`, `reported_by = auth.uid()`, `source` según quién avisa); asignación → `delay_notified`. Devuelve la fila de `attendance_notices`.                                                                                                                                                                                                                                              |
| `notify_absence(p_assignment_id, p_reason_code, p_reason_text?)`    | E (propia, antes del inicio); O, A + `manage_attendance` (en nombre) | Aviso de ausencia (P-073, P-074). El propio empleado, solo antes del inicio efectivo. Dueño y administrador con `manage_attendance` también después del inicio efectivo, mientras la asignación no tenga inicio registrado (`status in (expected, delay_notified)`, que por construcción implica que todavía no hay `check_in` -- decisión de Mike, 26 sep 2026, P14.0). `REASON_REQUIRED` sin motivo, o con `other` sin texto. Mismos `ASSIGNMENT_NOT_FOUND`/`NOT_YOUR_ASSIGNMENT`/`FORBIDDEN`/`SHIFT_CANCELLED`/`SHIFT_COMPLETED`/`ASSIGNMENT_STARTED` que `notify_delay`. Asignación → `absence_notified`; el cupo **no** se libera solo (P-073). Devuelve la fila de `attendance_notices`.                                                                                                                                                                                                                                                                 |
| `admin_record_attendance(p_assignment_id, p_kind, p_at?, p_reason)` | O; A + `manage_attendance`                                           | Registra inicio o fin en nombre del empleado (P-075). `p_at` opcional (por defecto `now()`), entre las 0:00 del día del turno (Argentina, `app.local_ts(shift_date, '00:00')`) y `now()`, nunca futura -- `AT_OUT_OF_RANGE` (código nuevo) si no. Motivo siempre obligatorio (`REASON_REQUIRED`). `p_kind = check_in`: mismos códigos y transición que `record_check_in` (`ASSIGNMENT_NOT_FOUND`, `SHIFT_CANCELLED`/`SHIFT_COMPLETED`, `ALREADY_CHECKED_IN`; asignación → `present`, turno → `in_progress` si corresponde). `p_kind = check_out`: mismos códigos que `record_check_out` (`NOT_CHECKED_IN`, `ALREADY_CHECKED_OUT`) más `INVALID_TIME_RANGE` si `p_at` no es posterior al `check_in` ya registrado (la única RPC de asistencia donde el fin no lo pone `now()` en el instante exacto de la llamada); asignación → `finished`, turno → `completed` si corresponde. Inserta `attendance_records` con `source = admin`, `recorded_by = auth.uid()`. |
| `close_assignment(p_assignment_id, p_reason, p_at?)`                | O; A + `manage_attendance`                                           | Cierre manual de una asignación `present` sin fin (P-069). Atajo semántico de `admin_record_attendance(p_kind := check_out)`: mismos códigos (`NOT_CHECKED_IN`, `ALREADY_CHECKED_OUT`, `INVALID_TIME_RANGE`, `AT_OUT_OF_RANGE`), motivo siempre obligatorio. `p_at` agregado sobre la firma original de `06` sección 10 (decisión menor del encargo P14.1, ver más abajo). Inserta `check_out` con `source = admin`; turno → `completed` si corresponde.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |

Decisiones menores (documentadas también en el reporte de la tarea):

- Permisos de `notify_delay`/`notify_absence`: árbol de decisión -- si el llamador es owner o
  admin, manda `manage_attendance` (`FORBIDDEN` si falta); si no, tiene que ser employee y dueño de
  la asignación (`NOT_YOUR_ASSIGNMENT` si no); cualquier otro caso (supervisor puro) → `FORBIDDEN`.
  A diferencia de `set_assignment_notes` (0026, que no distingue "asignación ajena" de "sin
  permiso"), acá sí se distingue porque `06` sección 11 lista `NOT_YOUR_ASSIGNMENT` como código
  propio de esta sección.
- `ASSIGNMENT_STARTED` (código ya existente, `06` sección 8) se reutiliza en `notify_delay`/
  `notify_absence` cuando la asignación ya tiene inicio registrado (`present`/`finished`): ninguna
  de las dos RPC tiene sentido de negocio a esa altura.
- Repetir un aviso del mismo tipo, o avisar demora estando ya en `absence_notified`: se reutiliza
  `TOO_LATE_TO_NOTIFY` como código general (no hay uno dedicado en `06` sección 15 para esa
  situación puntual, y el mensaje sigue siendo razonable).
- `AT_OUT_OF_RANGE` (código nuevo): no está en `06` sección 15 -- la hora editable de
  `admin_record_attendance`/`close_assignment` es una decisión ratificada recién el 26 sep 2026
  (P14.0), posterior a esa lista.
- `admin_record_attendance` no exige `NOT_TODAY`: `06` sección 10 no lo pide para esta RPC (a
  diferencia de `record_check_in`), y la validación de rango de `p_at` ya impide cargar asistencia
  de un turno cuyo día todavía no llegó; sí permite cargar la de un turno de un día anterior
  (P-069, "sin cierre automático a fin de día"), igual que `record_check_out`.
- `close_assignment` con `p_at` (no estaba en la firma de `06` sección 10, que solo traía
  `p_assignment_id, p_reason`): el encargo P14.1 lo pidió explícitamente ("Hora editable en
  `admin_record_attendance` (y `close_assignment` si recibe `p_at`)"); queda documentado acá como
  la corrección a `06_API.md` (actualizado en el mismo paquete).
- `app.start_shift_if_needed(p_shift_id)`/`app.complete_shift_if_done(p_shift_id)` (auxiliares
  nuevos en `app`): se extrajo la lógica de transición de turno que hasta `0026` vivía inline en
  `record_check_in`/`record_check_out`, y esta migración reemplaza (`create or replace`) el cuerpo
  de esas dos funciones para que llamen a los auxiliares en vez de repetirla -- mismo
  comportamiento (verificado con los pgTAP ya existentes de `0026`, que siguieron pasando), y
  `admin_record_attendance`/`close_assignment` la reutilizan en vez de duplicarla.
- `v_assignments_board`/`v_my_day` (`create or replace view`, columnas nuevas al final): último
  aviso y origen del registro -- ver la tabla de "Vistas" más arriba.

Detalle completo en `supabase/tests/0027_rpc_notices_admin_attendance.test.sql` (67 aserciones: las
cuatro RPC, todos sus códigos de error, permisos por rol -- owner, admin con y sin
`manage_attendance`, supervisor, empleado propio y ajeno --, el aviso en nombre antes y después del
inicio, un turno que cruza la medianoche en la carga (`admin_record_attendance` sobre un turno de
ayer a la noche), y los derivados nuevos de `v_assignments_board`/`v_my_day`).

## `v_my_day`: acciones propias no encienden el aviso de cambios (P14.2, migración `0028`)

Corrección chica de F14, detectada en la revisión visual de P14.2: María avisaba su propia demora
(`notify_delay`) y, al volver a la pantalla Hoy, aparecía el cartel "Cambios desde tu última
visita" (P-092) -- pensado para avisar lo que cambió **otra** persona (administración), no las
propias acciones del empleado.

**Diagnóstico.** `changed_since_last_seen` comparaba `greatest(coalesce(updated_at, created_at))`
de la asignación y del turno contra `profiles.last_seen_changes_at`, sin mirar quién hizo el
cambio. Casi todas las RPC que tocan `assignments` ya ponían `updated_by = auth.uid()` (herencia de
`0025`/`0026`), pero dos huecos lo rompían:

- Ninguna RPC ponía `updated_by` en `shifts`. En particular, `app.start_shift_if_needed`/
  `app.complete_shift_if_done` (0027) -- que disparan `record_check_in`/`record_check_out`, propios
  o en nombre -- dejaban la transición de estado del turno sin dueño.
- `update_assignment_time` (0024) era la única RPC que tocaba `assignments` sin fijar `updated_by`:
  la columna quedaba con lo que hubiera dejado una llamada anterior sobre la misma fila.

**Corrección.** `0028_v_my_day_own_actions.sql`:

1. `create or replace view public.v_my_day`, misma lista y orden de columnas que `0027`:
   `changed_since_last_seen` pasa a evaluar la asignación y el turno por separado y, para cada una,
   IGNORA el cambio si `updated_by` de esa fila es igual a `employee_id` (P-092 es "avisame lo que
   cambió otra persona"). Una asignación nueva sigue contando siempre por `created_at` (ninguna RPC
   del empleado inserta una asignación).
2. Para que el `updated_by` de `shifts` sea confiable, se agrega `updated_by = auth.uid()` en
   `app.start_shift_if_needed`/`app.complete_shift_if_done` (pedido explícito del encargo) y,
   porque `update_shift_time` (0023) y `update_shift_details` (0024) pueden seguir tocando la fila
   DESPUÉS de que el turno ya está `in_progress` (es decir, después del primer check-in de
   alguien), también ahí -- si no, un cambio de administración posterior a ese primer check-in
   quedaría atribuido, por arrastre, a quien hizo el check-in. El resto de las RPC que tocan
   `shifts` (`assign_employee`, `remove_assignment`, `reload_shift_tasks`) solo actualizan la fila
   mientras el turno sigue `scheduled`/`assigned` -- antes de cualquier check-in -- así que no
   corren ese riesgo y no se tocan.
3. Se agrega `updated_by = auth.uid()` en `update_assignment_time` (0024), el único hueco del lado
   de `assignments`.

**Límite conocido, aceptado, no resuelto acá** (documentado en el comentario de la migración; no
se agrega ninguna tabla ni columna nueva): `updated_at`/`updated_by` son una sola pareja de
columnas por fila, así que solo recuerdan el ÚLTIMO cambio y quién lo hizo. Si administración
cambia algo de un turno (por ejemplo, lo reprograma) y ANTES de que el empleado abra Hoy y vea ese
cambio hace una acción propia que también toca esa misma fila de `shifts` (el primer check-in del
turno), la fila queda con `updated_by` = ese empleado y el cartel se apaga para él, aunque el
cambio de administración nunca le llegó a mostrar ese cartel puntual. La información en sí **no**
se pierde -- `v_my_day` siempre devuelve el horario/las notas vigentes, nunca una copia vieja --
se pierde solo el cartel puntual, para ese empleado, en esa ventana acotada. Alternativa para
cerrarlo del todo, si se prioriza en una tarea aparte: una columna nueva (por ejemplo
`shifts.admin_changed_at`) que solo actualicen las RPC administrativas de turnos, incorporada al
cálculo de forma independiente de `updated_by`/`updated_at`.

Detalle completo en `supabase/tests/0028_v_my_day_own_actions.test.sql` (14 aserciones: aviso,
inicio, fin y observación propios no encienden el aviso; reprogramar, editar notas del turno y
asignar a alguien nuevo sí lo encienden; y el caso de arrastre de `update_assignment_time` después
de una acción propia anterior sobre la misma fila).

## RPC de supervisiones y calificaciones (04 sección 6.4, 9, 06 sección 12 y 13, migración `0029`, SUP-002 a SUP-007, F15 · Supervisiones, P15.1)

Las siete RPC que faltaban de `04` sección 9 y `06` sección 12 y 13: `assign_supervision`,
`cancel_supervision`, `supervision_check_in`, `supervision_check_out`, `complete_supervision`,
`mark_supervision_not_done` y `rate_employee`. Decisiones ratificadas por Mike el 27 sep 2026
(P15.0, `02_Decisiones.md`): P-083 (ventana de edición del supervisor: `now() <= greatest(fin
previsto del turno, fin registrado de la supervisión)`; dueño y administrador con `edit_ratings`
editan siempre) y `assign_supervision` con la advertencia `SUPERVISES_OWN_SHIFT` (no bloquea) si
el supervisor también está asignado como empleado en ese turno.

| RPC                                                                     | Quién                                               | Qué hace                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| ----------------------------------------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `assign_supervision(p_shift_id, p_supervisor_id)`                       | O, A + `manage_supervisions`                        | Asigna un supervisor a un turno `scheduled`/`assigned`/`in_progress` (`SHIFT_NOT_FOUND`/`SHIFT_NOT_SUPERVISABLE` si no). El supervisor tiene que tener el rol `supervisor` vigente en `user_roles` y estar activo (perfil y fila de `employees`), si no `SUPERVISOR_ROLE_REQUIRED`. `ALREADY_ASSIGNED` traduce el `unique_violation` de `supervisions_shift_id_supervisor_id_key` (0010). Devuelve `{"supervision": <fila>, "warnings": [...]}` con `SUPERVISES_OWN_SHIFT` (no bloquea, P15.0) si el supervisor también está asignado como empleado en ese turno.                                                                                                        |
| `cancel_supervision(p_supervision_id, p_reason)`                        | O, A + `manage_supervisions`                        | Cancela una supervisión `assigned`/`in_progress` con motivo obligatorio (`CANCEL_REASON_REQUIRED`). `SUPERVISION_NOT_FOUND`/`SUPERVISION_NOT_EDITABLE` (ya `completed`/`not_done`/`cancelled`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| `supervision_check_in(p_supervision_id, p_lat?, p_lng?, p_accuracy?)`   | S (propia)                                          | Inicio con la hora del servidor, mismo criterio de ubicación que `record_check_in` (`COORDINATES_INCOMPLETE`/`COORDINATES_OUT_OF_RANGE`, ADR-009). Fecha del turno = hoy (`NOT_TODAY`). `NOT_YOUR_SUPERVISION`, `ALREADY_STARTED` (`in_progress`/`completed`), `SUPERVISION_NOT_EDITABLE` (`not_done`/`cancelled`). Supervisión → `in_progress`, guarda `criteria_snapshot` con los `rating_criteria` vigentes hoy (`{id, title, description, position}`, ordenados por `position`).                                                                                                                                                                                     |
| `supervision_check_out(p_supervision_id, p_lat?, p_lng?, p_accuracy?)`  | S (propia)                                          | Fin con la hora del servidor. Requiere inicio (`NOT_STARTED` si `assigned`); `SUPERVISION_NOT_EDITABLE` si `not_done`/`cancelled`/`completed`; `ALREADY_CHECKED_OUT` si ya tiene fin. No cambia `supervisions.status` (lo cambia `complete_supervision`).                                                                                                                                                                                                                                                                                                                                                                                                                |
| `complete_supervision(p_supervision_id, p_general_notes?)`              | S (propia)                                          | Completa una supervisión `in_progress`. `NOT_STARTED` si `assigned`; `SUPERVISION_NOT_EDITABLE` en cualquier otro estado; `CHECK_OUT_REQUIRED` sin fin registrado. Se permite completar sin calificar a todos los empleados del turno (la pantalla lo advierte). Texto vacío o solo espacios de `general_notes` se guarda como `null`.                                                                                                                                                                                                                                                                                                                                   |
| `mark_supervision_not_done(p_supervision_id, p_reason)`                 | S (propia); O, A (sin capacidad adicional)          | Marca `not_done` una supervisión `assigned`/`in_progress`, motivo obligatorio (`REASON_REQUIRED`). `NOT_YOUR_SUPERVISION` si es de otro supervisor; `FORBIDDEN` cualquier otro caso; `SUPERVISION_NOT_EDITABLE` si ya no admite el cambio.                                                                                                                                                                                                                                                                                                                                                                                                                               |
| `rate_employee(p_supervision_id, p_assignment_id, p_score, p_comment?)` | S (propia, dentro del plazo); O, A + `edit_ratings` | Upsert de la calificación (1 a 5). `SUPERVISION_NOT_FOUND`, `NOT_YOUR_SUPERVISION`, `FORBIDDEN`, `SUPERVISION_NOT_ACTIVE` (ni `in_progress` ni `completed`), `ASSIGNMENT_NOT_FOUND`, `ASSIGNMENT_NOT_IN_SHIFT` (de otro turno o quitada), `SELF_RATING_NOT_ALLOWED` (CB-13, PROPUESTO -- ver más abajo), `SCORE_OUT_OF_RANGE`, `RATING_WINDOW_CLOSED` (P-083, solo para la rama del supervisor). `p_score` es `integer` en la firma, no `smallint` como la columna: PostgREST manda los números del cliente como `integer` y Postgres no resuelve la sobrecarga contra un parámetro `smallint` sin un `cast` explícito del lado del llamador (probado contra `App_dev`). |

Decisiones menores (documentadas también en el reporte de la tarea):

- `SHIFT_NOT_SUPERVISABLE`, `SUPERVISION_NOT_EDITABLE` (códigos nuevos, no están en `06` sección
  15): mismo criterio que `SHIFT_NOT_EDITABLE` para `shifts`, pero para el turno (al asignar una
  supervisión) y para la propia supervisión (al cancelarla, marcarla no realizada, iniciarla o
  cerrarla fuera de su estado válido), respectivamente.
- `SUPERVISION_NOT_FOUND` (código nuevo): simétrico a `SHIFT_NOT_FOUND`/`ASSIGNMENT_NOT_FOUND` para
  "esa fila no existe" -- `06` sección 12 solo había acuñado `NOT_YOUR_SUPERVISION` para "existe
  pero no es tuya".
- `ALREADY_STARTED`/`NOT_STARTED`/`CANCEL_REASON_REQUIRED`/`REASON_REQUIRED`/`ALREADY_ASSIGNED`
  (todos ya existentes en `06` sección 12 o 15, sin texto propio en algunos casos): reutilizados
  con el mismo significado que tienen en asistencia/asignaciones, aplicados al dominio de
  supervisión.
- `SELF_RATING_NOT_ALLOWED` (código nuevo, **PROPUESTO**, no CONFIRMADO): CB-13 de
  `08_Fases_y_Backlog.md` ("Supervisor asignado a un turno donde también trabaja como empleado")
  pide que `rate_employee` rechace `assignment.employee_id = supervisor_id` -- se implementó
  porque la fila del backlog ya trae el detalle exacto de implementación, pero queda marcada como
  pregunta abierta para que Mike la confirme o la descarte (ver el reporte de la tarea).
- El upsert de `rate_employee` no fija `updated_by` en el `insert` inicial, solo en la rama
  `on conflict do update` (mismo criterio que `assign_employee`, 0024).
- `mark_supervision_not_done` no exige ninguna capacidad para O/A (`06` sección 12: "S (propia);
  O, A", sin capacidad después de la coma, a diferencia de `assign_supervision`/
  `cancel_supervision`) -- mismo criterio que `set_assignment_notes` (0026) para su rama de
  owner/admin.
- `v_supervisions_admin`/`v_my_supervisions` (`create or replace view`, columnas nuevas al final,
  SUP-006, completa lo que faltaba de DB-013 para ADM-13, ADM-15, SUP-02, SUP-03, SUP-07, SUP-08 de
  `05_Pantallas_y_Navegacion.md`): `v_supervisions_admin` suma `start_time`/`end_time`/
  `starts_at`/`ends_at` (franja del turno), `criteria_snapshot` y `assigned_employees_count`
  (empleados asignados vigentes del turno, para "calificaciones cargadas / empleados", ADM-13).
  `v_my_supervisions` suma `site_city`/`site_latitude`/`site_longitude`/`site_contact_name`/
  `site_contact_phone`/`site_access_instructions`/`site_building_hours`/`site_phone_restricted`/
  `site_photos_not_allowed`/`site_restrictions_notes` (dirección con enlace a mapas, contacto de la
  sede, instrucciones de acceso y restricciones que pedía SUP-03) y agrega `check_in_at` por
  empleado dentro de `assigned_employees` ("inicio real").

Detalle completo en `supabase/tests/0029_rpc_supervisions.test.sql` (77 aserciones: las siete RPC,
todos sus códigos de error, permisos por rol, la advertencia `SUPERVISES_OWN_SHIFT`, la ventana de
edición de P-083 (incluido CB-14, "supervisor intenta calificar al día siguiente" -- turno y fin
de supervisión de ayer, `RATING_WINDOW_CLOSED` para el supervisor y edición sin ventana para O/A),
la autocalificación rechazada de CB-13, la negativa del empleado sobre `ratings`/`rate_employee`
(P-084) y las columnas nuevas de las dos vistas).

## Storage: buckets `avatars` y `branding` (04 sección 7.3, migración `0014`, DB-016, ADR-016)

| Bucket     | Ruta                      | Límite | Tipos                                                                                              | Lectura                                                                         | Escritura                                                                     |
| ---------- | ------------------------- | ------ | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `avatars`  | `{profile_id}/{uuid}.jpg` | 2 MB   | `image/jpeg`                                                                                       | Pública por URL (`/object/public`); listar: propia carpeta u owner/admin (0030) | Propio (primer segmento del path = `auth.uid()`, perfil activo) u owner/admin |
| `branding` | `logo.{ext}`              | 1 MB   | PNG, JPEG, WebP (sin SVG desde 0030, SEG-02; decisión menor original: el modelo dice "logo.{ext}") | Pública                                                                         | Owner y admin                                                                 |

Políticas sobre `storage.objects` (RLS ya habilitada de fábrica por Supabase en esa tabla; esta
migración solo agrega las políticas de estos dos buckets), con `(storage.foldername(name))[1]`
para extraer el primer segmento del path de `avatars`.

**Hallazgo verificado en `App_dev` (no documentado en `04`):** Supabase agrega de fábrica un
trigger `storage.protect_delete()` sobre `storage.objects` que rechaza cualquier `delete` SQL
directo ("Direct deletion from storage tables is not allowed. Use the Storage API instead."),
independientemente de RLS. Las políticas de `delete` de esta migración se verifican contra
`pg_policies` en los tests, no con un `delete` real.

Detalle completo en `supabase/tests/0014_storage_buckets.test.sql` (19 aserciones).

## Índices (04 sección 8, migración `0015`, DB-018)

Los diecisiete índices de la sección 8 del modelo **ya existían**, creados en la misma migración
que la tabla a la que pertenecen (`0003` a `0010`, cada una con su bloque "Índices de 04 sección
8" -- ver las secciones de arriba). `0015_indexes.sql` no agrega ningún índice nuevo: queda solo
para completar el número de la sección 11 del modelo, con un comentario que lista cada índice y
su migración de origen, y un test (`supabase/tests/0015_indexes.test.sql`, 17 aserciones con
`has_index`) que confirma que los diecisiete siguen existiendo.

## Endurecimientos (migración `0016`, "endurecimientos pendientes" de `04` sección 11, sin tarea `DB-0xx` propia)

Cuatro correcciones sobre lo ya aplicado, revisadas y priorizadas por Mike en el tramo B de
P04.5:

1. **`search_path` fijo** en `app.set_updated_at()`, `app.local_ts(date, time)` y
   `app.valid_weekdays(smallint[])` (las tres funciones de `0001` que habían quedado sin él,
   lección de P04.1). Con `alter function`, **no** recreándolas: `local_ts` la usan las columnas
   generadas `shifts.starts_at`/`ends_at` y `valid_weekdays` el check `services_weekdays_check`.
2. **Formato de documentos:** `clients.cuit` y `employees.cuil` (misma regla, decisión menor: el
   modelo no describe el formato de `cuil`) 11 dígitos (`check (... ~ '^[0-9]{11}$')`, columnas
   nullable, el check permite `null`); `employees.dni` solo dígitos, sin largo fijo (el modelo no
   lo da). Las tres tablas estaban vacías al aplicar la migración: entraron sin `not valid`.
3. **El hook exige usuario activo** -- ver la sección "Hook de Auth" más arriba.
4. **`app.sync_assignment_window`** filtra `removed_at is null` al recalcular las asignaciones de
   un turno cuyo horario cambió -- ver la sección "Servicios, turnos y asignaciones" más arriba.

Los cuatro se probaron antes en transacciones deshechas contra `App_dev`. Detalle completo en
`supabase/tests/0016_hardening.test.sql` (21 aserciones).

## Grants (migración `0017`, DB-017)

Hasta esta migración, `anon` y `authenticated` tenían `DELETE,INSERT,REFERENCES,SELECT,TRIGGER,
TRUNCATE,UPDATE` sobre las 25 tablas de negocio y las diez vistas de `0011` -- el ACL por defecto
del esquema `public` que Supabase deja provisionado (nota de seguridad de `0003`), nunca tocado
porque RLS (`0012`) ya negaba el acceso real fila por fila. `0017_grants.sql` revoca todo, de los
dos roles, sobre todo lo de `public`, y otorga desde cero exactamente lo que corresponde:

- **`anon`:** únicamente `select` en `v_public_branding` y `select` en las columnas `id`, `name`,
  `logo_path`, `support_phone` de `company_settings` (`id` agregada porque `v_public_branding` y
  la consulta directa filtran por `where id = 1`: Postgres exige privilegio de columna también
  sobre las que aparecen en el `where`, no solo en el `select`). A diferencia de `profiles`/
  `clients` (ver más abajo), acá el grant de columna sí logra la restricción real: `company_settings`
  es un singleton, sin el conflicto "propio vs. otro caso" que tienen esas dos tablas.
- **`authenticated`:** `select` en todas las tablas y vistas (RLS decide qué filas ve cada quien);
  `insert`/`update`/`delete` solo en las tablas con escritura directa según `04` sección 7.2 (no
  "RPC") -- las tablas "RPC only" (`user_roles`, `admin_capabilities`, `shifts`,
  `attendance_records`, `attendance_notices`, `shift_tasks`, `supervisions`,
  `supervision_attendance`, `ratings`, `security_events`) quedan sin ningún privilegio de
  escritura, capa adicional de defensa en profundidad sobre la ausencia de política en `0012`.
- **Columnas de `profiles`:** el `grant update` es amplio (todas las columnas editables), porque
  owner/admin necesitan poder editar cualquier columna de cualquier perfil por la misma vía
  (`from('profiles').update(...)` directo) que usa el propio usuario para editar su contacto. El
  candado real de "propio, no admin: solo `contact_email`/`phone`/`avatar_path`/
  `location_consent_at`/`last_seen_changes_at`" lo aplica el trigger nuevo
  `app.enforce_profile_self_update_columns` (`before update on profiles`), que compara `old` contra
  `new` y rechaza (`FORBIDDEN`) si cambió alguna columna fuera de esa lista, cuando quien edita es
  la propia persona (`auth.uid() = old.id`) y no es owner/admin. **Es un límite real de Postgres,
  no una decisión de diseño:** un `grant` es por rol de sesión (`authenticated`), no por rol de
  aplicación ni por fila, así que no hay forma de que el mismo rol tenga "todas las columnas para
  este caso, cinco columnas para aquel otro" solo con `grant`.
- **`assignments.notes`:** acá sí alcanza con `grant update (notes)` solo, sin trigger: owner y
  admin nunca actualizan `assignments` directo (siempre por RPC, ninguna aún escrita), así que no
  hay otro caso que necesite más columnas por esa vía.
- **`execute`** de las tres RPC de `0013`: revocado de `anon`, concedido a `authenticated` (mismo
  patrón que el hook de `0003`).

**`alter default privileges` para tablas y vistas futuras -- pregunta resuelta por Mike.** El
reporte del tramo A dejó abierta la pregunta de si convenía un `alter default privileges` o si la
regla quedaba en "cada migración nueva se ocupa de sus grants". Mike decidió agregar el `alter
default privileges`: la alternativa de que cada migración se acuerde, siempre, sin excepción, es
frágil -- un solo olvido deja una tabla nueva completamente expuesta a `anon` hasta que alguien lo
note. Desde `0017_grants.sql`, toda tabla o vista nueva de `public` creada por el rol `postgres`
(el dueño real de las tablas que aplican las migraciones, verificado con `select tableowner from
pg_tables`) nace **sin ningún privilegio para `anon`** y **con `select` para `authenticated`**
-- RLS sigue siendo, como siempre, la que decide qué filas se ven; este default no reemplaza
escribir la política de la tabla nueva, solo evita que quede expuesta mientras tanto. Hizo falta
un `revoke all ... from authenticated` explícito antes del `grant select`: los `alter default
privileges` de Postgres se acumulan (pueden convivir varias entradas para el mismo rol), y
Supabase ya deja provisionado un default de "todo" para `authenticated`; sin el `revoke` antes,
el `select` nuevo quedaba sumado al "todo" viejo, sin ningún efecto real (se detectó con un test
que crea una tabla nueva dentro de la transacción de prueba y verifica sus privilegios). Los
privilegios de **escritura** (`insert`/`update`/`delete`) para `authenticated` siguen siendo
decisión explícita de cada migración nueva: no tiene sentido un default ahí, porque la mayoría de
las tablas de negocio de los módulos futuros van a ser "RPC" (sin escritura directa), igual que la
mayoría de las de la Base.

Detalle completo en `supabase/tests/0017_grants.test.sql` (14 aserciones: ACL de `anon`/
`authenticated` por catálogo, el trigger de columnas de `profiles`, el `alter default privileges`
probado con una tabla creada dentro de la transacción de prueba).

## Datos de ejemplo: seeds y tipos (DB-019, DB-020, DB-021, P04.6)

Con `0001` a `0018` aplicadas, F4 tiene datos de verdad para probar contra `App_dev`. Tres piezas:

- **`supabase/seed.sql`** (DB-019): datos ficticios de staging (04 sección 10). Idempotente --
  trunca en cascada lo que vuelve a poblar (`clients`, `employees` y todo lo que cuelga de ellos
  por FK), así que correrlo de nuevo sobre `App_dev` no duplica nada.
- **`scripts/seed-dev.ts`** (DB-019): crea (o reutiliza, si ya existen) las 14 personas en
  `auth.users` por la Admin API -- nunca por SQL. Sin dependencias de línea de comandos: lee
  `.env.local` con la flag nativa de Node `--env-file`.
- **`supabase/seed-prod.sql`** (DB-020): mínimo y parametrizado para `App` (producción, F20).
  **Nunca se corre desde este repositorio ni por ningún agente**: queda escrito y probado por su
  lógica (misma estructura que `seed.sql`, revisada contra `App_dev` con `rollback` en vez de
  `commit`), pero lo ejecuta Mike a mano el día de F20, después de crear el usuario dueño en Auth
  (panel de Supabase o `scripts/seed-dev.ts` apuntado a `App` con una sola fila).

Orden de ejecución (`pnpm db:seed`, que encadena los dos pasos; o por separado):

```bash
pnpm db:seed:users   # scripts/seed-dev.ts -- crea las 14 personas en Auth
pnpm db:seed:data    # supabase db query --linked -f supabase/seed.sql -- carga el resto
```

`seed.sql` corta con un mensaje claro (`raise exception` con las 14 personas contadas) si se corre
antes que `seed-dev.ts` contra el mismo proyecto.

**Qué carga `seed.sql`:** el dueño (`extserviciosapp@gmail.com`, P-099), la administradora Andrea
Ríos (siete capacidades en `true`), las supervisoras Paula Lemos y Noelia Vera, diez empleados,
seis clientes con 13 sedes en total (Grupo Norte 3, Clínica del Parque 2, Oficinas Delta 4,
Logística Central 2, Estudio Paredes 1, Textil Morán 1), un contacto principal por cliente, una
plantilla de checklist por cliente (cinco ítems cada una), cuatro criterios de calificación, trece
feriados nacionales del año en curso (nueve de fecha fija y los cuatro trasladables de la Ley
27.399 artículo 6, ya con el traslado aplicado -- ver la decisión menor de "Feriados" más abajo),
dieciséis servicios (diez con un
empleado fijo asignado, seis sin -- a propósito, para poblar el derivado "sin cubrir" de
`v_shifts_board` con datos reales) y los turnos que esos servicios generan para los últimos 14
días corridos más el resto del mes actual y todo el mes siguiente (todo relativo a `app.today()`,
nunca a una fecha fija: el archivo sirve igual sin importar cuándo se corra). Los turnos pasados
con empleado fijo quedan `completed` con asistencia completa (fichada por el propio empleado); los
sin empleado fijo quedan `cancelled` ("sin personal disponible"); los futuros quedan
`assigned`/`scheduled` según tengan o no empleado.

**Escenarios de "hoy" (03 sección 14.3):** cinco turnos puntuales adicionales (`service_id null`,
no compiten por empleado con los turnos recurrentes porque el bloque de generación excluye el día
de hoy) que cubren los estados que pide la sección 14.3 -- en curso con supervisión en curso
(María Gómez, Grupo Norte–San Isidro, supervisada por Paula Lemos), sin registro (Carlos Medina,
Logística Central–Munro, franja ya vencida), ausencia avisada (Diego Fabbri, mismo cliente),
próximo (Patricia Núñez, Estudio Paredes, franja calculada dinámicamente desde la hora real de
Argentina al momento de correr el archivo) y completado (Rocío Aguirre, Oficinas Delta–Olivos).
Más dos supervisiones `completed` en días pasados, cada una con su calificación.

**Decisiones menores tomadas para este paquete** (fuentes: `Mockup/screens_personas.py`,
`screens_planificacion.py`, `screens_asistencia.py`, `screens_incidencias.py`,
`screens_reportes.py`, `screens_sistema.py` -- el código Python que genera el mockup real, según
`01_Auditoria_Inicial.md` la fuente más precisa de datos):

- El mockup solo nombra **nueve** empleados con legajo (María Gómez, Juan Pérez, Sofía Ruiz,
  Carlos Medina, Lucía Torres, Rocío Aguirre, Valeria Paz, Diego Fabbri, Martín Sosa); 04 sección
  10 pide diez. Se agregó **Patricia Núñez** (legajo 045) con el mismo estilo.
- **Textil Morán** (uno de los seis clientes que pide 04 sección 10) no aparece en ningún archivo
  del mockup: se completó con una sede ficticia (San Martín) y un contacto de estilo consistente.
- Las direcciones de sede que sí aparecen en el mockup se usaron tal cual (San Isidro/Av.
  Centenario 1450, Clínica del Parque–Martínez/Av. Santa Fe 1234, Oficinas Delta–Vicente
  López/Laprida 820); el resto son ficticias, con criterio de zona norte del GBA.
- **Feriados:** los de fecha fija del calendario nacional argentino más los cuatro trasladables de
  la Ley 27.399 artículo 6 (Güemes 17/6, San Martín 17/8, Diversidad Cultural 12/10 y Soberanía
  Nacional 20/11), con el traslado a lunes ya aplicado en SQL (martes o miércoles -> lunes
  anterior; jueves o viernes -> lunes siguiente; sábado, domingo o lunes -> sin cambio) -- misma
  regla que `movableHoliday` en `src/features/settings/nationalHolidays.ts` (P07.3). Corregido en
  P07.5: la versión anterior cargaba los cuatro trasladables en su fecha literal (sin trasladar) y
  omitía a Güemes; en `App_dev` esto había dejado dos "Día de la Soberanía Nacional" activos en
  2026 (20/11, mal, y 23/11, el correcto por ley) -- se le dio de baja lógica al del 20/11. Se
  siguen omitiendo los móviles atados a la Pascua (Carnaval, Viernes Santo), cuyo cálculo depende
  del algoritmo de Gauss -- fuera de alcance de este seed, sin efecto real porque todos los
  servicios nacen con `works_on_holidays = true`.
- **Emails ficticios** bajo `@extendiendoservicios.com` (P-010: login por email real, "real o
  provisto por la empresa"; sin mapeo por DNI). Contraseña inicial compartida, obligatoria en
  `SEED_DEV_PASSWORD` (`.env.local`, que git ignora) y **sin valor por defecto a propósito**: los
  datos de estas cuentas son ficticios, pero el acceso a `App_dev` no lo es. Este repositorio es
  público y `App_dev` es el backend de `dev.extendiendoservicios.com`, así que una contraseña
  escrita acá quedaría publicada de forma permanente en el historial de git, y es la de una
  cuenta con rol `owner` de un proyecto vivo. Si la variable falta, `scripts/seed-dev.ts` corta
  y explica cómo cargarla.
- **CUIT/CUIL/DNI ficticios**, sin relación con documentos reales.

**DB-021 (generación de tipos y verificación de diff en CI):** el paso ya estaba escrito en
`.github/workflows/ci.yml` (INFRA-016, P03.3), condicionado a que existan migraciones y tests --
desde `0001`/TEST-001 (P04.1) esa condición ya se cumple, así que el paso se activa solo, sin
tocar el workflow. `pnpm db:types` corrido dos veces seguidas contra `App_dev` (con `0001` a
`0018` aplicadas) da el mismo archivo byte a byte las dos veces: sin diferencia contra lo ya
commiteado en `38006f1` (P04.5) tampoco -- ese commit ya había regenerado `database.types.ts`
después de aplicar `0011` a `0017`, y la migración `0018` (un índice) no cambia el esquema que
expone PostgREST, así que el archivo queda igual.

## Rendimiento (migración `0018`, DB-024)

Revisión pedida por DB-024: `explain (analyze, buffers)` sobre las vistas del tablero, con un
seed ampliado a volumen real -- el `seed.sql` normal (mes actual y siguiente, ~629 turnos) más un
año adicional hacia atrás generado ad hoc para la prueba (mismo patrón que el bloque 9 de
`seed.sql`, sin quedar en el repositorio: se cargó, se midió y se descartó volviendo a correr
`seed.sql`, que trunca y repuebla el conjunto normal). Con eso, `App_dev` llegó a **4629 turnos**
y **~2900 asignaciones** al momento de medir.

**Hallazgo:** `v_shifts_board` (`0011_views.sql`) calcula `assigned_count`/`present_count`/
`finished_count`/`absent_count`/`delayed_count` con una subconsulta lateral
(`... from public.assignments a where a.shift_id = sh.id`) que filtra por estado **dentro** de
cada `count(*) filter (where ...)`, no en el `where` de la subconsulta: necesita ver todas las
asignaciones del turno, vigentes o quitadas. El único índice que ya existía sobre
`assignments.shift_id` (`assignments_shift_id_idx`, 0007) es **parcial** (`where removed_at is
null`), así que Postgres no podía usarlo para esta subconsulta -- se veía como
`Seq Scan on assignments ... Rows Removed by Filter: 2894`, repetido una vez por cada turno del
resultado (`loops=9`, `loops=20` en los dos casos probados: crece con el volumen total de
`assignments`, no con el tamaño del resultado, justo lo que un año de datos deja ver y un seed
chico no). Ejemplo antes/después sobre la misma consulta (turnos activos de una franja de tres
días):

|                              | Antes (sin índice)        | Después (`assignments_shift_id_all_idx`)        |
| ---------------------------- | ------------------------- | ----------------------------------------------- |
| Plan de la subconsulta       | `Seq Scan on assignments` | `Index Scan using assignments_shift_id_all_idx` |
| `Buffers` de esa subconsulta | `shared hit=1060`         | `shared hit=54`                                 |
| `Execution Time` total       | `6.752 ms`                | `1.076 ms`                                      |

**Corrección:** `0018_performance_shifts_board.sql` agrega `assignments_shift_id_all_idx` (btree
simple sobre `assignments (shift_id)`, sin predicado) -- complementa a `assignments_shift_id_idx`
(sigue siendo el mejor índice para "asignaciones vigentes de este turno"), no lo reemplaza. Test
pgTAP en `supabase/tests/0018_performance_shifts_board.test.sql` (3 aserciones: el índice existe,
tiene definición, no es parcial).

**Resto de las vistas revisadas (sin cambios, ya usaban los índices de 04 sección 8 sin `Seq
Scan` sobre tablas grandes):**

- `v_assignments_board` (filtrado por `employee_id` + rango de fecha, pantalla "Mi día"):
  `Bitmap Heap Scan` sobre `assignments_employee_id_shift_date_idx` y `Index Scan` sobre
  `shifts_shift_date_idx`/`attendance_records_assignment_id_idx`.
- `v_my_day` (como un empleado, vía `request.jwt.claims`): `Index Scan` sobre
  `assignments_employee_id_shift_date_idx`, `shifts_shift_date_idx` y
  `shift_tasks_shift_id_position_idx`.
- `v_supervisions_admin` (rango de un mes): arranca por un `Seq Scan on profiles` de 14 filas
  (la tabla completa de personas, trivial a cualquier escala razonable de personal) y de ahí usa
  `supervisions_supervisor_id_status_idx`; sin volumen de supervisiones no hay nada que optimizar
  todavía.
- `v_clients` (listado completo con conteos): `Seq Scan on clients` (6 filas, correcto para un
  listado completo) más `Index Scan` sobre `sites_client_id_idx`/`services_client_id_idx`.

### `generate_shifts`: mes típico en menos de 10 segundos (criterio de F10, P10.1)

Medición pedida por `08_Fases_y_Backlog.md` (F10, criterio de aceptación): "un mes típico del
relevamiento (60 clientes, varias sedes, franjas mañana y tarde) se genera en menos de 10
segundos". Se armó un fixture ad hoc (no quedó en el repositorio: se corrió dentro de una
transacción con `rollback` contra `App_dev`, mismo patrón que las mediciones de DB-024) con **60
clientes, 2 sedes por cliente y 2 servicios por sede** (mañana 08–12, tarde 14–18, lunes a
viernes) -- **240 servicios** en total, cada uno con una plantilla de checklist propia de 5 ítems
por cliente (60 plantillas). `generate_shifts(2199, 4)` (abril, 22 días hábiles) creó **5632
turnos** (con su copia de checklist cada uno; el excedente sobre los 5280 esperados de la fixture,
240 × 22, son servicios reales de `App_dev` que también caen en ese mes -- ver la nota sobre
`generate_shifts` en la sección "RPC de turnos" más arriba) en **6,06 segundos**
(`clock_timestamp()` antes y después de la llamada, medido con `App_dev` en uso normal, sin
ventana de mantenimiento). Dentro del margen de 10 segundos que pide el criterio de aceptación.
No hizo falta ningún índice adicional para esta RPC: usa `shifts_service_id_shift_date_key`
(0007, unicidad parcial ya existente) para el chequeo de "ya existe" y los índices de `clients`/
`sites` por `client_id` (0005) para los `join` de cliente/sede activos.

## Ventana de revocación (migraciones `0020`, `0022`, P07.1)

Decisión de Mike del 23 sep 2026 (ver `12_Registro_de_Progreso.md`), alternativa **(b) + (a)**
frente al hallazgo de P06.2: revocar una sesión, quitar un rol o desactivar a alguien **no** tenía
efecto inmediato. `04` sección 7.1 explica el porqué (PostgREST valida el JWT por firma y
vencimiento, no contra `auth.sessions`): un `access_token` ya emitido seguía leyendo y escribiendo
con sus claims viejos hasta que expiraba.

- **(a)** `jwt_expiry` baja de 3600 a **900** segundos en `supabase/config.toml`: acota a 15
  minutos, como mucho, la demora en que un cambio de rol o capacidad se refleje.
- **(b)** cierra el caso más grave (una persona desactivada) con efecto **inmediato**, sin esperar
  a que el token expire: `app.current_profile_active()` (`0020_permission_functions_active_check.sql`)
  hace una lectura por clave primaria de `profiles.is_active`/`deleted_at` para `auth.uid()`,
  `stable` y `security definer`. `app.has_role`/`app.has_capability` (y por herencia
  `app.is_admin`, `app.require_role`, `app.require_admin`, `app.require_capability` -- y con eso,
  toda RPC y toda política RLS que pase por alguna de esas funciones) exigen ahora también que el
  perfil siga activo. Ninguna de esas llamadas depende de una columna de la fila que se está
  evaluando (siempre son literales, por ejemplo `app.has_role('supervisor')`), así que Postgres
  las reconoce como "pseudo-constantes" y las evalúa **una vez por consulta**, no una vez por
  fila -- no hizo falta reescribir las políticas de `0012` con el patrón `(select ...)` que sí
  hace falta para expresiones que dependen de la fila (por ejemplo `auth.uid() = tabla.columna`).

**Lo que `0020` no alcanzaba a cubrir, corregido en `0022_own_row_policies_active_check.sql`:**
verificado en vivo contra `App_dev` (crear una persona, desactivarla, y comprobar con el mismo
token si `GET /rest/v1/profiles?id=eq....` seguía devolviendo su fila), las políticas de "acceso a
la fila propia" que **no** pasan por ninguna función de rol (`profiles_select_own`,
`profiles_update_own`, `user_roles_select_own`, `admin_capabilities_select_own`,
`employees_select_own`, `employee_client_permissions_select_own`,
`employee_availability_select_own`, `employee_leaves_select_own` -- todas comparan `auth.uid()`
directo contra una columna, porque ver los datos propios no exige ningún rol puntual) seguían
dejando pasar a una persona recién desactivada. `app.current_uid()` devuelve `auth.uid()` solo si
`app.current_profile_active()` es verdadero, si no `null` -- y `null = cualquier_columna` nunca es
verdadero en SQL, así que la política deja de matchear filas. Las ocho políticas de arriba se
recrearon (`drop policy` + `create policy`, no existe `create or replace policy`) con
`app.current_uid()` en vez de `auth.uid()`. El resto de las políticas de "propio" que ya combinan
`auth.uid()` con `app.has_role(...)`/`app.is_admin()` en la misma condición (por ejemplo
`assignments_update_own_notes`, `attendance_records_select_employee`, `supervisions_select_own`)
no se tocaron: ya quedaron cubiertas por el cambio de `0020`.

**Costo medido** (`explain (analyze, buffers)`, como una empleada del seed, antes/después de
`0020`, sobre `select * from public.shifts` -- 629 filas escaneadas, 40 visibles): `Buffers:
shared hit` sube de `1558` a `2208` (+41,7 %), consistente con una lectura extra por fila
(`app.current_profile_active()`, una búsqueda por clave primaria contra `profiles`, siempre en
caché). El tiempo de ejecución no mostró una diferencia consistente entre corridas (250-570 ms en
las dos versiones): el ruido de la conexión por el _pooler_ domina por sobre el costo real
agregado a esta escala. El costo crece linealmente con las filas escaneadas, no con las
visibles -- a vigilar si algún listado llega a escanear tablas de decenas de miles de filas antes
del filtro de RLS.

**Pendiente de P04.6/P04.7, resuelto en el mismo paquete:** `app.enforce_profile_self_update_columns`
(`0017`) pasa a `security definer` (`alter function`, sin tocar el cuerpo) -- antes,
`service_role` no podía actualizar `profiles` por PostgREST (`permission denied for schema app`,
porque el trigger llamaba a `app.is_admin()` sin tener `usage on schema app`). Necesario para que
`deactivate_user`/`reactivate_user` de la Edge Function `admin-users` (ver más abajo) puedan tocar
`profiles.is_active`/`deleted_at` directo.

Tests: `supabase/tests/0020_permission_functions_active_check.test.sql` (12 aserciones: perfil
activo funciona igual que antes, perfil inactivo pierde el acceso con el mismo token, se reactiva
sin necesitar un token nuevo, `service_role` puede actualizar `profiles`) y
`supabase/tests/0022_own_row_policies_active_check.test.sql` (8 aserciones, mismo patrón sobre las
ocho políticas de "propio").

## Edge Function `admin-users` (04 sección 7.1, 06 sección 2.1, ADR-005, USERS-001 a USERS-006)

`supabase/functions/admin-users/index.ts` (Deno). Única función del proyecto que usa la clave
`service_role` (excepción explícita a ADR-004): crear usuario, resetear contraseña, cambiar email
de login, cerrar sesiones, desactivar y reactivar. Nunca reimplementa algo que ya hace una RPC
`security definer` (`0013_rpc_users.sql` sigue siendo el único lugar donde se tocan
`user_roles`/`admin_capabilities` desde el cliente autenticado).

- **Quién puede llamar cada acción, y con qué usuario objetivo**, tal cual `06_API.md` sección
  2.1: owner siempre; admin con `manage_users` solo sobre personas que no tengan (ni vayan a
  tener) el rol `owner` ni `admin`, y solo con roles `employee`/`supervisor` al crear.
  `reactivate_user` es exclusiva del owner.
- **No confía en los claims del JWT del llamador** (`roles`/`capabilities`): los vuelve a leer en
  vivo de `profiles`/`user_roles`/`admin_capabilities` en cada llamada, con el mismo criterio que
  `app.current_profile_active()` -- si confiara en el JWT, sería la propia función que puede dejar
  a alguien sin acceso la que decidiría con datos potencialmente desactualizados.
- **`auth.admin.signOut()` de supabase-js no sirve para "cerrar todas las sesiones de esta
  persona"**, hallazgo verificado en vivo contra `App_dev` (ver `0021_admin_revoke_user_sessions.sql`):
  ese método usa su primer argumento como el `Authorization: Bearer` de la request a
  `/auth/v1/logout`, así que revoca la sesión **dueña de ese token**, no las de un `profile_id`
  cualquiera -- pasarle un uuid ahí manda un JWT inválido y GoTrue devuelve 401 (se veía como
  `500 INTERNAL_ERROR` en `reset_password`/`sign_out_user`/`deactivate_user`, las tres acciones
  que tienen que revocar sesión). `auth.sessions` tampoco está expuesta por PostgREST. Se agregó
  `public.admin_revoke_user_sessions(p_profile_id)`, `security definer`, que borra directo de
  `auth.sessions` -- uso exclusivo de esta Edge Function, `execute` revocado a todos salvo
  `service_role`.
- **Límite de 10 acciones por minuto por persona que actúa** (CONFIRMADO por Mike el 23 sep 2026,
  P07.0). `06_API.md` no fija cómo contarlo ni con qué código; decisión menor de esta tarea: se
  cuenta sobre `security_events` (que de todos modos ya guarda cada acción exitosa, P-104) filtrando
  por `actor_id` y una ventana de 60 segundos, en vez de sumar una tabla nueva solo para contar --
  funciona igual con varias instancias de la función corriendo en paralelo, porque todas leen y
  escriben la misma tabla de Postgres, sin estado en memoria de la función. No es perfectamente
  atómico bajo una carrera exacta de milisegundos (aceptable: es una salvaguarda contra abuso, no
  un control de concurrencia fino). Código estable nuevo, no listado en `06` sección 15:
  `RATE_LIMITED` (429, "Hiciste demasiadas acciones en poco tiempo. Esperá un minuto e intentá de
  nuevo."). Verificado en vivo contra `App_dev`: la 11ª acción de una racha (3 previas + 8) dio
  `429 RATE_LIMITED`.
- **`banned_until = infinity`** (06 sección 2.1, `deactivate_user`): la Admin API de GoTrue no
  acepta el literal `"infinity"` en `ban_duration` (espera una duración que `time.ParseDuration`
  de Go entienda). Decisión menor: se usa `"876000h"` (~100 años) como equivalente práctico.
- **`x-forwarded-for` puede traer varias IP separadas por coma** (una por cada salto de proxy);
  `security_events.ip` es `inet`, que solo acepta una. Hallazgo en vivo: sin recortar a la
  primera, el `insert` fallaba (`invalid input syntax for type inet`) y `logEvent()` se comía el
  error en silencio (mismo criterio que `app.log_sign_in()`: un fallo al auditar no puede tirar
  abajo una acción que ya se hizo de verdad) -- con lo cual ninguna acción quedaba auditada y el
  límite de acciones por minuto, que cuenta sobre esa misma tabla, nunca veía nada para contar.
- **Contrato de respuesta** (decisión menor, `06_API.md` no lo fija para la Edge Function):
  `{ data: {...} }` con `200` si sale bien; `{ error: { message, hint } }` con el status que
  corresponda al código (`401` UNAUTHENTICATED, `403` FORBIDDEN/ORIGIN_NOT_ALLOWED, `404`
  PROFILE_NOT_FOUND, `409` EMAIL_IN_USE/DNI_IN_USE/LAST_OWNER, `429` RATE_LIMITED, `500`
  INTERNAL_ERROR) si no.
- **Origin**: lista blanca en `supabase/functions/_shared/cors.ts` (local, `dev.` y `app.`). Si
  viene declarado y no está en la lista, `403 ORIGIN_NOT_ALLOWED` antes de tocar cualquier dato.
  Sin `Origin` (llamadas de servidor a servidor, no hay nada que verificar) sigue de largo.
- **Estado parcial en `create_user`**: si falla el `insert` en `employees`/`user_roles`/
  `admin_capabilities` después de que el usuario ya se creó en Auth, no hay forma confiable de
  deshacerlo (`auth.admin.deleteUser` falla por diseño mientras exista la fila de `profiles`
  referenciada -- P-014/P-105, nada se borra físicamente). Se minimiza el caso más común
  (DNI repetido) chequeándolo antes de crear el usuario en Auth; si igual falla algo después, el
  `profile_id` para revisar a mano queda en el log de la función (`console.error`), no en la
  respuesta -- ver el punto siguiente.
- **`INTERNAL_ERROR` (500) siempre con un mensaje genérico en español, nunca vacío** (corregido en
  P07.5, defecto de P07.4): antes, `errors.internal(mensaje)` le devolvía a quien llama el
  `mensaje` técnico crudo (el de Postgres/PostgREST, o el de `auth.admin.*`), que en un caso
  concreto (ver el punto de abajo) llegaba directamente VACÍO. Ahora `errors.internal(detalle)`
  siempre construye la respuesta con "Ocurrió un error inesperado. Intentá de nuevo en unos
  minutos." y deja el `detalle` técnico en el log de la función con `console.error` -- nunca en
  la respuesta al cliente (ni detalles de esquema, ni el `profile_id` de un alta a mitad de
  camino, ni nada de Postgres).
- **Bloqueante de P07.4, corregido en P07.5: conteo de dueños activos en `deactivate_user`**.
  `user_roles` tiene DOS claves foráneas hacia `profiles` (`profile_id` y `granted_by`,
  `0003_profiles_roles_capabilities.sql`): el `select('profile_id, profiles!inner(...)')` del
  conteo de dueños activos (para la regla del último dueño, P-017) no le decía a PostgREST cuál
  de las dos usar para el embed, así que devolvía `PGRST201` (ambigüedad) para CUALQUIER intento
  de desactivar a alguien con rol `owner` -- y como además esa consulta usa `head: true`
  (`count: 'exact'`), el `message` del error de PostgREST llegaba vacío, agravando el defecto de
  arriba: la función respondía `500 INTERNAL_ERROR` con mensaje vacío en vez de `409 LAST_OWNER`.
  Mismo patrón que ya documentaba `fetchUsers` en `src/api/users.ts`: se corrige con el hint del
  nombre de la restricción, `profiles!user_roles_profile_id_fkey!inner(...)`. Encontrado por la
  suite e2e `tests/e2e-users/last-owner-cannot-be-deactivated.spec.ts` (P07.4), verificado en vivo
  contra `App_dev` (desactivar al único dueño del seed vuelve a dar `409 LAST_OWNER`) y cubierto
  ahora también por un test Deno sin base real (`actionDeactivateUser` con un cliente simulado,
  ver más abajo).

Tests Deno en `supabase/functions/admin-users/index.test.ts` (`deno test`, sin Docker ni el
proyecto vinculado; TEST-004, ampliados en P07.5). Dos capas:

- `handleRequest` con requests reales, sin base de Postgres real detrás: CORS, sin
  `Authorization`, método distinto de `POST`, Origin no permitido.
- Las funciones de cada acción (`actionCreateUser`, `actionDeactivateUser`,
  `requireOwnerOrManageUsers`, etc. -- exportadas para esto, sin cambiar su comportamiento),
  llamadas directo con un cliente de Supabase simulado que solo entiende la consulta puntual de
  cada escenario (por tabla y por las columnas del `select`, no un mock genérico de PostgREST):
  un admin sin `manage_users` no puede actuar (`FORBIDDEN`), el dueño crea un administrador con
  sus siete capacidades, y no se puede desactivar al último dueño (`LAST_OWNER`, el mismo defecto
  de arriba, cubierto también acá para que no vuelva a filtrarse sin que un test lo note).

El límite de acciones por minuto y el registro en `security_events` se siguen verificando en vivo
contra `App_dev` (crear una persona, desactivarla con el owner, comprobar que su token vigente
deja de leer, reactivarla, confirmar `exp - iat = 900` en un token nuevo, y superar el límite de
10 acciones por minuto, P07.1) -- mockear esa parte se descartó por el riesgo de que el mock
oculte un error real de integración (pasó justamente con el hallazgo de `auth.admin.signOut()` de
arriba). `ci.yml` no corre estos tests Deno (pendiente para `infra-devops`, ver el reporte de
P07.1): el paso propuesto es `deno test --allow-env --allow-net
supabase/functions/admin-users/index.test.ts` después de que exista Deno en el runner.

`supabase/functions/admin-users/index.ts` y `.test.ts`, además de `_shared/cors.ts`, corren en
Deno (no en el proyecto de TypeScript de Vite): excluidos de `eslint.config.js` (`ignores`) y de
`vitest.config.ts` (`exclude`), verificados con `deno check`/`deno test`.

## Correcciones de P18.6: permisos recortados, rendimiento de la RLS y Edge Function (migración `0030`)

Una sola migración, `0030_p18_6_permisos_y_rendimiento.sql`, cierra los defectos que dejaron la
matriz de permisos (P18.3, `tests/permissions/`), la revisión de seguridad (`docs/security-review.md`)
y la prueba de carga (P18.4). pgTAP: `supabase/tests/0030_p18_6_permisos_y_rendimiento.test.sql`
(91 aserciones), `0031_p18_6_service_role_funciones_de_vistas.test.sql` (10) y los tests de `0002`, `0004`, `0012` (cuatro archivos), `0014` y `0023`, que se
ajustaron a lo nuevo.

### Datos recortados para empleado y supervisor (DEF-P03, P04, P05, P06; decisión de Mike)

RLS filtra filas, no columnas. En vez de dejarle a empleado y supervisor la fila entera de lo
ajeno, **esas filas dejan de leerse de la tabla base** y se leen por vistas que solo exponen lo
permitido. Las filas propias siguen leyéndose completas.

| Antes                                                                                        | Ahora                                                                                                                                                                  |
| -------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `profiles`: empleado y supervisor leían compañeros y empleados de su turno (teléfono, mail)  | Se quitaron `profiles_select_employee_teammates` y `profiles_select_supervisor_team`. Se leen por `v_people_basic` (nombre y foto)                                     |
| `employees` y `v_employees`: el supervisor leía DNI, CUIL, domicilio, contacto de emergencia | Se quitó `employees_select_supervisor_team`. El supervisor solo lee su propia ficha. Nombre, foto y asistencia: `v_people_basic` y `v_my_supervisions`                 |
| `clients`: el empleado leía CUIT, domicilio administrativo y notas del cliente de su turno   | `clients_select_shift_party` quedó solo para el supervisor. El empleado lee el nombre por `v_clients_basic`. `v_my_day` ya lo trae                                     |
| `assignments`: el empleado leía las de sus compañeros (con su observación)                   | `assignments_select_employee` quedó en "las propias". Los compañeros del turno se leen por `v_shift_peers` (sin observación). El supervisor sigue viendo todo el turno |

Las vistas son `security_invoker = true` como todas, pero leen de funciones del esquema `app`
(`security definer`, sin parámetros, parten de `auth.uid()` y del rol de la sesión):
`app.people_basic()`, `app.clients_basic()`, `app.shift_peers()`. Nombre y columnas de
`v_people_basic` no cambian; `v_clients_basic (id, legal_name, trade_name)` y
`v_shift_peers (shift_id, profile_id, first_name, last_name, avatar_path)` son nuevas.

`service_role` (la clave de servicio, que usan los tests y los scripts) lee estas vistas completas, como
lee las tablas: la migración `0031_p18_6_service_role_funciones_de_vistas.sql` le da `execute` sobre las
funciones y hace que `people_basic()`, `clients_basic()` y `shift_peers()` devuelvan todas las filas
cuando el JWT es de `service_role`. Sin esto, `v_my_day` y `v_my_supervisions` daban error con esa
clave (lo detectó la matriz de permisos).

Consecuencias que se aceptaron (la matriz las refleja): `v_shifts_board`, `v_assignments_board`,
`v_clients` y `v_search` unen `clients`/`profiles`, así que el empleado ya no las ve y el supervisor
ve solo lo que sigue permitido (sus clientes y sedes). Son vistas de administración; empleado y
supervisor usan `v_my_day`, `v_my_supervisions`, `v_people_basic`, `v_clients_basic` y
`v_shift_peers`.

### Rendimiento de la RLS (DEF-P02 y `v_my_day` bajo carga)

Causa: las políticas llamaban `app.has_role(...)`, `app.is_admin()` y `app.shares_shift(shift_id)`
**fila por fila** (cada `has_role` lee el JWT y busca el perfil; `shares_shift` busca en
`assignments`), y las de `clients`/`sites` recorrían todos los turnos del cliente por cada fila.
Con 6.664 filas de `shift_tasks` eso era ~1 ms por fila. Arreglo:

- Toda función de permisos va envuelta en `(select ...)` (`(select app.has_role('employee'))`):
  Postgres la evalúa **una vez** por consulta.
- Los filtros por turno pasan de "función por fila" a "pertenece al conjunto":
  `shift_id in (select s from app.my_shift_ids() as s)`, que se calcula una vez (hashed subplan). Las
  funciones de conjuntos son `app.my_shift_ids`, `my_supervised_shift_ids`, `my_assignment_ids`,
  `supervised_assignment_ids`, `my_supervision_ids`, `supervised_client_ids`, `shared_client_ids`,
  `supervised_site_ids` y `shared_site_ids`. `app.shares_shift` y `app.supervises_shift` siguen
  existiendo (las usan las RPC).
- Se reescribieron con `alter policy` las políticas de todas las tablas (no solo las de turnos).

Medido con `explain analyze` desde la CLI contra `App_dev`, simulando a la persona (rol
`authenticated` y claims del hook), mismos datos (1.515 turnos, 6.664 tareas, 439 asignaciones):

| Consulta                                | Antes    | Después    |
| --------------------------------------- | -------- | ---------- |
| `select * from shift_tasks` (empleado)  | 6.574 ms | 86 ms      |
| `select * from shift_tasks` (doble rol) | 7.955 ms | 8 ms       |
| `v_my_day` (empleado)                   | 340 ms   | 12 a 14 ms |
| `v_my_day` (doble rol)                  | 525 ms   | 16 ms      |
| `v_my_supervisions` (doble rol)         | 380 ms   | 16 ms      |

Prueba de carga (`pnpm test:load -- --duracion=60`, 35 usuarios abriendo a la vez), `v_my_day`:

| `v_my_day` (milisegundos)      | Antes | Después |
| ------------------------------ | ----- | ------- |
| Arranque (ráfaga de 35), p50   | 4.682 | 1.714   |
| Arranque (ráfaga de 35), p95   | 7.102 | 2.509   |
| Régimen (polling de 30 s), p50 | 246   | 94      |
| Régimen (polling de 30 s), p95 | 328   | 168     |

Lo que queda del arranque ya no es la consulta (12 a 16 ms con `explain analyze`): es la cola de 35
usuarios que abren a la vez contra el pooler de una instancia chica.

### Quién puede desactivar o editar a quién (DEF-P13)

Trigger `trg_enforce_profile_admin_update_rules` (`app.enforce_profile_admin_update_rules()`),
`BEFORE UPDATE` en `profiles`, solo para sesiones de usuario (`auth.uid()` no nulo; la Edge Function
con `service_role` y el SQL administrativo quedan afuera):

- La propia fila: nadie cambia su `is_active` ni su `deleted_at` por esta vía.
- Fila ajena: un administrador no actúa sobre un administrador ni sobre un dueño (solo el dueño);
  `location_consent_at` y `last_seen_changes_at` son de cada persona; cambiar `is_active` o
  `deleted_at` exige `manage_users` (el dueño siempre la tiene); reactivar es solo del dueño; desactivar
  al último dueño activo es `LAST_OWNER`.
- Editar nombre, email de contacto, teléfono y foto de empleados y supervisores sigue siendo de
  cualquier administrador (03 sección 6: "Empleados: editar datos"). El grant por columnas de `0017`
  ya dejaba fuera el resto.

La vía normal para desactivar o reactivar sigue siendo la Edge Function `admin-users`.

### Configuración de la empresa (DEF-P01)

Trigger `trg_enforce_company_settings_columns`: una sesión que no es `owner` solo puede cambiar
`logo_path` (más `updated_by`/`updated_at`). Nombre, teléfono de soporte y texto de consentimiento
son del dueño (03 sección 6).

### Cuenta desactivada con el token vigente (DEF-P09, P10, P12)

- `holidays_select_authenticated` y `company_settings_select_authenticated` exigen
  `app.current_profile_active()`. `anon` sigue viendo `v_public_branding` (grant por columnas).
- `avatars`: insertar, actualizar y borrar en la carpeta propia usan `app.current_uid()` (nulo si el
  perfil no está activo).
- `mark_changes_seen()` responde `FORBIDDEN` si el perfil no está activo.

### Storage y funciones de la plataforma (DEF-P07 = SEG-01, SEG-02, DEF-P11 = SEG-08)

- `avatars_select_public` se quitó. Nueva `avatars_select_own_or_admin` (`authenticated`: carpeta
  propia u owner/admin). El bucket sigue siendo `public`: la app muestra las fotos con
  `getPublicUrl` (`/storage/v1/object/public/avatars/...`), que no pasa por RLS. Se comprobó que
  `src/` no usa `.list()` ni `.download()` sobre `avatars`.
- `branding` ya no acepta `image/svg+xml` (PNG, JPEG y WebP). El logo de `App_dev` está sin cargar
  (`logo_path` nulo) y el seed no trae SVG, así que no hubo nada que migrar.
- `public.rls_auto_enable()` (la crea la plataforma): `revoke execute ... from public, anon,
authenticated`.

### `v_my_day` incluye los turnos cancelados (DEF-01)

Se quitó `sh.status <> 'cancelled'`. El indicador para el front es **`shift_status = 'cancelled'`**
(columna que ya existía). Además `changed_since_last_seen` se enciende al cancelar (el cambio es
ajeno). Mismas columnas y mismo orden. Las RPC de asistencia y avisos ya rechazan un turno cancelado
con `SHIFT_CANCELLED`.

### `update_shift_time` nombra al empleado (DEF-03)

`ASSIGNMENT_OVERLAP` ahora dice `El empleado ya tiene otro turno en ese horario. Afecta a: Nombre
Apellido.` (el texto anterior queda como prefijo). Los nombres salen de calcular qué asignaciones
vigentes del turno quedarían pisadas con la franja nueva (la misma cuenta que
`app.sync_assignment_window`), no del texto del error de Postgres.

### Edge Function `admin-users` (DEF-P08, SEG-03, SEG-07)

- `sign_out_user` con una persona inexistente responde `PROFILE_NOT_FOUND` (404), sin cerrar sesiones ni
  dejar evento. La comprobación va después de las de permiso.
- El límite de 10 acciones por minuto ahora cuenta también los intentos **rechazados** de una persona
  ya identificada (`FORBIDDEN`, validación, acción desconocida, no encontrada...). Se registran en
  `security_events` con el tipo nuevo `admin_action_rejected` (`details`: `action`, `hint`). No se
  registran `RATE_LIMITED` (el bloqueo se auto-prolongaría), `INTERNAL_ERROR`, `UNAUTHENTICATED` ni
  `ORIGIN_NOT_ALLOWED` (todavía no se sabe quién es).
- `_shared/cors.ts`: `http://localhost:5173` salió de la lista base. Se agrega con el secreto de la
  función `ALLOWED_ORIGINS_EXTRA` (lista separada por comas; solo se aceptan orígenes `http://localhost` o
  `http://127.0.0.1`, cualquier otro valor se ignora). Cargado únicamente en `App_dev`; en `App` no
  existe. Comando: `supabase secrets set ALLOWED_ORIGINS_EXTRA=http://localhost:5173 --project-ref
<ref de App_dev>`.
- Tests Deno nuevos en `supabase/functions/admin-users/index.p18_6.test.ts` (10). `handleRequest` acepta
  un segundo parámetro opcional (`makeAdmin`) para inyectar un cliente simulado en los tests.

## Ajustes de la reunión del 6 oct 2026 (migraciones `0032` y `0033`, P19.5a)

Se probaron en la base local de Docker; todavía no están en `App_dev` ni en `App`. Prueba:
`supabase/tests/0033_p19_5a_ajustes_reunion.test.sql` (148 aserciones) y los ajustes de `0002`/`0009`.

### Constantes y auxiliares (`app`)

- `app.late_grace_minutes()` = 15: único lugar de los minutos de «Llegada tarde». Cambiarlo es un
  `create or replace` de esa función; las vistas no se tocan.
- `app.minutes_between(desde, hasta)`: minutos redondeados al más cercano, `null` si falta un
  extremo. Lo usan `planned_minutes`, `worked_minutes` y los resúmenes por cliente, para que el
  redondeo sea uno solo.

### Cambiar el nombre de una persona: `update_person_name(p_profile_id, p_first_name, p_last_name)`

Devuelve la fila de `profiles`. El dueño cambia el nombre de cualquiera (también el suyo y el de
otro dueño); cualquier persona activa cambia el suyo ("Mi perfil"). El administrador **no** cambia
el de otros por esta vía: la ficha del empleado sigue usando el update directo sobre `profiles`
(política `profiles_update_admin` + trigger de 0030, que impide que un administrador toque a otro
administrador o a un dueño). Recorta bordes y compacta espacios; `NAME_REQUIRED`, `NAME_TOO_LONG`
(más de 100 caracteres: el modelo no fijaba largos), `PROFILE_NOT_FOUND`, `FORBIDDEN`. Si el nombre
no cambia, no escribe ni deja rastro. Registra `name_changed` en `security_events` con el nombre
anterior y el nuevo. El nombre vive solo en `profiles` (`employees` no lo duplica).
El trigger de columnas propias deja pasar `first_name`/`last_name`/`updated_by` únicamente cuando
la transacción viene de esta RPC (variable local `app.allow_name_update`).

### «En camino»: `notify_on_the_way(p_assignment_id, p_eta_minutes default null)`

Es un aviso más de `attendance_notices` (`kind = 'on_the_way'`, columna nueva `estimated_arrival_at`,
`now() + minutos`). **No cambia `assignments.status`**: el empleado sigue «esperado» y
`record_check_in` queda igual. Solo el empleado de la asignación; ventana desde 3 horas antes del
inicio efectivo hasta el fin efectivo. Repetirla agrega otro aviso (el último manda). Errores:
`FORBIDDEN`, `ASSIGNMENT_NOT_FOUND` (también quitada), `NOT_YOUR_ASSIGNMENT`, `SHIFT_CANCELLED`,
`SHIFT_COMPLETED`, `ASSIGNMENT_STARTED`, `ABSENCE_ALREADY_NOTIFIED`, `INVALID_ETA` (fuera de
1..240), `ON_THE_WAY_TOO_EARLY`, `ON_THE_WAY_TOO_LATE`.

### `v_assignments_board.display_status`

Para `expected` y `delay_notified` (sin inicio registrado), en este orden: `on_the_way` (último
aviso en camino, franja sin terminar y aviso vigente: ver «Vencimiento de En camino»), `late`
(pasó el inicio efectivo hace 15 minutos o menos), `no_record` (más de 15 minutos). El minuto 15
exacto sigue siendo `late`. Columnas nuevas
al final: `last_notice_estimated_arrival_at`, `planned_minutes` (duración de la franja efectiva) y
`worked_minutes` (fin real menos inicio real, `null` si falta alguno). La regla de pantalla es del
front: tilde verde si `worked_minutes >= planned_minutes` sin margen; advertencia si es menor o si
`minutes_early_leave` no es nulo. No hay booleano para no tener la regla en dos lugares.
`v_my_day` suma `last_notice_estimated_arrival_at` (su `last_notice_kind` ahora puede ser
`on_the_way`).

### Vencimiento de «En camino» (migración `0034`, P19.5e)

Decisión de Mike (7 oct 2026). En 0033 «En camino» prevalecía sobre `late` y `no_record` hasta el
fin de la franja y podía tapar la alerta. Ahora `display_status = 'on_the_way'` vale mientras no
haya inicio registrado, la franja efectiva no haya terminado **y** `now()` sea menor o igual que el
vencimiento del aviso:

- con estimación: `estimated_arrival_at + app.late_grace_minutes()` (15 minutos);
- sin estimación: inicio efectivo `+ app.late_grace_minutes()`.

Vencido, la fila sigue la regla normal: `late` (hasta 15 minutos desde el inicio efectivo),
`no_record` (más de 15) o, si todavía no llegó la hora de inicio, `expected`/`delay_notified`. El
instante exacto del vencimiento todavía vale (`<=`). El 15 vive solo en `app.late_grace_minutes()`.
Un aviso posterior de demora o ausencia reemplaza al «en camino» (el último manda), y con inicio
registrado la fila es `present`. `v_assignments_board` conserva columnas, orden y tipos.

`v_my_day` suma al final `on_the_way_expires_at timestamptz`: si el último aviso es «en camino», la
hora hasta la que sigue vigente (misma cuenta que arriba); `null` en otro caso. Sirve para no
mostrar «llegás a las HH:MM» con una hora vencida. Requiere regenerar `database.types.ts`.

`v_employee_ratings` ahora se puede leer con `service_role` (defecto 4 de P19.5d): la vista llamaba
a `app.is_admin()`, que `service_role` no puede ejecutar (no tiene `usage` sobre el esquema
`app`). La condición pasó a `app.employee_ratings_visible()` (`security definer`; dueño,
administrador o `service_role`), igual que en 0031. Para `authenticated` no cambia nada.
Pruebas: `supabase/tests/0034_p19_5e_en_camino_vence.test.sql` (32 aserciones; los casos con inicio
pasado salen como `skip` entre las 0:00 y las 0:41 de Argentina).

### Calificación promedio: `v_employee_ratings`

`employee_id`, `ratings_count`, `ratings_avg numeric(3,2)`, una fila por empleado (0 y `null` si no
tiene). Solo dueño y administradores ven filas. Con 35 empleados y 35.000 calificaciones: listado
completo ~27 ms, una ficha ~8 ms (un `lateral` por empleado salía a ~195 ms).

### Asistencia de un empleado o supervisor por período (ADM-12)

- Empleado (y quien tenga asignaciones): `v_assignments_board` filtrada por `employee_id` y fecha ya
  alcanza, con `worked_minutes`/`planned_minutes`; el total del rango se suma en el front.
- Supervisor: sus horas salen de `supervision_attendance`. `v_supervisions_admin` ya traía fecha,
  cliente, sede, franja e inicio/fin reales; suma `planned_minutes` y `worked_minutes` al final.

### Resumen por cliente

- `client_service_summary(p_client_id, p_from, p_to)` (dueño y administradores) devuelve `jsonb`:
  `totals { shifts_done, employees_count, worked_minutes, planned_minutes }` y `shifts [ { shift_id,
shift_date, site_id, site_name, start_time, end_time, status, worked_minutes, planned_minutes,
employees [ { assignment_id, employee_id, first_name, last_name, status, check_in_at,
check_out_at, planned_minutes, worked_minutes } ] } ]`.
  **Turno realizado** = vigente, no cancelado, `completed` o con al menos un inicio registrado.
  Un inicio sin fin cuenta como persona que trabajó pero suma 0 minutos.
- `clients_worked_minutes(p_from, p_to)` (dueño y administradores): `(client_id, worked_minutes)`
  de todos los clientes, mismo criterio que el total del resumen.
- Índice nuevo `shifts_client_id_shift_date_idx (client_id, shift_date) where deleted_at is null`.
- Errores: `FORBIDDEN`, `INVALID_DATE_RANGE`, `CLIENT_NOT_FOUND`.

## Tope de horas y turnos «A terminar» (migración `0037`, P19.6 paquete B, AJ2-09 y AJ2-10)

Decisiones de Mike (9 oct 2026).

### Tope de horas (AJ2-09)

`app.capped_worked_minutes(check_in, check_out, franja_desde, franja_hasta)` es el único lugar donde
se calculan las horas trabajadas: minutos de `[entrada, salida] ∩ [franja_desde, franja_hasta]`,
redondeados al minuto, nunca negativos; `null` si falta la entrada o la salida; una punta nula de la
franja es «sin tope de ese lado». La franja es la efectiva de la asignación (`assignments."window"`:
la propia si la tiene, si no la del turno). Llegar tarde o salir antes descuenta aunque esté dentro
de los 15 minutos de tolerancia (que solo decide `late`); llegar antes o salir después no suma.
`minutes_late` y `minutes_early_leave` no cambian: los fichajes reales se siguen marcando.

La usan: `v_assignments_board.worked_minutes`, `v_supervisions_admin.worked_minutes` (contra la franja
del turno), `client_service_summary` y `clients_worked_minutes`. Como las horas se calculan al vuelo,
los meses anteriores se recalculan solos. Ejemplos (turno 8 a 12): 7:45 a 11:45 = 225; 8:00 a 12:30
= 240; 8:05 a 12:00 = 235.

### «A terminar» (AJ2-10)

- Representación: `services.open_ended` y `shifts.open_ended` (`boolean not null default false`). Con
  la columna prendida, `end_time` queda siempre en `23:59` (trigger `app.normalize_open_ended` y
  check `*_open_ended_end_check`): no es una hora de fin, es el tope del día. Así la restricción de
  exclusión de asignaciones, `shifts.ends_at` y todo lo que ya lee la hora de fin siguen andando, y
  un turno «A terminar» ocupa al empleado desde su inicio hasta las 23:59. No hay turnos que crucen
  la medianoche (ADR-019).
- `create_shift(..., p_open_ended boolean default false)` y `update_shift_time(p_shift_id, p_start,
p_end, p_open_ended boolean default false)`: con `true`, `p_end` se ignora. Cambian de firma (se
  reemplazan con `drop` + `create`, con sus grants). `INVALID_TIME_RANGE` si falta `p_end` y no es
  «A terminar», o si el inicio es 23:59 o posterior.
- `update_shift_time` permite ponerle la hora de fin (`p_open_ended = false`, mismo inicio) a un
  turno «A terminar» ya `completed`: las horas se recalculan con el tope. Cualquier otro cambio en
  un turno finalizado sigue dando `SHIFT_COMPLETED`.
- `generate_shifts` copia `open_ended` del servicio: los turnos generados de un servicio «A terminar»
  nacen «A terminar».
- Horas: desde `max(entrada, inicio de la franja)` hasta la salida real (la franja de una asignación
  «A terminar» llega hasta las 23:59). `planned_minutes` es `null` en una asignación «A terminar»
  (no suma a las horas previstas) y `minutes_early_leave` también.
- Franja propia (A CONFIRMAR con Mike): se permiten inicio propio y fin propio. Sin fin propio, la
  asignación hereda «A terminar» (abierta). Con fin propio, para esa persona el fin está definido:
  tiene tope, horas previstas y no puede quedar «Sin salida».
- «Finalizado»: no cambia (`app.complete_shift_if_done`: el turno pasa a `completed` cuando todos los
  asignados vigentes ficharon salida o avisaron ausencia).
- «Sin salida»: asignación `present` (con inicio, sin fin) abierta, vigente, de un turno no cancelado,
  pasadas las 23:59 del día del turno. Se deriva en las vistas: `v_assignments_board.display_status =
'no_checkout'` con `worked_minutes = 0`; `v_my_day.no_checkout`; `v_shifts_board.no_checkout_count`.
  `record_check_out` rechaza el fin propio de una asignación abierta pasadas las 23:59
  (`OPEN_SHIFT_DAY_ENDED`): la hora la carga administración con `admin_record_attendance` o
  `close_assignment` (entonces la asignación pasa a `finished` y vale la hora cargada, con el tope).
- Columnas nuevas (al final de cada vista): `v_shifts_board.open_ended`, `no_checkout_count`;
  `v_assignments_board.effective_open_ended`; `v_my_day.effective_open_ended`, `no_checkout`;
  `v_supervisions_admin.shift_open_ended`; `v_my_supervisions.shift_open_ended`.
  `client_service_summary` suma `totals.open_ended_shifts`, `shifts[].open_ended` y
  `employees[].open_ended` / `no_checkout`; las asignaciones «A terminar» traen `planned_minutes`
  `null` y no suman a `totals.planned_minutes`.

Pruebas: `supabase/tests/0037_p19_6b_tope_de_horas_y_a_terminar.test.sql` (106 aserciones). Cambios
de expectativa en pruebas viejas: columnas de `services`/`shifts` y de las vistas (0007, 0033, 0034),
firmas de `create_shift`/`update_shift_time` (0023, 0028) y dos valores de horas (0033: la jornada de
8:03 a 16:10 pasa de 487 a 477 minutos, y el total del rango de 957 a 947, por el tope).

## Foto de clientes (migración `0039`, P19.6 paquete C, AJ2-06)

- `clients.photo_path text` (última columna): ruta de la foto dentro del bucket `client-photos`; null si no tiene.
- Bucket `client-photos`: público, 2 MB, solo `image/jpeg`. Ruta `{client_id}/{uuid}.jpg` (el front redimensiona y comprime a JPEG como con `avatars`). Bucket propio y no carpeta de `avatars` porque el primer segmento acá es un `client_id` y allá un `profile_id`.
- Políticas sobre `storage.objects`: `client_photos_select_admin_or_supervisor` (listar/descargar por API: owner/admin y el supervisor de turnos de ese cliente; el empleado no ve la foto), `client_photos_insert_admin`, `client_photos_update_admin`, `client_photos_delete_admin` (solo owner/admin, mismo criterio que editar clientes). Las fotos se sirven por `/object/public/...` (`getPublicUrl`), igual que `avatars`.
- `v_clients` suma `photo_path` al final. `v_clients_basic` y `v_search` no cambian.
- Guardar la foto: subir el archivo y después `update clients set photo_path = ...` (la RLS de `clients` ya limita a owner/admin).

## Datos bancarios y observación del turno (migración `0040`, P19.6 paquete D, AJ2-04 y AJ2-15)

### Banco, CBU y alias (AJ2-04)

- **Diseño: tablas aparte**, no columnas en `clients` ni `employees`. `authenticated` tiene `select` de tabla completa y varias vistas leen esas tablas; una tabla con su propia RLS no se filtra por ninguna vista, existente ni futura. Hay un test que exige que las únicas relaciones con columnas `cbu`/`bank_name` sean las dos tablas nuevas.
- `client_bank_details(client_id pk → clients, bank_name, cbu, alias, created_at, updated_at, created_by, updated_by)` y `employee_bank_details(profile_id pk → employees, ...)`. Todos los datos son opcionales (null).
- Checks: `cbu ~ '^[0-9]{22}$'`; `alias ~ '^[A-Za-z0-9.-]{6,20}$'`; `bank_name` no vacío, hasta 100 caracteres.
- RLS (solo `select`; `authenticated` no tiene insert/update/delete): clientes, dueño y administrador; empleados, dueño, administrador y la propia persona (`profile_id = app.current_uid()`). Supervisor y compañeros no leen nada; `anon` tampoco.
- Escritura por RPC (`security definer`, dueño o administrador; `FORBIDDEN` si no): `set_client_bank_details(p_client_id, p_bank_name, p_cbu, p_alias)` y `set_employee_bank_details(p_profile_id, ...)`, que hacen alta o cambio de la fila y la devuelven. Aceptan el CBU con espacios, guiones o puntos y lo guardan solo con dígitos (`app.normalize_cbu`); el alias se recorta (`app.normalize_bank_alias`); lo vacío se guarda como null. Errores: `CLIENT_NOT_FOUND`, `PROFILE_NOT_FOUND` (la persona no tiene ficha en `employees`), `INVALID_CBU`, `INVALID_ALIAS`, `BANK_NAME_TOO_LONG`.
- El empleado (o supervisor) lee los suyos con `from('employee_bank_details').select(...).eq('profile_id', uid)` (la RLS ya lo limita a su fila); es solo lectura. No hay `my_bank_details()`.

### Observación del turno (AJ2-15)

- **Diseño: tabla aparte** `shift_observations(shift_id pk → shifts, observation text, show_in_print boolean not null default true, created_at, updated_at, created_by, updated_by)`. `select` solo para dueño y administrador (RLS); supervisor y empleado asignados no la leen ni por la tabla ni por las vistas (son `security_invoker`). `authenticated` no tiene insert/update/delete.
- **`shifts.notes` quedó vacía y en desuso** (se conserva la columna para no romper selects del front ni fixtures viejos; la migración copió lo existente a la tabla nueva con `show_in_print = false`, sin mover `updated_at`, y la dejó en null). Ninguna RPC la vuelve a escribir. Un turno sin fila no tiene observación.
- `create_shift(..., p_open_ended, p_show_in_print boolean default true)` (10 parámetros) y `update_shift_details(p_shift_id, p_required_staff, p_notes, p_show_in_print boolean default null)` (null = no cambia la casilla; `p_notes` siempre reemplaza). Escriben en `shift_observations`. `create_shift` devuelve `shift` con `notes` y `show_in_print` agregados; `update_shift_details` devuelve la fila de `shifts` con `notes` cargada con la observación (no hay `show_in_print` en esa fila: se lee de `v_shifts_board`).
- `v_shifts_board`: `notes` sale de la tabla nueva y se suma `show_in_print` al final (null si no hay observación, y null para quien no es administración).
- `v_assignments_board`: columna nueva al final `shift_observation` (la observación si `show_in_print`, solo administración). Alimenta la columna «Observaciones» de la planilla de asistencia.
- `client_service_summary`: cada elemento de `shifts` suma `observation` al final.
- `v_my_day` y `v_my_supervisions` no cambian ni traen la observación (hay un test).

## Asignar empleados al crear turnos (migración `0041`, P19.6 paquete F, AJ2-17)

- **`app.assign_employee_core(p_shift_id, p_employee_id, p_start, p_end, p_strict)`**: el cuerpo de `assign_employee` sin el control de rol (no la puede llamar `authenticated`). `public.assign_employee` es ahora un envoltorio (misma firma y contrato). `create_shift` y `generate_shifts` usan la misma función, así que las reglas son una sola: `EMPLOYEE_NOT_ACTIVE`, `ALREADY_ASSIGNED`, `SHIFT_FULL` (la dotación nunca queda superada), `ASSIGNMENT_OVERLAP` (superposición, incluido «A terminar» hasta las 23:59), `SHIFT_STARTED`, franja propia, y las advertencias `NOT_ENABLED_FOR_CLIENT`, `OUTSIDE_AVAILABILITY` y `ON_LEAVE`. Con `p_strict = true` (solo `generate_shifts`) `ON_LEAVE` y `OUTSIDE_AVAILABILITY` bloquean con ese mismo código.
- **`create_shift(..., p_show_in_print, p_employee_ids uuid[] default null)`** (11 parámetros; la de 10 se eliminó). El turno se crea siempre; a cada empleado (en el orden recibido, sin repetidos ni nulos) se lo asigna con las reglas de arriba. Devuelve `{ shift, warnings, assigned, rejected }`: `assigned = [{ employee_id, assignment_id, warnings }]` (las advertencias no bloquean, como en la asignación manual) y `rejected = [{ employee_id, employee_name, code, message }]` con `code` = el hint de la regla que lo frenó. Un rechazo no afecta a los demás ni al turno. Los errores propios del turno (`INVALID_TIME_RANGE`, `CLIENT_NOT_ACTIVE`, `SITE_NOT_ACTIVE`, `FORBIDDEN`) siguen cortando todo antes de crear nada.
- **`service_fixed_employees(service_id, employee_id, created_by, created_at)`**, PK `(service_id, employee_id)`. RLS y grants iguales a `services` (dueño y administrador leen y escriben; supervisor, empleado y `anon` nada). Triggers: no más fijos que `required_staff` del servicio (`FIXED_EXCEEDS_STAFF`, también en escrituras directas) y no se puede bajar `required_staff` por debajo de la cantidad de fijos (mismo código).
- **`set_service_fixed_employees(p_service_id, p_employee_ids uuid[])`**: reemplaza la lista (null o vacío = sin fijos). Dueño y administrador. `SERVICE_NOT_FOUND`, `FIXED_EXCEEDS_STAFF`, `EMPLOYEE_NOT_ACTIVE` (solo se exige empleado activo a los que se suman). Devuelve `{ service_id, employee_ids }`. No toca turnos ya generados.
- **`generate_shifts(p_year, p_month)`**: a cada turno recién creado le asigna los fijos de su servicio. Lo que no se puede (licencia, no disponible, superposición, inactivo, dotación) se saltea sin frenar la generación. Resultado: las claves de siempre más `assigned` (cantidad de asignaciones hechas), `unassigned` (`[{ shift_id, shift_date, service_id, employee_id, employee_name, code, message }]`) y `past_without_fixed` (turnos creados que ya habían empezado: no reciben fijos, para no inventar inasistencias). Un turno que ya existía no se toca (idempotente: una segunda corrida da `assigned = 0` y `unassigned = []`).
- Vistas: no hay `v_services`; el front lee los fijos con `from('service_fixed_employees')`.

## Servicios: repetición mensual y eliminación (migración `0044`, P19.7 paquete B, AJ3-05 y AJ3-01)

- **`services.weeks_of_month smallint[]`** (null = todas las semanas, lo de siempre). Valores 1 a 5, no vacío, sin repetidos (check `services_weeks_of_month_check` con `app.valid_weeks_of_month`). 1 a 4 = 1.ª a 4.ª ocurrencia de cada día de `weekdays` en el mes (día del mes 1-7, 8-14, 15-21, 22-28); **5 = la última ocurrencia** del mes (puede coincidir con la 4.ª: se genera un solo turno). Un día 29 a 31 solo cuadra con 5. Grants y RLS: los de `services` (escritura directa de O y A).
- **`app.date_matches_weeks_of_month(p_date, p_weeks)`** inmutable: la regla de arriba.
- **`generate_shifts`**: además del día de la semana exige `date_matches_weeks_of_month(fecha, weeks_of_month)`. Conserva todo lo de 0037, 0040 y 0041. Editar el servicio no toca los turnos ya generados.
- **`service_delete_preview(p_service_id)`** y **`delete_service(p_service_id)`**: dueño y administrador (como editar servicios; ninguna capacidad lo protege). Borrado físico del servicio y de sus turnos con asignaciones, tareas del turno, observaciones y empleados fijos, en una transacción. Bloquean: fichajes (`attendance_records`), avisos de asistencia (`attendance_notices`) y supervisiones (con sus calificaciones) en cualquier turno del servicio. `SERVICE_NOT_FOUND`, `SERVICE_HAS_ATTENDANCE`, `SERVICE_HAS_SUPERVISIONS`, `FORBIDDEN`. Deja `service_deleted` en `security_events` (valor nuevo del enum; `target_id` = servicio; `details` con nombre, cliente, sede y cantidades).
- `app.service_delete_blockers(p_service_id)`: interna, sin acceso para `authenticated`.

## Turno suelto repetido (migración `0046`, P19.7 paquete R, AJ3-08)

- **`shifts.series_id uuid`** (null): mismo valor en todos los turnos creados juntos por `create_shift_series`. Sin FK y solo informativa: cada turno es independiente (se edita, cancela y asigna de a uno). Índice parcial `shifts_series_id_idx`.
- **`app.create_shift_core(...)`**: el cuerpo de `create_shift` (0041) sin el control de rol y con `p_series_id`. `create_shift` queda como envoltorio con la misma firma y el mismo comportamiento (`require_role('owner', 'admin')`).
- **`app.shift_series_dates(p_from, p_to, p_weekdays, p_weeks_of_month)`**: valida y devuelve las fechas candidatas (`shift_date`, `is_holiday`). Interna, sin acceso para `authenticated`.
- **`preview_shift_series(p_from, p_to, p_weekdays, p_weeks_of_month default null, p_works_on_holidays default false)`**: dueño y administrador; no escribe. Devuelve `{dates, holidays_skipped, count}`. Si ninguna fecha cumple devuelve `count` 0.
- **`create_shift_series(p_client_id, p_site_id, p_start, p_end, p_required_staff, p_from, p_to, p_weekdays, p_weeks_of_month default null, p_works_on_holidays default false, p_notes, p_open_ended, p_show_in_print, p_employee_ids)`**: dueño y administrador (los mismos que `create_shift`). Una transacción: si el turno de una fecha falla por una validación falla todo y el mensaje termina con `(turno del DD/MM/AAAA)`; las asignaciones rechazadas no frenan y se informan por fecha. Devuelve `{series_id, created: [{shift_id, shift_date, warnings, assigned, rejected}], holidays_skipped}`.
- Errores propios (`hint`): `SERIES_RANGE_INVALID` (hasta < desde o falta alguna), `SERIES_RANGE_TOO_LONG` (hasta > desde + 3 meses), `SERIES_EMPTY` (no queda ninguna fecha), `INVALID_WEEKDAYS`, `INVALID_WEEKS_OF_MONTH`.

## Evidencia fotográfica: fotos y videos del turno (migración `0047`, P21.1, módulo H)

Especificación: `Docs/Plan_Maestro/modulos/H_evidencia_fotografica.md` (decisiones H-01 a H-18). Fotos y videos **generales del turno**, subidos por el empleado asignado o por el supervisor de una supervisión de ese turno. Nada se borra físicamente (P-014): lo que se borra es el archivo de Storage; la fila queda como constancia.

### Bucket `evidence` y rutas

Privado, `file_size_limit` de 20 MB y tipos `image/jpeg`, `video/mp4` y `video/webm`. Rutas: `{shift_id}/{media_id}.{jpg|mp4|webm}` y `{shift_id}/{media_id}_thumb.jpg`. Solo se lee con URL firmadas (se firman con la sesión de quien pide, por eso rigen las políticas de lectura).

Políticas sobre `storage.objects` (bucket `evidence`):

- `evidence_select_admin`: dueño y administradores leen todo.
- `evidence_select_author`: el autor lee los objetos de sus filas de `shift_media`.
- `evidence_insert_pending_own`: solo se escribe en las dos rutas de una fila **pendiente** (`confirmed_at` null, no quitada) cuyo autor es la sesión. No hay política de update: no se puede pisar un archivo.
- `evidence_delete_removed_own`: el autor puede borrar los objetos de una fila que ya quitó con `remove_shift_media` (para que el archivo desaparezca en el momento). El barrido nocturno lo borra igual si el celular no llega.

### Tabla `shift_media` y vista `v_shift_media`

Columnas: `id`, `shift_id`, `assignment_id` o `supervision_id` (una sola, check), `uploaded_by`, `kind` (`media_kind`: `photo` | `video`), `storage_path`, `thumb_path` (únicos), `size_bytes` (archivo + miniatura; `confirm_shift_media` lo reemplaza por el tamaño real guardado), `width`, `height`, `duration_s numeric(6,1)`, `captured_at`, `confirmed_at` (null = subida pendiente; no está en la especificación, hace falta para las pendientes), `keep` / `kept_by` / `kept_at`, `removed_at` / `removed_by`, `expired_at` y la traza. `expired_at` es el momento en que el archivo dejó de existir en Storage (por vencimiento, por haber sido quitado o por ser una subida pendiente abandonada).

RLS: dueño y administradores ven todo (`shift_media_select_admin`); el autor ve lo suyo (`shift_media_select_author`, con `app.current_uid()`). **Sin políticas de insert, update ni delete** y `authenticated` solo tiene `select`: se escribe únicamente por las RPC.

`v_shift_media` (`security_invoker`): filas confirmadas y no quitadas, con `shift_date`, `client_id`, `client_name`, `site_id`, `site_name`, `uploader_first_name`, `uploader_last_name`, `uploader_role` (`employee` | `supervisor`), `keep`, `expired_at`, `has_file` (false si el archivo ya venció), `retention_days` (plazo vigente de su tipo) y `expires_on` (fecha de Argentina de creación + plazo; null si está en «Conservar» o ya no tiene archivo).

### `requires_photos` y plazos

- `services.requires_photos` y `shifts.requires_photos` (boolean, por defecto false). `generate_shifts` copia el valor del servicio a cada turno que crea; `create_shift` hereda del servicio si `p_requires_photos` es null (un turno suelto, false); `create_shift_series` recibe `p_requires_photos` (por defecto false); `update_shift_details` recibe `p_requires_photos` (null = no cambia). Editar el servicio no toca los turnos ya generados. El servicio se edita con update directo (RLS `services_write_admin`), como el resto de sus columnas.
- `company_settings.photo_retention_days` (60) y `video_retention_days` (30), `check between 7 and 365`. Los cambian dueño y administradores: con update directo (el trigger de `0030` solo reserva nombre, teléfono y consentimiento al dueño) o con la RPC `set_media_retention(p_photo_days, p_video_days)`, que devuelve el error con código. El vencimiento se calcula siempre con el plazo vigente, así un plazo nuevo se aplica también a lo anterior.

### RPC

Todas `security definer`, `search_path = public, app, pg_temp`, `revoke` a `public` y `anon`, `grant` a `authenticated`. Errores: `errcode P0001`, mensaje en español y código estable en `hint`.

| RPC                                                                                                                                    | Quién                  | Devuelve                                                | Errores (`hint`)                                                                                                                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- | ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `begin_shift_media(p_shift_id, p_kind, p_mime_type, p_size_bytes, p_thumb_size_bytes, p_width, p_height, p_duration_s, p_captured_at)` | employee, supervisor   | `{media, bucket, storage_path, thumb_path}`             | `FORBIDDEN`, `SHIFT_NOT_FOUND`, `NOT_SHIFT_PARTICIPANT`, `SHIFT_CANCELLED`, `PHOTOS_NOT_ALLOWED`, `MEDIA_WINDOW_NOT_OPEN`, `MEDIA_WINDOW_CLOSED`, `MEDIA_INVALID_TYPE`, `MEDIA_INVALID_SIZE`, `MEDIA_TOO_LARGE`, `MEDIA_INVALID_DURATION`, `MEDIA_TOO_LONG`, `MEDIA_LIMIT_REACHED` |
| `confirm_shift_media(p_media_id)`                                                                                                      | el autor               | fila de `shift_media`                                   | `FORBIDDEN`, `MEDIA_NOT_FOUND`, `NOT_YOUR_MEDIA`, `MEDIA_REMOVED`, `MEDIA_UPLOAD_INCOMPLETE`                                                                                                                                                                                       |
| `remove_shift_media(p_media_id)`                                                                                                       | el autor               | fila de `shift_media`                                   | `FORBIDDEN`, `MEDIA_NOT_FOUND`, `NOT_YOUR_MEDIA`, `MEDIA_WINDOW_CLOSED`                                                                                                                                                                                                            |
| `set_shift_media_keep(p_media_id, p_keep)`                                                                                             | dueño, administradores | fila de `shift_media`                                   | `FORBIDDEN`, `KEEP_REQUIRED`, `MEDIA_NOT_FOUND`, `MEDIA_EXPIRED`                                                                                                                                                                                                                   |
| `storage_usage()`                                                                                                                      | dueño, administradores | `{total_bytes, limit_bytes, percent, level, buckets[]}` | `FORBIDDEN`                                                                                                                                                                                                                                                                        |
| `set_media_retention(p_photo_days, p_video_days)`                                                                                      | dueño, administradores | fila de `company_settings`                              | `FORBIDDEN`, `RETENTION_OUT_OF_RANGE`                                                                                                                                                                                                                                              |

Reglas de `begin_shift_media`: participa quien tiene una asignación vigente en el turno o una supervisión `assigned`, `in_progress` o `completed` (H-02); sede con `photos_not_allowed` rechaza fotos y videos (H-13); ventana desde `shifts.starts_at` hasta `shifts.ends_at + 2 horas` (H-12; en un turno «A terminar» el fin es 23:59); tope de 10 fotos y 2 videos por persona y turno (H-11; cuentan las confirmadas y las pendientes de la última hora, no las quitadas); video de hasta 30 s (con 0,5 s de tolerancia) y 20 MB por archivo (H-06). Foto: `image/jpeg`; video: `video/mp4` o `video/webm`. Un empleado/supervisor que no participa del turno recibe `NOT_SHIFT_PARTICIPANT`; dueño y administradores no suben (`FORBIDDEN`).

Flujo de subida: `begin_shift_media` → el celular sube el archivo y la miniatura a `storage_path` y `thumb_path` con su sesión → `confirm_shift_media` (verifica que los dos objetos existan). Una fila que nunca se confirma la descarta el barrido nocturno a las 24 h.

`storage_usage()` suma `storage.objects.metadata->>'size'` de **todos** los buckets (H-14). `level`: `ok`, `warning` desde el 70 % y `critical` desde el 90 %. No bloquea nada (H-18).

### Vistas del celular

`v_my_day` y `v_my_supervisions` agregan al final `requires_photos`, `my_photos_count` y `my_videos_count` (medios propios confirmados y no quitados de esa asignación o supervisión). La sede sin fotos ya venía en `photos_not_allowed` (`v_my_day`) y `site_photos_not_allowed` (`v_my_supervisions`).

### `delete_service`

Un servicio con fotos o videos en alguno de sus turnos tampoco se elimina: `service_delete_blockers` suma el motivo `SHIFT_MEDIA` y `delete_service` responde `SERVICE_HAS_MEDIA` (la fila de `shift_media` apunta al turno y no se borra).

### Barrido nocturno: Edge Function `evidence-cleanup`

SQL no puede borrar objetos de Storage, por eso lo hace una Edge Function (`supabase/functions/evidence-cleanup/`), que **no está desplegada**: el despliegue y el workflow programado son de P21.5. Se autentica con el secreto `EVIDENCE_CLEANUP_SECRET` en el encabezado `x-evidence-cleanup-secret` (comparación en tiempo constante; sin secreto configurado no corre) y no con un JWT de usuario, así que hay que desplegarla con `verify_jwt = false`. Usa dos RPC internas, solo ejecutables por `service_role`:

- `evidence_cleanup_candidates(p_limit default 200)`: filas cuyo archivo hay que borrar, con `reason`: `removed` (la quitó su autor), `pending_stale` (pendiente de más de 24 h) o `expired` (confirmada, sin `keep`, más vieja que el plazo vigente de su tipo).
- `evidence_cleanup_mark(p_ids)`: marca `expired_at`; las pendientes abandonadas quedan también con `removed_at` (con `removed_by` null = el sistema).

La función borra en lotes (archivo y miniatura) con la API de Storage y recién después marca las filas; si Storage falla no marca nada y la próxima corrida reintenta. Solo borra rutas con la forma `{uuid}/{uuid}[_thumb].{jpg|mp4|webm}`. Tests: `deno test --allow-env --allow-net` en `supabase/functions/evidence-cleanup/`; la regla de qué vence se prueba en pgTAP.

## Eliminar evidencia para liberar espacio (migración `0058`, P21.8a, módulo H)

Pedido de Mike (H-08, H-14, H-15): en «Fotos y videos» de administración se eligen varios archivos y se eliminan para liberar espacio. Se borran de Storage el archivo y la miniatura; **la fila de `shift_media` queda como constancia** (P-014) y el turno muestra «Eliminada por X el día Y».

- Columnas nuevas de `shift_media`: `deleted_at timestamptz` y `deleted_by uuid` (`profiles`). Son un tercer hecho, distinto de `removed_at` (lo quita el autor dentro de la ventana y la fila deja de verse) y de `expired_at` (el archivo ya se borró de Storage: vencimiento o barrido). Índices parciales `shift_media_deleted_by_idx` y `shift_media_deleted_pending_idx`.
- `security_event_type.media_deleted` (valor 23 del enum).
- **`delete_shift_media(p_ids uuid[]) returns jsonb`** (O, A; `FORBIDDEN` si no). Deduplica los ids, rechaza la lista vacía o nula (`MEDIA_IDS_REQUIRED`) y más de 200 ids distintos (`MEDIA_TOO_MANY`). Marca `deleted_at`/`deleted_by` en las filas **confirmadas, no quitadas, sin vencer y no eliminadas antes**; incluye las marcadas «Conservar». Ignora sin error todas las demás (inexistentes, pendientes, quitadas, vencidas, ya eliminadas): es idempotente. Registra un evento `media_deleted` en `security_events` solo si cambió algo (`details`: `count`, `media_ids`, `bytes_freed_estimate` = suma de `size_bytes`, `requested`). Devuelve `{requested_count, deleted_count, ignored_count, bytes_freed_estimate, deleted_ids, paths}`; `paths` son las rutas (archivo y miniatura) que el cliente borra con `storage.from('evidence').remove(paths)`.
- Política de Storage **`evidence_delete_deleted_admin`** (`delete`, `authenticated`): dueño y administradores borran objetos del bucket `evidence` cuya fila de `shift_media` tiene `deleted_at`. Mismo criterio que `evidence_delete_removed_own` para el autor: no se puede borrar evidencia que no pasó por la RPC (que valida y registra). Con esta política el bucket `evidence` tiene cinco políticas.
- Barrido nocturno: `evidence_cleanup_candidates` suma `reason = 'deleted'` (prioridad: `removed`, `deleted`, `pending_stale`, `expired`; el «Conservar» no salva a una fila eliminada). La Edge Function `evidence-cleanup` cuenta `deleted` aparte en su resumen. Es la red de seguridad si el cliente falló a mitad. `evidence_cleanup_mark` no cambia (fija `expired_at`).
- **`set_shift_media_keep_many(p_ids uuid[], p_keep boolean) returns integer`** (O, A). Misma regla y mismos campos que `set_shift_media_keep` (`keep`, `kept_by`, `kept_at`, `updated_by`); aplica a filas confirmadas, no quitadas y con archivo (sin vencer ni eliminar) e ignora las demás. Errores: `KEEP_REQUIRED`, `MEDIA_IDS_REQUIRED`, `MEDIA_TOO_MANY` (tope 200). Devuelve **cuántas filas cambiaron de estado**: las que ya estaban como se pide no cuentan y conservan su `kept_by`/`kept_at`.
- `set_shift_media_keep` (individual) mantiene su contrato; la única diferencia es que una fila eliminada a mano responde `MEDIA_EXPIRED` (ya no tiene archivo), igual que una vencida.
- `v_shift_media`: las eliminadas **siguen apareciendo**, con `has_file = false` y `expires_on = null`. Columnas nuevas al final (después de `expires_on`): `deleted_at`, `deleted_by`, `deleted_by_first_name`, `deleted_by_last_name`. Con `security_invoker`, el nombre de quien eliminó lo ven quienes pueden leer `profiles` (administración); la autora ve la constancia sin el nombre.
- No cambian: `storage_usage` (suma objetos reales de Storage, así que baja sola), `delete_service` (sigue rechazando servicios con fotos subidas) ni `v_my_day` / `v_my_supervisions` / `v_my_history`: `my_photos_count` y `my_videos_count` cuentan lo subido, también lo eliminado después.

pgTAP: `0058_p21_8_eliminar_evidencia.test.sql` (rol por rol, marcas, filas sin archivo, «Conservar», tope, evento de seguridad, vista, política de Storage, barrido y `set_shift_media_keep_many`).

## Avisos y anuncios (migración `0042`, P19.6 paquete E, AJ2-03)

Anuncios de administración para empleados y supervisores. No tiene relación con `notices` / `attendance_notices` (avisos de demora y ausencia del empleado): todo lo nuevo se llama `announcements`.

- **Tablas** (RLS activa; `authenticated` solo con `select`, se escribe por RPC): `announcements(id, title ≤120, body ≤2000, audience, visible_until date null, content_updated_at, archived_at, archived_by, created_*, updated_*)`; `announcement_recipients(announcement_id, profile_id)` (solo `custom`); `announcement_reads(announcement_id, profile_id, read_at)`. Enum `announcement_audience`: `employees`, `supervisors`, `all`, `custom`.
- **Quién lo ve**: por rol de `user_roles` (JWT): `employees` = rol `employee`; `supervisors` = rol `supervisor`; `all` = cualquiera de los dos; `custom` = los de la lista (solo se admiten personas activas con rol employee o supervisor). Con ambos roles alcanza que uno coincida. Dueño y administrador no reciben anuncios en su portada (la portada es del celular de empleado/supervisor); los ven y gestionan en administración.
- **Vigencia**: `visible_until` inclusive, fecha de Buenos Aires (`app.today()`); se muestra si no está archivado y (`visible_until is null` o `>= hoy`).
- **RLS**: dueño/administrador leen todo; los demás leen `announcements` solo si les corresponde, está vigente y no archivado (`app.announcement_targets_me`), y de `announcement_recipients` / `announcement_reads` solo sus propias filas.
- **Editar y lecturas**: `update_announcement` reemplaza todos los campos. Si cambia el título o el texto se actualiza `content_updated_at`: las lecturas anteriores dejan de contar (la persona vuelve a ver el anuncio, con `was_edited = true`) pero la fila vieja se conserva hasta que vuelva a dar «Entendido». Cambiar audiencia, destinatarios o fecha no reinicia nada.
- **Destinatarios para el conteo** (administración): se calculan al consultar sobre personas activas (`profiles.is_active` y sin `deleted_at`) con el rol de la audiencia; en `custom`, las de la lista que sigan activas. Las lecturas de quien dejó de ser destinatario se conservan pero no se cuentan.
- **Vistas** (`security_invoker`): `v_my_announcements` (celular: `id, title, body, audience, visible_until, created_at, content_updated_at, read_at, was_edited`; portada = `where read_at is null`; vacía para quien no es destinatario); `v_announcements_admin` (`+ updated_at, archived_at, created_by, created_by_name, status` = `active` | `expired` | `archived`, `recipient_count`, `read_count`); `v_announcement_recipients` (`announcement_id, profile_id, first_name, last_name, roles text[], read_at`). Las dos de administración salen vacías para quien no es dueño/administrador.
- **RPC** (`security definer`): `create_announcement(p_title, p_body, p_audience, p_visible_until default null, p_recipient_ids default null)`, `update_announcement(p_id, p_title, p_body, p_audience, p_visible_until default null, p_recipient_ids default null)`, `archive_announcement(p_id)` (idempotente): dueño o administrador, `FORBIDDEN` si no; devuelven la fila de `announcements`. `acknowledge_announcement(p_id)`: cualquier persona activa; idempotente; devuelve la fila de `announcement_reads`. Errores: `TITLE_REQUIRED`, `TITLE_TOO_LONG`, `BODY_REQUIRED`, `BODY_TOO_LONG`, `AUDIENCE_REQUIRED`, `VISIBLE_UNTIL_IN_PAST` (al editar solo si la fecha cambia), `RECIPIENTS_REQUIRED`, `RECIPIENT_INVALID`, `ANNOUNCEMENT_NOT_FOUND`, `ANNOUNCEMENT_ARCHIVED` (al editar), `ANNOUNCEMENT_NOT_AVAILABLE` (al dar «Entendido» a uno inexistente, archivado, vencido o ajeno). Fuera de `custom` se ignoran y limpian los destinatarios.

## Módulo B1: geolocalización y corrección de fichajes (migraciones `0052` y `0053`, P22.1)

Especificación: `Docs/Plan_Maestro/modulos/B_asistencia_avanzada.md` (decisiones B-02 a B-10, B-16,
B-20 a B-23, B-28 y B-36 a B-41). `0053` corrige dos defectos de `0052` (ya aplicada en `App_dev`, no se
edita): `geo_distance_m` con argumentos nulos y el `target_id` de `security_events`. Por eso el módulo B2
pasa a la migración `0054`.

### Regla de validación (B-06 + B-23)

`public.geo_evaluate(lat, lng, accuracy, site_lat, site_lng, radius, max_accuracy default 150)` es inmutable
y devuelve `(status geo_status, reason geo_unvalidated_reason, distance_m integer)`. Orden de las reglas:

1. sin coordenadas del fichaje (o sin precisión): `unvalidated` / `no_location`;
2. sede sin coordenadas: `unvalidated` / `site_without_coords`;
3. `d > radio + precisión`: `outside`;
4. `d <= radio + precisión` y `precisión <= tope`: `valid`;
5. `d <= radio + precisión` y `precisión > tope`: `unvalidated` / `low_accuracy`.

Los registros de origen `admin` no pasan por la función: quedan `unvalidated` / `admin_record` con distancia y
radio nulos. `public.geo_distance_m(lat1, lng1, lat2, lng2)` es la haversine con radio terrestre de 6 371 000 m
en doble precisión (`2 · R · asin(min(1, √(sin²(Δφ/2) + cos φ1 · cos φ2 · sin²(Δλ/2))))`). `site_distance_m` es
el entero más cercano (`floor(d + 0.5)`) y la comparación usa la distancia sin redondear. La suma
`radio + precisión` se hace en decimal exacto. `app.geo_for_site(site_id, lat, lng, accuracy)` (interna, sin
`execute` para `authenticated`) aplica `geo_evaluate` con el radio vigente (el de la sede o, si es nulo, el
general) y el tope de `company_settings`.

Casos numéricos (sede en `-34.6037, -58.3816`, tope 150), que repite `geoEvaluate` en TypeScript:

| Fichaje (lat, lng)   | Precisión | Radio | Distancia   | Resultado                                   |
| -------------------- | --------- | ----- | ----------- | ------------------------------------------- |
| `-34.6037, -58.3816` | 10        | 150   | 0 m         | `valid`, 0                                  |
| `-34.6027, -58.3816` | 11,2      | 100   | 111,1949 m  | `valid`, 111 (borde: 111,2 >= 111,19)       |
| `-34.6027, -58.3816` | 11,1      | 100   | 111,1949 m  | `outside`, 111                              |
| `-34.6037, -58.3816` | 150       | 150   | 0 m         | `valid`, 0                                  |
| `-34.6037, -58.3816` | 151       | 150   | 0 m         | `unvalidated` / `low_accuracy`, 0           |
| `-34.5937, -58.3816` | 151       | 150   | 1111,9493 m | `outside`, 1112                             |
| `-34.6017, -58.3816` | 150       | 100   | 222,3899 m  | `valid`, 222                                |
| `-34.6017, -58.3816` | 151       | 100   | 222,3899 m  | `unvalidated` / `low_accuracy`, 222         |
| `-34.6037, -58.3806` | 5         | 50    | 91,5245 m   | `outside`, 92                               |
| `-34.6037, -58.3806` | 45        | 50    | 91,5245 m   | `valid`, 92                                 |
| `-34.5956, -58.3816` | 20        | 1000  | 900,6789 m  | `valid`, 901                                |
| sin coordenadas      | -         | 150   | -           | `unvalidated` / `no_location`, nulo         |
| sede sin coordenadas | 10        | 150   | -           | `unvalidated` / `site_without_coords`, nulo |

### Columnas nuevas

- `company_settings`: `geofence_radius_m smallint not null default 150` (50 a 1000), `geofence_max_accuracy_m
smallint not null default 150` (tope de B-23, sin pantalla) y `location_consent_updated_at timestamptz`.
- `sites.geofence_radius_m smallint null` (50 a 1000; nulo = usa el general).
- `attendance_records` y `supervision_attendance`: `geo_status` (default `unvalidated`), `geo_unvalidated_reason`
  (default `no_location`; `check`: hay motivo si y solo si el estado es `unvalidated`), `site_distance_m`,
  `geofence_radius_m` (radio vigente congelado, B-08), `outside_reason` (300 caracteres como máximo, B-04) y
  `geo_override_by` / `geo_override_at` / `geo_override_reason` (B-09; los tres juntos o ninguno). Solo
  `attendance_records` suma `time_corrected_at` (marca de corrección de hora, B-28).
- Enumeraciones `geo_status` (`valid`, `outside`, `unvalidated`), `geo_unvalidated_reason` (`no_location`,
  `site_without_coords`, `admin_record`, `low_accuracy`) y `attendance_correction_kind` (`time`, `geo`);
  `security_event_type` suma `attendance_time_corrected`, `geo_validation_overridden` y `geofence_radius_changed`.

La validación queda congelada: cambiar el radio o las coordenadas de la sede no recalcula los fichajes ya
guardados. La corrección de un administrador no pisa el resultado original (`geo_status` se conserva; el
frontend muestra «Validado (corregido)» cuando `geo_override_at` no es nulo).

### Fichajes (RPC modificadas)

`record_check_in`, `record_check_out`, `supervision_check_in` y `supervision_check_out` ganan el parámetro
`p_outside_reason text default null` (se descarta si el resultado no es `outside`; más de 300 caracteres:
`OUTSIDE_REASON_TOO_LONG`). Se eliminaron las firmas de 4 parámetros para no dejar sobrecargas ambiguas en
PostgREST; los llamados con 4 argumentos nombrados siguen funcionando. Devuelven la fila completa (con la
validación). La supervisión se valida contra la sede del turno supervisado. `admin_record_attendance`
(firma sin cambios) guarda `unvalidated` / `admin_record`.

### Correcciones (B-09, B-28, B-41)

`attendance_corrections (id, attendance_record_id, kind, old_recorded_at, new_recorded_at, reason, corrected_by,
created_at)`: RLS con una única política de lectura para dueño y administradores; `authenticated` solo tiene
`select`; sin `insert`, `update` ni `delete` (nada se borra). La escriben únicamente las RPC:

| RPC                                                             | Quién                        | Errores                                                                                                                                      |
| --------------------------------------------------------------- | ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------- |
| `correct_attendance_time(p_record_id, p_new_time, p_reason)`    | O, A con `manage_attendance` | `FORBIDDEN`, `RECORD_NOT_FOUND`, `SHIFT_CANCELLED`, `REASON_REQUIRED`, `TIME_REQUIRED`, `AT_OUT_OF_RANGE`, `SAME_TIME`, `INVALID_TIME_RANGE` |
| `override_geo_validation(p_record_type, p_record_id, p_reason)` | O, A con `manage_attendance` | `FORBIDDEN`, `INVALID_RECORD_TYPE`, `REASON_REQUIRED`, `RECORD_NOT_FOUND`, `GEO_ALREADY_VALID`, `GEO_ALREADY_OVERRIDDEN`                     |
| `set_geofence_radius(p_radius)`                                 | O, A (`app.require_admin`)   | `FORBIDDEN`, `RADIUS_OUT_OF_RANGE`                                                                                                           |

La hora nueva sigue la regla de `admin_record_attendance`: entre las 0:00 del día del turno (Argentina) y
`now()`; además el inicio tiene que seguir siendo anterior al fin. `p_record_type` vale `attendance` o
`supervision`. `override_geo_validation` devuelve el registro como `jsonb`.

Rastro en `security_events` (`target_id` es la persona afectada, porque es clave foránea a `profiles`; el
registro va en `details.record_id`): `attendance_time_corrected`, `geo_validation_overridden` y
`geofence_radius_changed` (por disparador `AFTER UPDATE` en `company_settings` y en `sites`, venga de
`set_geofence_radius` o de un `update` directo; el de la sede lleva `details.site_id`).

El radio propio de la sede se edita con el `update` directo de `sites` que ya usa el formulario (no hay RPC de
guardado de sede). El consentimiento: `app.enforce_company_settings_columns` actualiza
`location_consent_updated_at = now()` cuando cambia `location_consent_text` (solo el dueño puede cambiarlo).

### Vistas

Las columnas nuevas van siempre al final (`create or replace view`).

- `v_assignments_board`: `check_in_record_id`, `check_in_geo_status`, `check_in_geo_reason`, `check_in_distance_m`,
  `check_in_geofence_radius_m`, `check_in_accuracy_m`, `check_in_outside_reason`, `check_in_geo_overridden`,
  `check_in_time_corrected`, las mismas con `check_out_` y `has_outside_geo` (algún fichaje fuera de zona sin
  corregir). Sin coordenadas del fichaje.
- `v_my_day` y `v_my_history` (mismas columnas): `site_geofence_radius_m` (radio vigente de la sede),
  `geofence_max_accuracy_m` y, para `check_in_` y `check_out_`: `geo_status`, `geo_reason`, `distance_m`,
  `geofence_radius_m`, `geo_overridden`, `time_corrected`. Las coordenadas de la sede ya estaban
  (`site_latitude`, `site_longitude`).
- `v_my_supervisions`: `site_geofence_radius_m`, `geofence_max_accuracy_m` y, para `check_in_` y `check_out_`:
  `geo_status`, `geo_reason`, `distance_m`, `geofence_radius_m`, `geo_overridden`.
- `v_supervisions_admin`: para `check_in_` y `check_out_`: `record_id`, `geo_status`, `geo_reason`, `distance_m`,
  `geofence_radius_m`, `accuracy_m`, `outside_reason`, `geo_overridden`.
- `v_presence_today` (nueva, `security_invoker`, `app.is_admin()` en la definición; las coordenadas salen de `app.attendance_position`, ver 0054): una fila por empleado con
  inicio hoy (`kind = 'employee'`, `in_progress` = sin fin), por supervisión en curso o con inicio hoy
  (`'supervisor'`) y por sede con turno hoy (`'site'`). Trae persona, cliente, sede, horario, `check_in_at`,
  `check_out_at`, `latitude`, `longitude`, `accuracy_m` (del fichaje de inicio), `geo_status`, `geo_reason`,
  `distance_m`, `geofence_radius_m`, `geo_overridden`, `site_latitude`, `site_longitude` y `site_radius_m`
  (vigente). El empleado y el supervisor no ven ninguna fila (B-40).

### Historial (B-10)

Un `update` único dentro de `0052` evaluó todos los fichajes existentes con el radio vigente (150 m), tanto de
asistencia como de supervisión. Sin coordenadas: `unvalidated` / `no_location`; de origen `admin`:
`unvalidated` / `admin_record`.

### Privacidad de las coordenadas (migraciones `0054` y `0055`, P22.1b, B-40 y B-28)

Problema: las políticas de `select` de `0012` dan la fila entera de `attendance_records` y
`supervision_attendance` al supervisor (los fichajes de los empleados de los turnos que supervisa) y al
empleado (los propios). Con eso el supervisor leía `latitude`, `longitude` y `accuracy_m`, y el empleado
`geo_override_reason` y `geo_override_by`.

Técnica: privilegios de columna, más una función de definidor para administración.

- La RLS filtra filas, no columnas. Y `authenticated` es un solo rol de Postgres para los cuatro roles de la
  app, así que un `revoke` de columna se lo quita a todos, administradores incluidos. Por eso la lectura de
  administración no pasa por la tabla.
- Descartado: partir las tablas (obligaba a reescribir las RPC de fichaje, el historial, el seed y las
  pruebas) y una vista de definidor para `v_presence_today` (saltea la RLS de todo lo que lee y el linter de
  Supabase la marca). Las vistas siguen siendo `security_invoker`.

**Columnas sin `select` para `authenticated`** (en ambas tablas): `latitude`, `longitude`, `accuracy_m`,
`geo_override_by`, `geo_override_reason`. No las lee nadie por la API directa a la tabla: ni dueño, ni
administradores, ni supervisor, ni empleado. El resto de las columnas (incluidas `geo_override_at` y
`time_corrected_at`, para el «Corregido» sin motivo, y `site_distance_m`, `outside_reason`) conserva el `select`
y la RLS sigue igual. `select *` sobre estas dos tablas falla con `42501` para todos (también en PostgREST con
`select=*`): hay que pedir columnas por nombre. En `src/` el único uso era `fetchAttendanceTimeline`, que ya
pedía columnas explícitas.

**Caminos de lectura para dueño y administradores:**

- `app.attendance_position(p_record_type, p_record_id)`: función `security definer` interna (`app`, no se
  expone en la API) que devuelve latitud, longitud y precisión solo si `app.is_admin()` (se lee del JWT); para
  cualquier otro rol no devuelve filas. `execute` para `authenticated` y `service_role` (esta última sin
  efecto: no tiene rol de app, ver `0055`).
- Las vistas `v_presence_today` (`latitude`, `longitude`, `accuracy_m`), `v_assignments_board`
  (`check_in_accuracy_m`, `check_out_accuracy_m`) y `v_supervisions_admin` (ídem) leen esas columnas con la
  función. Mismas columnas y tipos que antes, siguen `security_invoker`; a los demás roles les devuelven `null`
  (`v_presence_today` además no les devuelve filas, como antes).
- `get_attendance_location(p_record_type text, p_record_id uuid) returns jsonb` (nueva): para el mini mapa de
  solo lectura del detalle del turno de administración (P22.4). `p_record_type`: `attendance` o `supervision`.
  Solo dueño y administradores (`app.require_admin`, no pide capacidad: es lectura). Devuelve un objeto con
  `record_type`, `record_id`, `kind`, `recorded_at`, `latitude`, `longitude`, `accuracy_m` (nulos si el fichaje
  no tiene posición), `geo_status`, `geo_reason`, `distance_m`, `geofence_radius_m` (el congelado al fichar),
  `geo_overridden`, `site_id`, `site_name`, `site_latitude`, `site_longitude` y `site_radius_m` (el vigente).
  Errores: `FORBIDDEN`, `INVALID_RECORD_TYPE`, `RECORD_NOT_FOUND`. No deja rastro en `security_events` (es una
  lectura).
- El motivo y el autor de una corrección de validación los lee administración en `attendance_corrections`
  (la columna `geo_override_reason` de la tabla ya no se lee). El empleado y el supervisor reciben cero filas
  de `attendance_corrections` (RLS, sin cambios) y ninguna columna del motivo.

**Qué pierde el empleado y el supervisor:** leer su propia posición de la tabla. No hace falta: el celular usa
el GPS en vivo al fichar (B-38, B-40) y las RPC de fichaje devuelven la fila propia (corren como definidor).

**Reglas para migraciones futuras:**

- Un `grant select on all tables in schema public to authenticated` (como el de `0017`) reabre las columnas. El
  pgTAP `0054` lo detecta (compara las columnas sin `select` con la lista exacta de las cinco).
- Una columna nueva en estas dos tablas nace sin `select` para `authenticated` (falla cerrada): hay que
  otorgarlo con `grant select (columna) on ...` para que las vistas y la app la lean.
- `0055` corrige un olvido de `0054`: `service_role` (Edge Function y scripts) consulta las vistas y no tenía
  `execute` sobre la función (lo detectó el pgTAP `0050`).

### Resumen de servicios y consentimiento (migración `0056`, P22.4b)

- `client_service_summary(p_client_id, p_from, p_to)` mantiene firma, retorno (`jsonb`) y permisos (`authenticated`;
  la RPC exige dueño o administrador). Cada elemento de `employees` suma `check_in_geo_status`,
  `check_in_geo_reason`, `check_in_distance_m`, `check_in_geo_overridden` y los cuatro `check_out_*`; son `null`
  si no hay fichaje. Nunca trae coordenadas ni precisión (B-20, B-40). El efectivo «Validado (corregido)» lo arma
  el front con `check_*_geo_overridden`.
- `accept_location_consent()` devuelve `timestamptz` y deja `profiles.location_consent_at = now()` para
  `auth.uid()`; `revoke_location_consent()` lo deja en `null`. `security definer`, `set search_path`,
  `execute` para `authenticated` y `service_role`, no para `anon`. Sin sesión: `FORBIDDEN`; sin perfil:
  `PROFILE_NOT_FOUND`.

### Pendientes conocidos

- `site_distance_m` (distancia a la sede) queda visible para el supervisor y el empleado: es parte de la
  validación que B-20 muestra y, con el radio de la sede, no permite ubicar a la persona con precisión. Si el
  dueño lo considera posición, se protege igual que las demás columnas.

## Credenciales visibles (migración `0075`, P26.1, CR-01 a CR-15)

Cambia una regla de base: la app guarda una **copia cifrada** de la contraseña de cada cuenta, que dueños y administradores ven según el rol (la de Supabase Auth sigue siendo un hash irreversible). Especificación: `Docs/Plan_Maestro/modulos/P26_credenciales_y_personal_administrativo.md`.

- **Enumeración `credential_source`**: `created`, `admin_reset`, `self_change`, `recovery`, `initial_delivery` (CR-11).
- **Tabla `account_credentials`**: `profile_id` (PK y FK a `profiles`: una fila por persona, cada cambio la reemplaza), `ciphertext` y `iv` (`text` en base64), `key_version` (hoy 1), `source`, `set_at` y `set_by`. **RLS activada sin políticas y `revoke all` a `anon` y `authenticated`**: solo la lee y escribe `service_role` desde la Edge Function. Ninguna vista ni RPC la menciona (lo verifica el pgTAP) y `scripts/lib/verificar-estructura.sql` la trata como excepción cerrada (`account_credentials_cerrada`).
- **Cifrado (CR-09)**: AES-256-GCM con Web Crypto, IV aleatorio de 12 bytes por cifrado y clave de 32 bytes en base64 en el secreto `CREDENTIALS_KEY` de la función (distinta en `App_dev` y en `App`). Vive en `supabase/functions/_shared/credentials.ts` (`encrypt` / `decrypt`); la base nunca ve la contraseña en claro. Si la clave se pierde o rota, las copias quedan ilegibles y la ficha muestra «No disponible» (las contraseñas reales siguen andando).
- **`security_event_type`**: valores nuevos `credentials_viewed` (la administración pidió ver una contraseña; `details = {status}`, nunca la contraseña) y `password_changed_by_user` (`details = {origin}`).
- **Edge Function `admin-users`**: acciones nuevas `get_credentials` y `change_own_password`; `create_user` y `reset_password` guardan la copia. Contrato en `supabase/functions/README.md`.
- **Tests**: `supabase/tests/0075_p26_1_credenciales.test.sql` (estructura, restricciones, tipos de evento, ningún privilegio para `anon` ni `authenticated` con cada rol, sin vistas ni funciones que la expongan) y `deno test` en `supabase/functions` (quién ve a quién, cifrado de ida y vuelta, clave equivocada, alta, reseteo y cambio propio).

## Enumeraciones (04 sección 3)

Las 15 enumeraciones del modelo, en el esquema `public`, migración `0002_enums.sql`. Agregar un
valor más adelante es `alter type ... add value ...`, sin rehacer nada: así entran los estados de
los módulos futuros.

| Enum                      | Valores (en orden)                                                                                                                                                                                                                                                                                                                                                                            |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `app_role`                | `owner`, `admin`, `supervisor`, `employee`                                                                                                                                                                                                                                                                                                                                                    |
| `admin_capability`        | `manage_users`, `cancel_shifts`, `edit_ratings`, `edit_checklists`, `manage_attendance`, `generate_shifts`, `manage_supervisions`, `manage_stock` (0069)                                                                                                                                                                                                                                      |
| `client_status`           | `active`, `suspended`, `closed`                                                                                                                                                                                                                                                                                                                                                               |
| `site_status`             | `active`, `inactive`                                                                                                                                                                                                                                                                                                                                                                          |
| `employee_status`         | `active`, `terminated`                                                                                                                                                                                                                                                                                                                                                                        |
| `service_status`          | `active`, `paused`, `ended`                                                                                                                                                                                                                                                                                                                                                                   |
| `shift_status`            | `scheduled`, `assigned`, `in_progress`, `completed`, `cancelled`                                                                                                                                                                                                                                                                                                                              |
| `assignment_status`       | `expected`, `delay_notified`, `absence_notified`, `present`, `finished`                                                                                                                                                                                                                                                                                                                       |
| `task_status`             | `pending`, `in_progress`, `done`, `not_done`                                                                                                                                                                                                                                                                                                                                                  |
| `attendance_kind`         | `check_in`, `check_out`                                                                                                                                                                                                                                                                                                                                                                       |
| `attendance_source`       | `employee_app`, `admin`                                                                                                                                                                                                                                                                                                                                                                       |
| `notice_kind`             | `delay`, `absence`, `on_the_way` (0032)                                                                                                                                                                                                                                                                                                                                                       |
| `absence_reason`          | `illness`, `personal`, `procedure`, `transport`, `other`                                                                                                                                                                                                                                                                                                                                      |
| `supervision_status`      | `assigned`, `in_progress`, `completed`, `not_done`, `cancelled`                                                                                                                                                                                                                                                                                                                               |
| `security_event_type`     | `sign_in`, `sign_in_failed`, `user_created`, `user_deactivated`, `user_reactivated`, `password_reset_by_admin`, `sessions_revoked`, `roles_changed`, `capabilities_changed`, `email_changed`, `admin_action_rejected` (0030), `name_changed` (0032), `stock_movement_voided`, `supply_price_changed` (0069), `credentials_viewed`, `password_changed_by_user` (0075), `record_deleted` (0078) |
| `stock_movement_kind`     | `entry`, `return`, `withdrawal`, `adjustment`, `count`, `reversal` (0069, módulo E)                                                                                                                                                                                                                                                                                                           |
| `stock_adjustment_reason` | `count`, `breakage`, `expired`, `data_error`, `other` (0069, módulo E)                                                                                                                                                                                                                                                                                                                        |
| `supply_shortage_status`  | `open`, `resolved` (0069, módulo E)                                                                                                                                                                                                                                                                                                                                                           |

Las etiquetas en español para pantalla están en `04_Modelo_de_Datos.md` sección 3; no se
duplican acá para no desincronizarse.

## Migraciones aplicadas

Ver `supabase/migrations/README.md` para la tabla completa y actualizada. Hasta este paquete:
`0001_extensions_and_schema_app.sql` (DB-001), `0002_enums.sql` (DB-002),
`0003_profiles_roles_capabilities.sql` (DB-003, DB-004, DB-005),
`0004_company_holidays_security_events.sql` (DB-006),
`0005_clients_sites.sql` (DB-007), `0006_employees.sql` (DB-008),
`0007_services_shifts_assignments.sql` (DB-009), `0008_checklists_tasks.sql` (DB-010),
`0009_attendance.sql` (DB-011), `0010_supervisions_ratings.sql` (DB-012),
`0011_views.sql` (DB-013), `0012_rls_policies.sql` (DB-014),
`0013_rpc_users.sql` (DB-015), `0014_storage_buckets.sql` (DB-016),
`0015_indexes.sql` (DB-018), `0016_hardening.sql` y `0017_grants.sql` (DB-017). Con esto queda
completo el modelo de datos de F4 (todas las migraciones de la sección 11 del modelo, `0001` a
`0017`). `0018_performance_shifts_board.sql` (DB-024, P04.6) llega después, fuera de la
numeración de la sección 11 del modelo (que termina en `0017`): es un índice adicional que salió
de la revisión de rendimiento con un seed ampliado, no de un bloque nuevo del modelo de datos --
ver "Rendimiento" más arriba. `0019_security_events_sign_in.sql` (AUTH-009, P06.1) llega todavía
después, ya en F6: `app.log_sign_in()` y el trigger `trg_log_sign_in` sobre `auth.sessions`, que
registra el inicio de sesión en `security_events` -- ver "Registro del inicio de sesión" más
arriba. En F7 (P07.1), sin tarea `DB-0xx` propia (encargo explícito de Mike sobre la ventana de
revocación y la Edge Function `admin-users`): `0020_permission_functions_active_check.sql`,
`0021_admin_revoke_user_sessions.sql` y `0022_own_row_policies_active_check.sql` -- ver "Ventana
de revocación" y "Edge Function `admin-users`" más arriba. En F10 (P10.1, SHIFT-001 a SHIFT-005):
`0023_rpc_shifts.sql` -- las cinco RPC de turnos (`create_shift`, `generate_shifts`,
`update_shift_time`, `cancel_shift`, `reload_shift_tasks`), numerada `0023` porque `0013` ya lo
usa `0013_rpc_users.sql` -- ver "RPC de turnos" más arriba. En F11 (P11.1, ASSIGN-002 a
ASSIGN-004): `0024_rpc_assignments.sql` -- las cuatro RPC de asignaciones y dotación
(`assign_employee`, `remove_assignment`, `update_assignment_time`, `update_shift_details`) -- ver
"RPC de asignaciones y dotación" más arriba. En F12 (P12.1, TASK-001):
`0025_rpc_tasks.sql` -- `clone_checklist_template` y `update_task_status` -- ver "RPC de tareas y
checklists" más arriba. En F13 (P13.1, ATT-001, ATT-002): `0026_rpc_attendance.sql` --
`record_check_in`, `record_check_out` y `set_assignment_notes` -- ver "RPC de asistencia del
empleado y observación" más arriba. En F14 (P14.1, ABS-002, ATT-007):
`0027_rpc_notices_admin_attendance.sql` -- `notify_delay`, `notify_absence`,
`admin_record_attendance` y `close_assignment`, más las columnas nuevas de `v_assignments_board`/
`v_my_day` -- ver "RPC de avisos y asistencia administrativa" más arriba. Corrección chica de F14
(P14.2, revisión visual, sin tarea `DB-0xx` propia): `0028_v_my_day_own_actions.sql` -- ver
"`v_my_day`: acciones propias no encienden el aviso de cambios (P14.2)" más arriba. En F18
(P18.6, corrección de defectos de la matriz de permisos y de la prueba de carga):
`0030_p18_6_permisos_y_rendimiento.sql` y `0031_p18_6_service_role_funciones_de_vistas.sql` -- ver
"Correcciones de P18.6" más arriba. En F19 (P19.5a, ajustes de la reunión del 6 oct 2026):
`0032_p19_5a_enums.sql` y `0033_p19_5a_ajustes_reunion.sql` -- ver "Ajustes de la reunión del
6 oct 2026" más arriba. En F19 (P19.5e, vencimiento de «En camino» y permiso de
`v_employee_ratings`): `0034_p19_5e_en_camino_vence.sql` -- ver "Vencimiento de «En camino»". En F19 (P19.6 paquete B, AJ2-09 y AJ2-10): `0037_p19_6b_tope_de_horas_y_a_terminar.sql` X
En F19 (P19.6 paquete D, AJ2-04 y AJ2-15): `0040_p19_6d_banco_y_observacion.sql` -- ver "Datos bancarios y observación del turno".
En F19 (P19.6 paquete F, AJ2-17): `0041_p19_6f_asignar_al_crear.sql` -- ver "Asignar empleados al crear turnos".
En F19 (P19.6 paquete E, AJ2-03): `0042_p19_6e_avisos_y_anuncios.sql` -- ver "Avisos y anuncios".
En F19 (P19.7 paquete B, AJ3-05 y AJ3-01): `0044_p19_7_servicios.sql` -- ver "Servicios: repetición mensual y eliminación".
En F19 (P19.7 paquete R, AJ3-08): `0046_p19_7_turno_repetido.sql` -- ver "Turno suelto repetido".
En F21 (P21.1, módulo H): `0047_p21_1_evidencia.sql` -- ver "Evidencia fotográfica: fotos y videos del turno".
En F21 (P21.8a, módulo H): `0058_p21_8_eliminar_evidencia.sql` -- ver "Eliminar evidencia para liberar espacio".
En F22 (P22.1, módulo B1): `0052_p22_1_geolocalizacion.sql`, `0053_p22_1_correcciones_eventos.sql`, `0054_p22_1b_privacidad_coordenadas.sql`, `0055_p22_1b_execute_service_role.sql` y `0056_p22_4b_resumen_y_consentimiento.sql` -- ver "Módulo B1: geolocalización y corrección de fichajes" y "Privacidad de las coordenadas".
En F25 (P25.1, módulo E): `0069_p25_1_enums.sql`, `0070_p25_1_insumos_y_stock.sql` y `0071_p25_1_imagenes_insumos.sql` -- ver "Insumos y control de stock".
En F25 (P25.5, módulo E): `0072_p25_5_retiro_en_nombre_de.sql` y `0073_p25_5_validaciones_insumos.sql` -- ver "Retiro en nombre de otra persona" y "Validación de valores y topes".
En F25 (P25.8, módulo E): `0074_p25_8_catalogo_inicial_insumos.sql` -- carga de datos (no de esquema) pedida por los dueños el 28 oct 2026: 4 categorías y 16 artículos iniciales de Insumos con stock, precios y mínimo en cero y su fila de alta en el historial de precios; idempotente (no pisa categorías ni códigos existentes).
En F26 (P26.1, credenciales visibles): `0075_p26_1_credenciales.sql` -- ver «Credenciales visibles».
En F26 (P26.7, personal administrativo): `0076_p26_7_personal_administrativo.sql` -- ver «Personal administrativo».
En F26 (P26.7b, fichar como empleado): `0077_p26_7b_fichar_como_empleado.sql` -- ver «Fichar como empleado».
En F27 (P27.1, observaciones de los dueños): `0078_p27_1_categorias_y_borrado_del_dueno.sql`, `0079_p27_1_coordinacion.sql` y `0080_p27_1_fijos_en_lote.sql` -- ver «Observaciones de los dueños».
En F28 (P28.1, observaciones de la dirección del 11 nov): `0082_p28_1_observaciones_11_nov.sql` -- ver «Migración 0082».

## Personal administrativo (migración `0076`, P26.7, CR-16 a CR-19)

Un dueño o administrador que trabaja lleva además el rol `employee` y una fila en `employees`; con eso aparece solo en el listado, en las asignaciones y en las horas. La migración no toca datos: solo funciones, un trigger y comentarios.

- **Alta con ficha (CR-17).** `admin_create_user_records` (misma firma, solo `service_role`): si los roles incluyen `owner` o `admin`, la ficha es obligatoria (`EMPLOYEE_DATA_REQUIRED`, DNI no vacío) y el rol `employee` se suma solo. Se conservan la transacción, la retoma de 0035, las capacidades del admin y la copia de contraseña de P26.1 (que la guarda la Edge Function antes). La Edge Function `admin-users`, acción `create_user`, aplica la misma regla antes de tocar Auth y registra los roles efectivos en `user_created`.
- **`app.insert_employee_record(p_profile_id, p_actor_id, p_employee jsonb) returns integer`** (interna, sin permisos para `anon`/`authenticated`): el insert de la ficha con `DNI_IN_USE`, `EMPLOYEE_NUMBER_IN_USE` y `VALIDATION_ERROR`; legajo pedido o máximo + 1. La usan el alta y `add_employee_record`.
- **`add_employee_record(p_profile_id uuid, p_employee jsonb) returns employees`** (CR-18): solo el dueño (`FORBIDDEN`). Crea la ficha de una persona activa que no la tiene y le suma `employee`, en una transacción (bloquea el perfil). Errores: `PROFILE_NOT_FOUND` (no existe, está inactiva o dada de baja), `ALREADY_EMPLOYEE`, `EMPLOYEE_DATA_REQUIRED` (sin DNI), `DNI_IN_USE`, `EMPLOYEE_NUMBER_IN_USE`, `VALIDATION_ERROR`. Evento `roles_changed` con `roles_previous`, `roles_new` y `employee_record_added = true` (no se agregó un tipo de evento: el efecto de seguridad es que la persona gana un rol). `p_employee` lleva los mismos campos que el alta: `dni` (obligatorio), `employee_number`, `cuil`, `address`, `birth_date`, `hire_date`, `emergency_contact_name`, `emergency_contact_phone`, `emergency_contact_relationship`, `notes`.
- **Baja de un dueño o admin (CR-19).** La baja laboral es un `update` de `employees.status`/`terminated_at` más la Edge Function `deactivate_user`. La función ya rechazaba a un admin sobre un dueño o admin, pero la RLS de `employees` dejaba el `update` a cualquier admin. El trigger `trg_guard_employee_termination` (`app.guard_employee_termination`) rechaza con `FORBIDDEN` el cambio de `status`, `terminated_at` o `deleted_at` cuando la persona tiene `owner`/`admin` y quien edita no es el dueño. No actúa sin sesión de usuario (`service_role`, migraciones) ni sobre empleados comunes.
- **Sin cambios.** `employees_update_admin` y las políticas `*_write_admin` de `employee_availability`, `employee_client_permissions` y `employee_leaves` (por rol, no distinguen a quién pertenece la fila: un admin ya edita disponibilidad, habilitaciones, licencias y ficha de un dueño); `set_user_roles` (un admin no toca a dueños ni admins; si a un dueño o admin se le quita `employee`, la fila de `employees` queda, P-014); `v_employees` y las RPC de asignación (leen de `employees`, sin filtrar por rol). La regla de 0030 sobre `profiles` también sigue: un admin no edita el perfil (nombre, teléfono, email de contacto) de un dueño o admin.
- **Tests**: `supabase/tests/0076_p26_7_personal_administrativo.test.sql` (alta con y sin ficha, `add_employee_record` por dueño, admin, empleado, sobre quien ya es empleado y con DNI/legajo repetidos, edición laboral de un admin sobre un dueño, baja prohibida al admin y permitida al dueño, quitar `employee`) y `deno test` de `create_user` con `admin` y `owner`.

## Fichar como empleado (migración `0077`, P26.7b, CR-16)

Un dueño o administrador que también es empleado actúa **como empleado** sobre su propio turno desde el celular. Regla: si quien llama es el empleado asignado (rol `employee` y `employee_id = auth.uid()`), la RPC sigue el camino del empleado (mismas validaciones, origen `employee_app` y mensajes), aunque además sea `owner` o `admin`; el camino de administración queda para asignaciones de otras personas. La migración no toca datos ni firmas.

- **Cambian** (`create or replace`, mismos grants, mismos códigos): `notify_delay` y `notify_absence` (titular: origen `employee_app`, sin `manage_attendance`, ventana de aviso y motivo obligatorio del empleado), `set_assignment_notes` (titular: `SHIFT_COMPLETED` en turno terminado) y `update_task_status` (titular del turno, es decir con asignación vigente en él: `TASK_LOCKED` fuera de su ventana `present`).
- **Ya estaban bien**: `record_check_in`/`record_check_out`, `notify_on_the_way` y las RPC de evidencia (`require_role` de empleado y control de titularidad), `register_withdrawal`/`report_supply_shortage` y sus opciones de turno y sede (priorizan al empleado), `mark_supervision_not_done` (el camino admin y el del coordinador hacen lo mismo), las de jornada y supervisión (rol `supervisor`) y `v_my_day`/`v_my_history` (filtran por `auth.uid()`). Son administrativas a propósito: `admin_record_attendance`, `set_absence_certificate`, `close_assignment`, `remove_assignment`.
- **Tests**: `supabase/tests/0077_p26_7b_fichar_como_empleado.test.sql`.

## Observaciones de los dueños (migraciones `0078` a `0080`, P27.1, OD-05 a OD-11 y OD-20 a OD-23)

Tres migraciones. Los errores son `P0001` con el código en `hint` (los bloqueos de un borrado llevan además el arreglo JSON en `detail`). Tipos regenerados en `src/lib/database.types.ts`.

### `0078`: categorías de clientes y borrado del dueño

- **`client_categories`** (OD-20): `id`, `name` (1 a 60, sin espacios en los bordes, único entre las vigentes sin distinguir mayúsculas), `sort_order`, `deleted_at` (baja lógica), auditoría. Lee dueño y administrador (RLS); no hay `insert`/`update`/`delete` directos: se escribe por RPC. La migración carga Edificio, Empresa, Casa y Final de obra (idempotente). **`clients.category_id`** (nula; los clientes anteriores quedan sin categoría); el trigger `trg_clients_check_category` rechaza una categoría inexistente o dada de baja con `CATEGORY_NOT_FOUND` (los clientes se escriben con `insert`/`update` directos, dueño y administrador). `v_clients` suma `category_id` y `category_name` al final.
- **RPC de categorías** (capacidad de clientes = `app.require_admin`: dueño o administrador): `upsert_client_category(p_name, p_id default null, p_sort_order default null) returns client_categories` (alta o edición; sin orden queda al final; `NAME_REQUIRED`, `NAME_TOO_LONG`, `CATEGORY_NOT_FOUND`, `CATEGORY_NAME_TAKEN`), `reorder_client_categories(p_ids uuid[]) returns setof client_categories` (las de la lista primero y en ese orden; `CATEGORY_NOT_FOUND`) y `remove_client_category(p_id) returns jsonb` (baja lógica; los clientes que la tenían quedan sin categoría; devuelve `{category, clients_cleared}`).
- **Borrado físico del dueño** (excepción a P-014, OD-22 y OD-23). Para cada entidad hay una vista previa `owner_delete_preview_*` y un borrado `owner_delete_*`; solo `owner` (`FORBIDDEN` si no). El borrado repite dentro de la transacción las mismas comprobaciones, verifica el nombre escrito (`p_confirm_name`, sin distinguir mayúsculas ni espacios de más: `CONFIRM_NAME_MISMATCH`, que se verifica antes que los bloqueos), borra de abajo hacia arriba y deja un evento **`record_deleted`** en `security_events` (`actor_id` = el dueño, `target_id` nulo; `details`: `entity`, `record_id`, `name`, `deleted_counts` y `snapshot` con la copia JSON de lo borrado). Si hay un bloqueo: `DELETE_BLOCKED`, con el mensaje de cada bloqueo y `detail` = `[{code, count, message}]`. Las claves foráneas (sin cascada) quedan como última red.
  - Vista previa: `{entity, id, name, can_delete, blockers: [{code, count, message}], will_delete: [{code, label, count}], ...}`.
  - **Turno** (`owner_delete_preview_shift(p_shift_id)`, `owner_delete_shift(p_shift_id)`, sin nombre que escribir): historia = fichajes (`HAS_ATTENDANCE`), avisos de demora o ausencia (`HAS_NOTICES`), supervisiones en cualquier estado (`HAS_SUPERVISIONS`), calificaciones (`HAS_RATINGS`), fotos o videos aunque estén dados de baja (`HAS_MEDIA`), tareas con actividad, es decir distintas de «pendiente» (`HAS_DONE_TASKS`), movimientos de stock del turno (`HAS_STOCK`) y avisos de faltante (`HAS_SHORTAGES`). Se borran con él sus asignaciones sin historia, sus tareas y su observación. `SHIFT_NOT_FOUND`.
  - **Servicio** (`owner_delete_preview_service(p_service_id)`, `owner_delete_service(p_service_id, p_confirm_name)`): bloquea `HAS_SHIFTS` (cualquier turno que le quede, también los dados de baja). Borra sus empleados fijos. `SERVICE_NOT_FOUND`. `delete_service` (0044) sigue disponible para dueño y administrador y borra el servicio junto con sus turnos sin historia.
  - **Turnos de un servicio desde una fecha** (`owner_delete_preview_service_shifts(p_service_id, p_from_date)`, `owner_delete_service_shifts(p_service_id, p_from_date, p_confirm_name)`): borra los turnos con fecha >= `p_from_date` sin historia y saltea los demás (no es un error); la vista previa trae `deletable_count`, `skipped_count` y `skipped: [{shift_id, shift_date, reasons: [códigos de historia], message}]`. `FROM_DATE_REQUIRED`, `SERVICE_NOT_FOUND`. Sin nada para borrar no deja evento.
  - **Sede** (`owner_delete_preview_site(p_site_id)`, `owner_delete_site(p_site_id, p_confirm_name)`): bloquea `HAS_SERVICES`, `HAS_SHIFTS` (cuentan los dados de baja), `HAS_STOCK` (movimientos de stock de la sede) y `HAS_SHORTAGES`. Borra sus preferencias de coordinadores y su plantilla de checklist propia con sus tareas. `SITE_NOT_FOUND`.
  - **Cliente** (`owner_delete_preview_client(p_client_id)`, `owner_delete_client(p_client_id, p_confirm_name)`, acepta razón social o nombre comercial): bloquea `HAS_SITES`, `HAS_SERVICES` y `HAS_SHIFTS`. Borra contactos, datos bancarios, habilitaciones de empleados, preferencias de coordinadores y plantilla de checklist con sus tareas. Devuelve `photo_path` (el archivo de Storage que queda huérfano). `CLIENT_NOT_FOUND`.
  - **Empleado** (`owner_delete_preview_employee(p_employee_id)`, `owner_delete_employee(p_employee_id, p_confirm_name)`, acepta «Nombre Apellido» o «Apellido Nombre»): bloquea `IS_SELF`, `IS_OWNER` (un dueño no se elimina), `HAS_ATTENDANCE`, `HAS_NOTICES`, `HAS_RATINGS`, `HAS_MEDIA`, `HAS_SUPERVISIONS`, `HAS_WORKDAYS` (jornadas de coordinador), `HAS_STOCK` (retiros o cargas de stock), `HAS_STOCK_COUNTS`, `HAS_SHORTAGES`, `HAS_HISTORY_ASSIGNMENTS` (asignación vigente en un turno con historia) y `HAS_OTHER_RECORDS` (red de seguridad: la persona figura en cualquier clave foránea hacia `profiles` que no se borre con ella, por ejemplo `created_by` de un cliente; el mensaje nombra `tabla.columna`; se recorre `pg_constraint`, así que una tabla nueva queda cubierta sola). Borra asignaciones, disponibilidad, licencias, habilitaciones, fijos, preferencias, roles, capacidades, contraseña guardada, datos bancarios, lecturas y destinos de anuncios, la ficha y el perfil. Los eventos de seguridad anteriores de la persona se conservan desvinculados (`actor_id`/`target_id` nulos y `details.actor_deleted`/`target_deleted` con el id y el nombre). **No borra el usuario de Auth**: lo hace la acción `delete_user` de `admin-users` (ver abajo). `EMPLOYEE_NOT_FOUND`. La copia del evento no lleva la contraseña guardada ni los datos bancarios.
- **Edge Function `admin-users`, acción `delete_user`** `{profile_id, confirm_name}` (solo dueño; las otras acciones no cambian): llama a `owner_delete_employee` con el JWT del dueño y, solo si salió bien, borra el usuario de Auth con la `service_role` y el avatar de Storage, y registra un `record_deleted` (`entity: auth_user`). Si la base bloquea o el nombre no coincide, Auth no se toca. Si Auth fallara después de la base, responde `AUTH_DELETE_FAILED` (500) y repetir la acción termina de borrar al usuario huérfano. Errores: `FORBIDDEN` (403), `VALIDATION_ERROR`, `CANNOT_DELETE_SELF` (409), `EMPLOYEE_NOT_FOUND` (404), `PROFILE_NOT_FOUND` (404, sin perfil ni usuario), `CONFIRM_NAME_MISMATCH` (400), `DELETE_BLOCKED` (409, con `error.details` = los bloqueos), `AUTH_DELETE_FAILED` (500). El tipo de evento `record_deleted` se agregó a `security_event_type` en esta migración.
- **Tests**: `supabase/tests/0078_p27_1_categorias_y_borrado_del_dueno.test.sql` y `deno test supabase/functions/admin-users/index.p27_1.test.ts`.

### `0079`: coordinación

- **OD-10**: se quita el índice único `supervisions_shift_id_supervisor_id_key` (queda `supervisions_shift_id_supervisor_id_idx`, no único): un coordinador puede abrir otra supervisión del mismo turno el mismo día; varios coordinadores en el mismo turno siguen igual (CJ-05). Desaparece `ALREADY_SUPERVISED`. `app.supervisor_today` / `v_supervisor_today`: `my_supervision_id` y `my_supervision_status` son los de la supervisión abierta y, si no hay, los de la última no cancelada; `supervisors` las trae todas.
- **OD-08**: `take_supervision` acepta cualquier turno de hoy no cancelado (`SHIFT_NOT_SUPERVISABLE`, `NOT_TODAY`): en curso, terminado o sin empezar, haya fichado o no el empleado. Se mantienen la jornada iniciada y sin pausa (CJ-07: `WORKDAY_NOT_STARTED`, `WORKDAY_ENDED`, `WORKDAY_PAUSED`) y una abierta a la vez (CJ-08: `SUPERVISION_ALREADY_OPEN`).
- **OD-09**: `complete_supervision` no exige calificaciones (desaparece `RATINGS_PENDING`); sigue registrando el fin. `discard_supervision` sigue para la que no tiene calificaciones (`SUPERVISION_HAS_RATINGS`). `rate_employee` no cambia.
- **OD-06 y OD-07** (capacidad `manage_attendance`; motivo obligatorio; traza de CJ-32: `corrected_at`/`corrected_by`/`correction_reason` en los eventos, `supervisor_workdays.corrected = true` y `workday_corrected` en `security_events`; las horas tienen que estar dentro del día de la jornada y no ser futuras, `AT_OUT_OF_RANGE`):
  - `admin_end_workday(p_workday_id, p_reason, p_at default null)` (la hora por defecto es ahora): finaliza la jornada. Cierra la pausa abierta (el fin la cierra) y deja «Sin cerrar» la supervisión abierta (fin sin posición con el motivo «Cierre por la administración», como el cierre automático). `WORKDAY_NOT_FOUND`, `REASON_REQUIRED`, `WORKDAY_ENDED`, `AT_OUT_OF_RANGE`, `AT_BEFORE_LAST_EVENT` (anterior al último registro), `INVALID_EVENT_ORDER`.
  - `admin_close_workday_pause(p_event_id, p_reason, p_at default null)`: agrega la reanudación de una pausa abierta (`p_event_id` es el evento `pause`). `EVENT_NOT_FOUND`, `REASON_REQUIRED`, `EVENT_NOT_PAUSE`, `PAUSE_NOT_OPEN`, `AT_OUT_OF_RANGE`, `INVALID_TIME_RANGE` (no posterior al inicio de la pausa), `INVALID_EVENT_ORDER`.
  - `admin_correct_workday_event(p_event_id, p_reason, p_new_time default null, p_remove default false, p_pause_reason default null)`: **cambia de firma** (suma `p_pause_reason`; las llamadas anteriores funcionan igual). `p_pause_reason`: texto nuevo del motivo de una pausa; cadena vacía lo borra (es opcional, CJ-16); nulo no lo toca. Se puede cambiar hora y motivo juntos. Códigos nuevos: `EVENT_NOT_PAUSE`, `REASON_TOO_LONG` (300), `NO_CHANGES`; `TIME_REQUIRED` ahora significa «ni hora ni motivo de pausa». El mensaje de `EVENT_NOT_CORRECTABLE` remite a la corrección de la supervisión. `security_events` guarda el motivo anterior y el nuevo.
  - `admin_correct_supervision_time(p_supervision_id, p_reason, p_start_at default null, p_end_at default null) returns jsonb`: corrige inicio y/o fin de una supervisión (el registro de `supervision_attendance` y los eventos `supervision_start`/`supervision_end`, con `corrected_from`). `SUPERVISION_NOT_FOUND`, `REASON_REQUIRED`, `TIME_REQUIRED`, `SUPERVISION_NOT_EDITABLE` (cancelada), `NOT_STARTED`, `SUPERVISION_NOT_CLOSED` (se pide el fin de una supervisión que no lo tiene: se cierra o se finaliza la jornada antes), `AT_OUT_OF_RANGE`, `INVALID_TIME_RANGE`, `SAME_TIME`, `INVALID_EVENT_ORDER`. Devuelve `{supervision_id, status, check_in_at, check_out_at, duration_minutes, workday}`.
- **OD-05**: `v_supervisor_workdays_admin` suma al final `list_status` (`open` | `closed` | `auto_closed`; «corregida» es `corrected = true`), `is_open`, `open_pause_event_id`, `open_supervision_id`, `supervisor_employee_number` y `supervisor_avatar_path`. Filtros de la pantalla: período = `work_date`, coordinador = `supervisor_id`, estado = `list_status`/`corrected`.
- **Tests**: `supabase/tests/0079_p27_1_coordinacion.test.sql`; se actualizaron `0010_supervisions_ratings`, `0063_p24_1_supervision_libre`, `0063_p24_1_jornada_coordinador`, `0064_p24_correcciones`, `0002_enums` y `0069_p25_1_enums`.

### `0080`: empleados fijos en lote (OD-11)

- **`assignments.from_fixed`** (boolean, por defecto `false`): origen de la asignación. El trigger `trg_assignments_mark_from_fixed` lo pone en `true` al insertar si el empleado es, en ese momento, fijo del servicio del turno (cubre `generate_shifts`, `create_shift` y la asignación individual sin tocarlos). Las asignaciones vigentes anteriores a la migración se marcaron con el mismo criterio (las del empleado que hoy es fijo del servicio del turno). Un empleado que dejó de ser fijo antes de la migración y conserva asignaciones futuras queda como «a mano».
- **`apply_service_fixed_employees(p_service_id, p_from_date) returns jsonb`** (O, A): en cada turno del servicio con fecha >= `p_from_date` quita las asignaciones de origen fijo de quienes ya no son fijos (baja lógica con el motivo «Cambio de los empleados fijos del servicio») y asigna a los fijos que faltan con `app.assign_employee_core` en modo estricto, o sea las mismas validaciones que la asignación individual (`ON_LEAVE`, `ASSIGNMENT_OVERLAP`, `OUTSIDE_AVAILABILITY`, `EMPLOYEE_NOT_ACTIVE`, `SHIFT_FULL`...). No toca turnos cancelados, que ya empezaron, con fichajes o con avisos, ni a los empleados agregados a mano. `FROM_DATE_REQUIRED`, `SERVICE_NOT_FOUND`. Devuelve `{service_id, from_date, fixed_employee_ids, updated_count, unchanged_count, skipped_count (turnos salteados), partial_count (turnos donde algún fijo no se pudo asignar), assignments_removed, assignments_added, updated: [{shift_id, shift_date, removed: [{employee_id, employee_name}], added: [...]}], skipped: [{scope: "shift" | "employee", shift_id, shift_date, employee_id, employee_name, code, message}]}`. Códigos con `scope = shift`: `SHIFT_CANCELLED`, `SHIFT_STARTED`, `HAS_ATTENDANCE`, `HAS_NOTICES`.
- **Tests**: `supabase/tests/0080_p27_1_fijos_en_lote.test.sql`.

## Cómo escribir una migración

1. Un archivo por bloque de `04_Modelo_de_Datos.md` sección 11, numerado en ese orden
   (`0003_...`, `0004_...`, ...). Nunca se edita un archivo ya aplicado en `App_dev`: un cambio
   posterior es una migración nueva.
2. Objetos schema-calificados siempre (`public.mi_tabla`, `app.mi_funcion`), sin depender de
   `search_path` implícito.
3. Todo lo que la sección 0 exige (trazabilidad, baja lógica, RLS habilitada, `security_invoker`
   en vistas, `security definer` + `search_path` fijo en RPC) se agrega en el mismo archivo que
   crea el objeto, salvo que el modelo lo separe explícitamente en su propio archivo (por ejemplo,
   las políticas RLS van todas juntas en `0012_rls_policies.sql`). En particular: **toda tabla
   nueva lleva `alter table ... enable row level security` en el mismo archivo que la crea**,
   aunque sus políticas lleguen recién en `0012` -- ver "Personas y acceso" más abajo para por
   qué no es opcional (el ACL por defecto de `public` ya expone las tablas nuevas a
   `anon`/`authenticated`). Toda función nueva de `app` lleva `set search_path` fijo desde que se
   crea (lección de P04.1: las tres funciones de `0001` quedaron sin él; corregido con `alter
function` -- sin recrearlas, ver más abajo -- en `0016_hardening.sql`, P04.5 tramo B).
4. Cada migración trae su/s test/s pgTAP (`supabase/tests/`, ver esa carpeta) antes de darse por
   terminada.
5. `pnpm exec supabase db push --dry-run` para previsualizar, después `pnpm db:push` contra
   `App_dev` (nunca contra `App` sin encargo explícito de F20). `pnpm exec supabase migration
list` tiene que mostrar el archivo igual en local y en remoto.
6. Si el esquema público cambió, `pnpm db:types` (dos veces: la segunda no debe generar diff).

## Cómo correr pgTAP (DB-022, TEST-001)

`pnpm db:test` (`scripts/db-test.sh`) corre `supabase test db`, que ejecuta `pg_prove` dentro de
un contenedor:

- **Local:** con Docker Desktop prendido, verificar primero que el servidor responde
  (`docker version` tiene que devolver también la sección `Server`, no solo `Client`). Si no
  responde, `pnpm db:test` (y por lo tanto `supabase test db --linked`) va a fallar: no hay otra
  vía sin Docker (ADR-023). Con Docker respondiendo, corre contra el proyecto vinculado
  (`App_dev`).
- **CI:** con la variable `SUPABASE_DB_URL_DEV` (secreto de GitHub), corre con `--db-url` contra
  `App_dev`, en un runner que ya trae Docker.

Para probar una migración nueva antes de tocar `App_dev`, usar la base local de Docker:
`pnpm exec supabase start -x studio,vector,logflare,mailpit,realtime,edge-runtime,imgproxy` (liviano),
`pnpm exec supabase migration up --local` y `pnpm exec supabase test db` (sin `--linked`).
`pnpm exec supabase gen types typescript --local` regenera los tipos contra esa base; hay que
conservar a mano el bloque `__InternalSupabase` del principio de `database.types.ts`, que la
generación local no incluye.

`App_dev` también sirve de staging, así que ningún archivo de test puede dejar cambios: la
convención completa (transacción con `rollback`, `set local role postgres`, `search_path`,
creación de la extensión `pgtap` dentro de esa misma transacción, nombre de archivo, fixtures de
rol) está en `supabase/tests/README.md`.

Con `--linked`, la CLI entra con el rol temporal `cli_login_postgres`, que es miembro de
`postgres` pero **no hereda** sus permisos: por eso cada archivo empieza con
`set local role postgres`. Sin esa línea, las aserciones fallan con
`function plan(integer) does not exist`.

## Migración 0048 (P21.6b): `v_shifts_board.requires_photos`

`v_shifts_board` suma `requires_photos boolean` al final (copia de `shifts.requires_photos`, módulo H, H-07), para que
el tablero y la planificación sepan si el turno exige fotos sin consultar `shifts`. Se recrea con la definición de 0040,
`security_invoker = true` y sin cambios de grants. pgTAP: `0048_p21_6b_board_requires_photos.test.sql`.

## Ausente con certificado, licencias que bloquean y fecha del turno (migración `0059`, P19.11a)

Decisiones de Mike de la reunión del 19 oct 2026.

- **Ausente con certificado.** `attendance_notices.has_certificate boolean` (null salvo ausencias cargadas por
  administración; check `kind = 'absence' or has_certificate is null`). `attendance_notices_reason_code_check` pasa a
  exigir `reason_code` en una ausencia solo si `source = 'employee_app'`; la regla de `reason_text` con `other` no cambia.
  `notify_absence(p_assignment_id, p_reason_code default null, p_reason_text default null, p_has_certificate default null)`
  (se reemplaza la firma de tres parámetros): el empleado sigue obligado a dar motivo (`REASON_REQUIRED`) y su
  `p_has_certificate` se ignora; administración (`manage_attendance`) puede omitir el motivo pero tiene que indicar el
  certificado (`CERTIFICATE_REQUIRED`). `v_assignments_board`, `v_my_day` y `v_my_history` suman al final
  `last_notice_has_certificate`.
- **Licencias bloquean.** `app.assign_employee_core` da siempre `ON_LEAVE` (error, mensaje «El empleado está de licencia
  ese día.») cuando hay una licencia vigente (`deleted_at is null`, `ends_on` nulo = abierta) que cubre la fecha del turno.
  Aplica a `assign_employee`, `create_shift` (el empleado queda en `rejected` con `code = 'ON_LEAVE'`),
  `create_shift_series` y `generate_shifts` (queda en `unassigned`). `OUTSIDE_AVAILABILITY` y `NOT_ENABLED_FOR_CLIENT`
  siguen siendo advertencias. `get_leave_conflicts(p_employee_id, p_starts_on, p_ends_on default null)` (O, A) devuelve los
  turnos ya asignados en el período, no cancelados ni finalizados, desde hoy; no desasigna nada. Las licencias se guardan
  con escritura directa a `employee_leaves`, por eso la pantalla llama a esta RPC después de guardar.
- **Fecha del turno.** `update_shift_time(p_shift_id, p_start, p_end, p_open_ended default false, p_date default null)`
  (se reemplaza la firma de cuatro parámetros; sigue devolviendo la fila de `shifts`). Con `p_date` distinta de la
  fecha actual: `SHIFT_STARTED` si el estado no es `scheduled`/`assigned` o algún fichaje cuelga de sus asignaciones;
  `ON_LEAVE` si un asignado vigente está de licencia en la fecha nueva; `ASSIGNMENT_OVERLAP`; `SHIFT_DATE_TAKEN` si el
  servicio ya tiene otro turno vigente ese día. La fecha de las asignaciones y sus ventanas las recalcula el trigger de
  `0007`; `starts_at`/`ends_at` son columnas generadas; supervisiones, tareas y evidencia cuelgan de `shift_id` y las vistas
  del día leen `shifts.shift_date`, así que no hace falta tocar nada más.
  `get_shift_date_warnings(p_shift_id, p_date, p_start?, p_end?)` (O, A, solo lectura) devuelve
  `{"warnings": ["HOLIDAY", "OUTSIDE_AVAILABILITY"], "outside_availability": [{employee_id, employee_name}]}`.

pgTAP: `0059_p19_11_ausente_licencias_fecha.test.sql` (más ajustes en `0023`, `0024`, `0027`, `0028`, `0037` y `0041`).

## Fecha sin pasado, avisos que se limpian, certificado posterior y «coordinador» (migración `0060`, P19.11c)

Decisiones de Mike del 20 oct 2026, sobre la `0059`.

- **No mover un turno al pasado.** `update_shift_time(..., p_date)` da `SHIFT_DATE_IN_PAST` («No se puede mover el turno
  a una fecha que ya pasó.») si la fecha nueva es anterior a `app.today()` (hoy en Argentina). Mover a hoy se permite y
  la hora no se valida: si ya pasó, las asignaciones quedan con la ventana vencida y el tablero las muestra como
  «Llegada tarde» o «Sin registro», igual que con un turno de hoy al que se le edita la hora. Un turno que ya pasó sigue
  admitiendo cambiar la hora con su misma fecha (no es mover la fecha).
- **Al mover de día se limpian los avisos.** Forma elegida: una anulación a nivel del aviso. `attendance_notices` suma
  `voided_at`, `voided_by` y `void_reason` (hoy solo `SHIFT_DATE_CHANGED`); los avisos no se borran, quedan como
  historial. `update_shift_time` anula todos los avisos de las asignaciones del turno cuando cambia la fecha y devuelve
  a `expected` las asignaciones vigentes en `delay_notified` o `absence_notified` (el «en camino» no es un estado: es un
  aviso, así que se limpia solo al anularlo). `v_assignments_board`, `v_my_day` y `v_my_history` toman como último aviso
  el último con `voided_at is null`: no cambian sus columnas. Un aviso nuevo, posterior al cambio, se muestra con
  normalidad. Se eligió esto frente a una marca en la asignación porque el filtro es explícito, no depende de
  comparar instantes y deja registrado quién y por qué.
- **Certificado después.** `set_absence_certificate(p_assignment_id, p_has_certificate) returns attendance_notices`
  (O, A + `manage_attendance`; `authenticated`, sin `anon`). Actualiza `has_certificate` del último aviso de ausencia
  vigente de la asignación (sea de la app del empleado o de administración), sin ventana horaria. Errores: `FORBIDDEN`,
  `ASSIGNMENT_NOT_FOUND` (no existe o está quitada), `CERTIFICATE_REQUIRED` (parámetro null) y `NO_ABSENCE` (sin ausencia
  avisada vigente, o la asignación ya no está en `absence_notified`). `attendance_notices` suma `updated_at` (trigger
  `app.set_updated_at`; null si nunca se modificó) y `updated_by`. El check `kind = 'absence' or has_certificate is null`
  sigue valiendo.
- **«Coordinador» en los mensajes.** Se redefinen con solo el texto cambiado `assign_supervision` («Ese coordinador no
  tiene el rol vigente…», «Ese coordinador ya tiene una supervisión…»), `admin_create_user_records` («…empleado o
  coordinador…») y `app.set_announcement_recipients` («…ni coordinadores.»). Los hints (`SUPERVISOR_ROLE_REQUIRED`, etc.)
  y el valor del rol `supervisor` no cambian. La Edge Function `admin-users` dice «coordinador» en
  `EMPLOYEE_DATA_REQUIRED`.

La migración tiene guardas (`if not exists`, `drop trigger if exists`) porque el primer intento de aplicarla en `App_dev`
falló a mitad de camino (las sentencias se aplican una por una) y quedó parte hecha.

pgTAP: `0060_p19_11c_fecha_avisos_certificado.test.sql` (más ajustes en `0009`, `0029`, `0035` y `0042`).

## Coordinador de licencia (migración `0061`, P19.11e)

Decisión de Mike del 20 oct 2026: un coordinador de licencia no puede recibir supervisiones.

- **`assign_supervision(p_shift_id, p_supervisor_id)`** da `ON_LEAVE` («El coordinador está de licencia ese día.») si
  el coordinador tiene una licencia (`employee_leaves`, sin baja lógica) que cubre la fecha del turno; `ends_on` nulo es
  una licencia abierta. Se evalúa después del control de rol y de la ficha de `employees` (que ya era obligatoria: sin
  ficha da `SUPERVISOR_ROLE_REQUIRED`, así que no hay licencia que mirar). Es el único camino que crea o cambia el
  coordinador de una supervisión: no hay reasignar y `generate_shifts` no genera supervisiones.
- **`update_shift_time(..., p_date)`**: al mover la fecha, si el coordinador de la supervisión vigente (`assigned` o
  `in_progress`) está de licencia en la nueva fecha, da `ON_LEAVE` nombrándolo («El coordinador está de licencia en la
  nueva fecha: Nombre Apellido.»). Una supervisión cancelada no cuenta. El resto de la función no cambia.
- Sin cambios de firmas, grants ni columnas. No existe una RPC ni una vista de candidatos a coordinador: el selector
  lee `v_employees` (`roles` con `supervisor`), cuyo `effective_status` solo refleja la licencia de hoy.

pgTAP: `0061_p19_11e_coordinador_licencia.test.sql`.

## Coordinación libre y jornada del coordinador (migraciones `0062` y `0063`, P24.1)

Especificación: `Docs/Plan_Maestro/modulos/P24_coordinacion_libre_y_jornada.md` (decisiones `CJ-01` a `CJ-34`).
Desaparece la asignación manual de coordinadores: el coordinador ve todos los turnos de hoy, elige cuál supervisar y
«Supervisar» registra el inicio. Sus horas pasan a ser las de su **jornada** (inicio a fin menos pausas), no la suma de
sus supervisiones. `0062` solo agrega dos valores a `security_event_type` (`workday_corrected`, `workday_auto_closed`):
Postgres no deja usarlos en la transacción que los crea. El resto está en `0063`. Versión prevista: `0.23.0`.

### Tablas

- **`supervisor_priorities`** (CJ-03, CJ-24): clientes o sedes preferenciales de un coordinador. `client_id` o `site_id`
  (exactamente uno). La prioridad de un cliente cubre todas sus sedes, también las futuras. Baja lógica con
  `removed_at` / `removed_by`; unicidad parcial entre las vigentes (`supervisor_id + client_id` y `supervisor_id + site_id`).
  Solo la escriben `set_supervisor_priority` y `remove_supervisor_priority`.
- **`supervisor_workdays`**: una jornada por coordinador y por día (`unique (supervisor_id, work_date)`, CJ-30), con
  `started_at`, `ended_at`, `auto_closed` (cerrada sola, CJ-31) y `corrected` (corregida por la administración, CJ-32).
  Un `check` impide que cruce la medianoche de Argentina (CJ-15, ADR-019; compara con `app.local_ts`).
- **`supervisor_workday_events`**: `kind` (`start`, `pause`, `resume`, `end`, `reopen`, `supervision_start`,
  `supervision_end`), `recorded_at` (hora del servidor), posición opcional (`latitude`, `longitude`, `accuracy_m`),
  `reason`, `supervision_id`, traza de corrección (`corrected_from`, `corrected_at`, `corrected_by`,
  `correction_reason`) y baja lógica (`removed_at`, `removed_by`). `seq` desempata eventos con el mismo instante y
  `has_position` (columna generada) permite saber «Sin ubicación» sin leer las coordenadas.
- **`supervisions.workday_id`**: la jornada a la que pertenece. Nulo en las anteriores. `assigned_by` y `assigned_at`
  quedan como historial.
- **Privacidad de coordenadas** (criterio de `0054`): `authenticated` no tiene `select` sobre `latitude`, `longitude` ni
  `accuracy_m` de los eventos (ni el administrador). Se leen por `app.workday_event_position(event_id)` (definidor, solo
  dueño y administradores), que usan las vistas de administración.
- **RLS**: administración (dueño y administradores) lee todo; el coordinador lee solo lo propio; el empleado nada. Ninguna
  tabla tiene políticas de escritura: solo escriben las RPC.

### Modelo de la jornada

Estado = último evento de jornada vigente: `start`/`resume`/`reopen` → `running`; `pause` → `paused`; `end` → `ended`.
Minutos netos (`app.workday_minutes`) = suma de los tramos en marcha (desde inicio, reanudación o reapertura hasta la
pausa o el fin siguiente; si sigue en marcha, hasta ahora), redondeado al minuto. Los viajes entre sedes cuentan. El tiempo
de cada supervisión es informativo y no suma (CJ-14). El hueco entre `end` y `reopen` cuenta como pausa con el motivo
«Jornada reabierta» (CJ-30). Una pausa que sigue abierta cuando se finaliza termina en el propio `end`.
Auxiliares en `app` (invocador, con `execute` para `authenticated` y `service_role`): `workday_state`, `workday_minutes`,
`workday_pauses`, `workday_supervisions`, `workday_events_json`, `open_supervision_id`. Internos (sin `execute`):
`validate_position`, `add_workday_event`, `assert_workday_consistent` (secuencia válida, `INVALID_EVENT_ORDER`),
`sync_workday`, `workday_snapshot`.

### RPC

Todas `security definer`, con `app.require_role` / `app.require_capability` como primera línea. Errores:
`errcode P0001`, mensaje en voseo y `hint` estable.

| RPC                                                                                                   | Quién                        | Qué hace                                                                                                                                                                                        | Errores (`hint`)                                                                                                                                                                                           |
| ----------------------------------------------------------------------------------------------------- | ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start_workday(p_lat, p_lng, p_accuracy)`                                                             | coordinador                  | Inicia la jornada de hoy. Devuelve el estado `{workday_id, state, started_at, ended_at, minutes, paused_since, pause_reason, auto_closed, corrected}`                                           | `FORBIDDEN`, `SUPERVISOR_ROLE_REQUIRED`, `ON_LEAVE` (licencia hoy), `WORKDAY_ALREADY_STARTED`, `COORDINATES_INCOMPLETE`, `COORDINATES_OUT_OF_RANGE`                                                        |
| `pause_workday(p_reason, p_lat, p_lng, p_accuracy)`                                                   | coordinador                  | Pausa; el motivo es opcional                                                                                                                                                                    | `WORKDAY_NOT_STARTED`, `WORKDAY_ENDED`, `WORKDAY_PAUSED`, `REASON_TOO_LONG`, `SUPERVISION_OPEN` (CJ-29)                                                                                                    |
| `resume_workday(...)`                                                                                 | coordinador                  | Reanuda                                                                                                                                                                                         | `WORKDAY_NOT_STARTED`, `WORKDAY_ENDED`, `WORKDAY_NOT_PAUSED`                                                                                                                                               |
| `end_workday(...)`                                                                                    | coordinador                  | Finaliza (también estando en pausa)                                                                                                                                                             | `WORKDAY_NOT_STARTED`, `WORKDAY_ENDED`, `SUPERVISION_OPEN`                                                                                                                                                 |
| `reopen_workday(...)`                                                                                 | coordinador                  | Reabre la jornada finalizada de hoy                                                                                                                                                             | `WORKDAY_NOT_STARTED`, `WORKDAY_NOT_ENDED`                                                                                                                                                                 |
| `take_supervision(p_shift_id, p_lat, p_lng, p_accuracy, p_outside_reason)`                            | coordinador                  | Crea la supervisión en `in_progress`, registra el inicio con la validación de sede de B1 y el evento `supervision_start`. Devuelve `{supervision, check_in, warnings}` (`SUPERVISES_OWN_SHIFT`) | `SHIFT_NOT_FOUND`, `SHIFT_NOT_SUPERVISABLE` (cancelado), `NOT_TODAY`, `WORKDAY_NOT_STARTED`, `WORKDAY_ENDED`, `WORKDAY_PAUSED`, `SUPERVISION_ALREADY_OPEN` (CJ-08), `ALREADY_SUPERVISED` (CJ-27), posición |
| `discard_supervision(p_supervision_id)`                                                               | coordinador (propia)         | Cancela con el motivo «Descartada por el coordinador» si no calificó a nadie y da de baja su evento de inicio                                                                                   | `SUPERVISION_NOT_FOUND`, `NOT_YOUR_SUPERVISION`, `SUPERVISION_NOT_EDITABLE`, `SUPERVISION_HAS_RATINGS`                                                                                                     |
| `complete_supervision(p_supervision_id, p_general_notes, p_lat, p_lng, p_accuracy, p_outside_reason)` | coordinador (propia)         | Exige calificar a los empleados asignados vigentes con inicio registrado (menos el propio coordinador) y registra el fin (validación de sede y evento `supervision_end`)                        | `SUPERVISION_NOT_FOUND`, `NOT_YOUR_SUPERVISION`, `NOT_STARTED`, `SUPERVISION_NOT_EDITABLE`, `RATINGS_PENDING` («Falta calificar a: Nombre Apellido, ...»), posición                                        |
| `admin_correct_workday_event(p_event_id, p_reason, p_new_time, p_remove)`                             | O, A + `manage_attendance`   | Corrige la hora de un evento de jornada o da de baja una pausa con su reanudación (`p_remove`)                                                                                                  | `EVENT_NOT_FOUND`, `REASON_REQUIRED`, `EVENT_NOT_CORRECTABLE` (eventos de supervisión), `EVENT_NOT_REMOVABLE`, `TIME_REQUIRED`, `AT_OUT_OF_RANGE`, `SAME_TIME`, `INVALID_EVENT_ORDER`                      |
| `admin_add_workday_pause(p_workday_id, p_starts_at, p_ends_at, p_reason, p_pause_reason)`             | O, A + `manage_attendance`   | Agrega una pausa                                                                                                                                                                                | `WORKDAY_NOT_FOUND`, `REASON_REQUIRED`, `TIME_REQUIRED`, `INVALID_TIME_RANGE`, `AT_OUT_OF_RANGE`, `REASON_TOO_LONG`, `INVALID_EVENT_ORDER`                                                                 |
| `admin_record_workday(p_supervisor_id, p_work_date, p_started_at, p_reason, p_ended_at)`              | O, A + `manage_attendance`   | Registra una jornada en nombre del coordinador                                                                                                                                                  | `REASON_REQUIRED`, `TIME_REQUIRED`, `SUPERVISOR_ROLE_REQUIRED`, `DATE_IN_FUTURE`, `AT_OUT_OF_RANGE`, `INVALID_TIME_RANGE`, `ENDED_AT_REQUIRED`, `WORKDAY_ALREADY_EXISTS`                                   |
| `set_supervisor_priority(p_supervisor_id, p_client_id, p_site_id)`                                    | O, A + `manage_supervisions` | Agrega una prioridad (cliente o sede)                                                                                                                                                           | `INVALID_PRIORITY_TARGET`, `SUPERVISOR_ROLE_REQUIRED`, `CLIENT_NOT_FOUND`, `SITE_NOT_FOUND`, `PRIORITY_ALREADY_EXISTS`                                                                                     |
| `remove_supervisor_priority(p_priority_id)`                                                           | O, A + `manage_supervisions` | Da de baja una prioridad                                                                                                                                                                        | `PRIORITY_NOT_FOUND`, `PRIORITY_ALREADY_REMOVED`                                                                                                                                                           |

Las RPC de jornada devuelven siempre el estado nuevo de la jornada. Una corrección o un registro administrativo marcan la
jornada `corrected = true`, dejan la traza en el evento y registran `workday_corrected` en `security_events`.
`rate_employee` queda igual salvo la ventana de P-083: mientras la supervisión sigue abierta (sin fin registrado) no
corre, porque con un turno ya terminado (CJ-06) el coordinador no podría calificar; desde que se registra el fin rige como
antes. Cada coordinador califica con su criterio: un empleado puede tener varias calificaciones en el mismo turno (una
por supervisión, CJ-09, CJ-11).

**Revocadas** (`execute` fuera para `public`, `anon` y `authenticated`): `assign_supervision` (CJ-01),
`mark_supervision_not_done` (CJ-26), `supervision_check_in` y `supervision_check_out` (reemplazadas por
`take_supervision` y `complete_supervision`). Las funciones quedan, el historial y los valores de la enumeración
(`assigned`, `not_done`) no se tocan.

### Vistas (todas `security_invoker`)

- **`v_supervisor_today`** (SUP-02, SUP-03; CJ-02, CJ-04, CJ-25): los turnos de hoy no cancelados de todos los clientes.
  Respaldada por `app.supervisor_today()` (definidor, devuelve filas solo con el rol `supervisor`; el coordinador no ve
  esos turnos por RLS). Columnas: datos del turno y de la sede, `display_state` (`in_progress`, `pending`, `finished`),
  `priority_kind` (`site`, `client`, nulo) / `is_priority`, `assigned_employees` (con `assignment_id`),
  `supervisors` (quién supervisa o ya supervisó, con `is_me`), `my_supervision_id`, `my_supervision_status`.
- **`v_supervisor_status`** (mapa del Resumen, Asistencia de hoy; CJ-22, CJ-33): una fila por coordinador activo.
  `status`: `in_activity`, `supervising` (con `supervision_id`, cliente y sede), `paused` (con `pause_reason`),
  `finished`, `not_started`. Posición del último evento (`latitude`, `longitude`, `accuracy_m`; nula = «Sin ubicación»),
  `worked_minutes`, `auto_closed`, `corrected`, `on_leave`. Solo la leen dueño y administradores.
- **`v_supervisor_workdays_admin`** (ficha, correcciones, informes; CJ-13, CJ-19, CJ-32): jornadas con `state`,
  `worked_minutes`, `pause_minutes`, `auto_closed`, `auto_close_warning` (`auto_closed` y sin corregir), `corrected`,
  `pauses`, `supervisions`, `supervisions_count` y `events` (sin coordenadas; las bajas con `removed`).
- **`v_my_workdays`**: las mismas columnas pero solo las del coordinador que consulta (barra de jornada de SUP-02 e
  historial de SUP-08). No figuraba en la especificación: el esquema `app` no se expone y la pantalla necesita su propio estado.
- **`v_supervisions_admin`**: mismas columnas y orden, más `workday_id`, `duration_minutes` (informativa, cuenta hasta
  ahora si está abierta), `unclosed` («Sin cerrar») y `workday_auto_closed`. Pasa a tener varias filas por turno.

### Cierre automático (CJ-31)

`app.auto_close_workdays(p_now default now())` cierra las jornadas abiertas a las 23:55 de Argentina (o al último evento si
fue posterior; nunca pasa la medianoche) y las marca `auto_closed`. La pausa abierta termina en el evento `end` («Cierre
automático»). Si había una supervisión abierta registra su fin y la deja `in_progress` con fin registrado («Sin cerrar»,
`unclosed` en las vistas); la administración puede cancelarla con `cancel_supervision`. Cada cierre deja un
`workday_auto_closed` en `security_events` (el aviso a la administración). También cierra las jornadas de días anteriores que
hubieran quedado abiertas. `p_now` existe para las pruebas.

La programa **`pg_cron`**: tarea `auto-close-workdays`, `55 2 * * *` (UTC; Argentina es UTC-3 todo el año, ADR-019).
La migración hace `create extension if not exists pg_cron` y programa la tarea; si la extensión no se puede habilitar con
ese rol, avisa con un `WARNING` sin fallar. **En `App` (producción) hay que verificar, al aplicar `0063`, que
`select * from cron.job where jobname = 'auto-close-workdays'` devuelva la tarea; si no, habilitar `pg_cron` desde el
panel (Database → Extensions) y correr
`select cron.schedule('auto-close-workdays', '55 2 * * *', 'select app.auto_close_workdays()');`.**

### Datos (CJ-23)

La migración pasa las supervisiones `assigned` a `cancelled` con el motivo «Cambio de lógica de coordinación (23 oct
2026)». Las completadas y las `in_progress` quedan como historial. Nada se borra (P-014). Una supervisión `in_progress`
anterior a la migración no tiene `workday_id` y no cuenta como «abierta» (CJ-08, CJ-29).

pgTAP: `0063_p24_1_jornada_coordinador.test.sql` (estructura, privilegios, jornada, minutos, cierre automático,
administración, prioridades, RLS) y `0063_p24_1_supervision_libre.test.sql` (tomar, descartar, cerrar, calificar,
permisos, vistas), más ajustes en los tests de migraciones anteriores que usaban la asignación manual.

### Correcciones de P24 (migración `0064`, DEF-P24-01 y DEF-P24-02)

**DEF-P24-01: corregir el fin de una jornada cerrada sola con una supervisión «Sin cerrar» (CJ-17, CJ-32).** El cierre
automático deja un `supervision_end` (motivo «Cierre automático») a las 23:55 y, al llevar el `end` a otra hora, ese
evento quedaba posterior al fin (`INVALID_EVENT_ORDER`), sin forma de corregirlo (`EVENT_NOT_CORRECTABLE`). Ahora:

- `admin_correct_workday_event`: al corregir el `end` de un cierre automático (motivo «Cierre automático»), los
  `supervision_end` que generó ese mismo cierre (motivo «Cierre automático», misma hora que el fin, supervisión no
  cancelada) y el `check_out` sin posición de su supervisión se mueven a la hora nueva, en la misma transacción y con la
  misma traza (`corrected_from`, `corrected_at`, `corrected_by`, `correction_reason`). `security_events`
  (`workday_corrected`) suma `adjusted_supervision_event_ids`. El fin se puede llevar a cualquier hora válida del día
  (también después de las 23:55). El `supervision_end` que registró el coordinador (sin motivo) no se corrige ni se
  mueve: el fin de la jornada no puede quedar antes de él (`INVALID_EVENT_ORDER`). Corregir directamente el fin
  automático sigue dando `EVENT_NOT_CORRECTABLE` (con un mensaje que explica que se ajusta solo).
- **Caso borde**: si la hora nueva queda antes del inicio (`check_in`) de una de esas supervisiones se rechaza con el
  código nuevo `END_BEFORE_SUPERVISION_START` y no cambia nada. Con la hora igual al inicio se acepta (dura 0 minutos).
  Para llevar el fin antes hay que cancelar la supervisión primero.
- `cancel_supervision` y `discard_supervision` dan de baja lógica (`removed_at` / `removed_by`, P-014) los eventos
  `supervision_start` y `supervision_end` de la supervisión, con `app.remove_supervision_workday_events(uuid)` (interna,
  sin `execute` para los roles de la API), para que una supervisión cancelada no imponga orden a la jornada. La migración
  regulariza las ya canceladas.
- Las horas netas (`worked_minutes`) salen de los eventos de jornada (`start`, `pause`, `resume`, `end`, `reopen`) y la
  duración de la supervisión de su `check_in` / `check_out`: ambas se recalculan solas en `v_supervisor_workdays_admin`,
  `v_my_workdays` y `v_supervisions_admin`. Los grants de las RPC no cambian.

**DEF-P24-02: `v_supervisor_today` (y `app.supervisor_today()`) suman al final dos columnas**: `site_radius_m smallint`
(radio vigente de la sede: el propio `sites.geofence_radius_m` o el general de `company_settings`) y `max_accuracy_m
smallint` (`company_settings.geofence_max_accuracy_m`), los mismos valores que usa `app.geo_for_site` al tomar la
supervisión. Se recreó la función y la vista (cambia el tipo de retorno); grants iguales.

pgTAP: `0064_p24_correcciones.test.sql`.

## Insumos y control de stock (migraciones `0069` a `0071`, P25.1, módulo E)

Especificación: `Docs/Plan_Maestro/modulos/E_insumos_y_stock.md` (decisiones `IS-01` a `IS-34`, todas confirmadas).
Un catálogo de artículos de limpieza (cada presentación es un artículo, con su código y su stock en unidades enteras),
ingresos, retiros, ajustes, anulaciones y controles de stock, y avisos de faltante. `0069` solo agrega valores y tipos de
enumeración (Postgres no deja usar un valor nuevo en la transacción que lo crea); `0070` tiene tablas, RPC, vistas y
RLS; `0071` el bucket de imágenes. Versión prevista: `0.25.0`.

### Reglas que atraviesan el módulo

- **El stock nunca queda negativo.** `supplies.stock_qty` tiene `check (>= 0)` y todas las RPC mueven el stock por el
  núcleo `app.stock_post_movement`, que bloquea las filas de `supplies` involucradas en orden de `id`
  (`select ... order by id for update`) antes de calcular. Dos retiros simultáneos se serializan (el segundo calcula sobre
  el stock que dejó el primero) y no hay deadlock aunque pidan los artículos en distinto orden. Verificado con dos
  sesiones reales contra `App_dev`.
- **Inmutabilidad (IS-27).** Los movimientos, sus líneas, los controles, sus líneas y el historial de precios no se
  editan ni se borran (trigger `trg_stock_immutable`, `MOVEMENT_IMMUTABLE`, también para `postgres`; solo `truncate`, que
  usa el seed, lo esquiva). Lo único que se escribe sobre un movimiento es la marca de anulación, una vez. Un error se
  corrige con un ajuste o, en un ingreso, devolución o retiro, con la **anulación**: un movimiento `reversal` enlazado
  (`reverses_id`, único) con las cantidades opuestas y el costo y la venta del original; el original queda con
  `voided_at` / `voided_by` / `void_reason`.
- **Precios del momento (IS-22).** Cada línea guarda `unit_cost` y `unit_sale` vigentes cuando se movió. Cambiar el precio
  después no recalcula lo histórico. Cada cambio queda en `supply_price_changes` (quién, cuándo, anterior y nuevo; `source`
  `create`, `manual` o `entry`) y en `security_events` (`supply_price_changed`).
- **Hora y fechas.** `recorded_at` lo pone `now()` dentro de la RPC (ADR-009). «Hoy» y «los próximos 7 días» se calculan
  con `app.today()` (hora de Argentina, ADR-019).
- **Quién puede qué (IS-21).** `manage_stock` («Gestionar stock», el dueño la tiene implícita) exige: catálogo, categorías,
  precios, ingresos, ajustes, retiros en nombre de otro, anulaciones y «Cargar control». Sin la capacidad, un
  administrador **lee** toda la sección y puede **resolver avisos de faltante**, pero no mueve stock. Empleados y
  coordinadores no leen ninguna tabla del módulo ni ninguna vista de administración (IS-20): ven el catálogo sin precios
  ni cantidades y lo suyo (retiros y avisos) por vistas de definidor.
- **Mensaje por stock insuficiente.** Para empleados y coordinadores: «No alcanza el stock de X. Consultá en la oficina.»
  (sin la cantidad, IS-20); para la administración incluye cuánto hay. En ambos casos el código es `INSUFFICIENT_STOCK`.
- **Un artículo desactivado** no recibe ingresos, ajustes ni retiros (`SUPPLY_INACTIVE`), y solo se desactiva con stock en
  cero (`STOCK_NOT_ZERO`, IS-26).

### Tablas (RLS: solo `select` para dueño y administradores; nada se escribe directo)

- **`supply_categories`**: `name` (único sin distinguir mayúsculas), `sort_order`, `active`, auditoría.
- **`supplies`**: `code` (único sin distinguir mayúsculas ni espacios de los extremos), `name`, `presentation`,
  `category_id`, `image_path` (`{supply_id}/{uuid}.webp` en `supply-images`), `min_qty` (nulo = sin aviso), `cost_price` y
  `sale_price` (`numeric(12,2)`, `>= 0`), `stock_qty`, `active`, `notes`, auditoría.
- **`supply_price_changes`**: historial de precios.
- **`stock_movements`**: `kind` (`entry`, `return`, `withdrawal`, `adjustment`, `count`, `reversal`), `recorded_at`,
  `recorded_by`, `person_id` (quien retira), `shift_id`, `site_id` (un retiro siempre tiene sede; con turno es la del
  turno), `supplier`, `document_number`, `reason` (ajuste), `note`, `count_id`, `reverses_id`, `voided_at`, `voided_by`,
  `void_reason`.
- **`stock_movement_lines`**: `movement_id`, `supply_id` (una vez por movimiento), `qty_delta` (con signo), `unit_cost`,
  `unit_sale`, `stock_after`.
- **`stock_counts`** y **`stock_count_lines`**: el control (`counted_at`, revisor como `reviewer_id` **o** `reviewer_name`,
  `notes`, quién lo cargó) y, por artículo, `system_qty` (stock del sistema a esa hora), `counted_qty` y `difference`.
- **`supply_shortage_reports`**: `reported_by`, `supply_id` **o** `description`, `shift_id`, `site_id`, `comment`,
  `status` (`open`, `resolved`), `resolved_by`, `resolved_at`, `resolution_note`.

### RPC (todas `security definer`, `search_path = public, app, pg_temp`; errores `P0001` con `hint` = código)

Los códigos que se repiten: `FORBIDDEN` (sin permiso), `INVALID_LINES` (líneas vacías o mal formadas), `INVALID_QTY`
(no es un entero distinto de cero, o el signo no corresponde al tipo), `INVALID_PRICE` (negativo o con más de dos
decimales), `DUPLICATE_SUPPLY`, `SUPPLY_NOT_FOUND`, `SUPPLY_INACTIVE`, `INSUFFICIENT_STOCK`.

| RPC                                                                                                                                | Quién                                                    | Qué hace y devuelve                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Errores propios                                                                                                                                                                                                          |
| ---------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `upsert_supply(p_code, p_name, p_category_id, p_presentation, p_min_qty, p_cost_price, p_sale_price, p_notes, p_image_path, p_id)` | O; A + `manage_stock`                                    | Alta (sin `p_id`, o con un id nuevo que genera el cliente para subir la imagen antes) o edición (reemplaza **todos** los campos que llegan; `null` vacía los opcionales). Los precios solo cuentan en el alta (por defecto 0); después, `set_supply_prices`. No toca stock ni `active`. `p_image_path` empieza con `{id}/`. Devuelve la fila de `supplies`.                                                                                                                                                                                                                                                                                                                                                | `CODE_REQUIRED`, `NAME_REQUIRED`, `INVALID_MIN_QTY`, `INVALID_IMAGE_PATH`, `CATEGORY_NOT_FOUND`, `CATEGORY_INACTIVE`, `CODE_ALREADY_EXISTS`                                                                              |
| `set_supply_active(p_supply_id, p_active)`                                                                                         | O; A + `manage_stock`                                    | Desactiva (solo con stock cero) o reactiva. Devuelve la fila.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `INVALID_ACTIVE`, `SUPPLY_NOT_FOUND`, `STOCK_NOT_ZERO`, `CATEGORY_INACTIVE`                                                                                                                                              |
| `set_supply_prices(p_supply_id, p_cost_price, p_sale_price)`                                                                       | O; A + `manage_stock`                                    | Cambia costo y venta (si no cambian, no escribe). Historial y evento. Devuelve la fila.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | `INVALID_PRICE`, `SUPPLY_NOT_FOUND`                                                                                                                                                                                      |
| `upsert_supply_category(p_name, p_sort_order, p_active, p_id)`                                                                     | O; A + `manage_stock`                                    | Alta (sin `p_id`) o edición. Desactivar pide que no queden artículos activos. Devuelve la fila.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | `NAME_REQUIRED`, `INVALID_CATEGORY`, `CATEGORY_NOT_FOUND`, `CATEGORY_IN_USE`, `CATEGORY_NAME_EXISTS`                                                                                                                     |
| `register_stock_entry(p_lines, p_supplier, p_document_number, p_note, p_kind)`                                                     | O; A + `manage_stock`                                    | Ingreso (`p_kind = 'entry'`, por defecto) o devolución (`'return'`, IS-08). `p_lines`: `[{supply_id, qty (entero > 0), unit_cost? (opcional), update_cost? (true: además actualiza el costo vigente si es distinto, IS-23)}]`. Proveedor, comprobante y nota opcionales. Devuelve `{"movement": <cabecera>, "lines": [{supply_id, code, name, presentation, qty_delta, unit_cost, unit_sale, stock_after}]}`.                                                                                                                                                                                                                                                                                              | `INVALID_KIND`                                                                                                                                                                                                           |
| `adjust_stock(p_supply_id, p_delta, p_reason, p_note)`                                                                             | O; A + `manage_stock`                                    | Ajuste `+` o `-` con motivo obligatorio (`count`, `breakage`, `expired`, `data_error`, `other`); con `other` la nota es obligatoria. Mismo retorno que el ingreso.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | `REASON_REQUIRED`, `NOTE_REQUIRED`                                                                                                                                                                                       |
| `register_withdrawal(p_lines, p_shift_id, p_site_id, p_note, p_person_id)`                                                         | E, C (propio); O; A + `manage_stock` (en nombre de otro) | Retiro que **descuenta el stock en el momento**. `p_lines`: `[{supply_id, qty (entero > 0)}]`. Sin `p_person_id` (o el propio) retira la sesión (empleado o coordinador); con el de otra persona carga la administración (`manage_stock`; la persona es empleado o coordinador activo). Hace falta turno **o** sede; sin turno, `p_note` es obligatoria. Empleado: solo sus turnos de hoy a +7 días y las sedes de sus asignaciones; coordinador: todos los turnos de hoy a +7 y todas las sedes; administración en nombre de otro: cualquier turno vigente o sede activa. Devuelve `{"movement": <cabecera>, "lines": [{supply_id, code, name, presentation, qty, qty_delta}]}` **sin precios ni stock**. | `PERSON_REQUIRED`, `PERSON_NOT_FOUND`, `SHIFT_OR_SITE_REQUIRED`, `SHIFT_NOT_FOUND`, `SHIFT_NOT_AVAILABLE` (cancelado), `SHIFT_NOT_ALLOWED`, `SITE_SHIFT_MISMATCH`, `SITE_NOT_FOUND`, `SITE_NOT_ALLOWED`, `NOTE_REQUIRED` |
| `void_stock_movement(p_movement_id, p_reason)`                                                                                     | O; A + `manage_stock`                                    | Anula un ingreso, devolución o retiro (motivo obligatorio): contramovimiento enlazado y original marcado. Evento `stock_movement_voided`. Devuelve `{"movement": <original anulado>, "reversal": {"movement", "lines"}}`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | `REASON_REQUIRED`, `MOVEMENT_NOT_FOUND`, `MOVEMENT_NOT_VOIDABLE` (ajustes, controles y anulaciones), `MOVEMENT_ALREADY_VOIDED`, `VOID_INSUFFICIENT_STOCK` (el stock del ingreso ya se usó)                               |
| `register_stock_count(p_counted_at, p_lines, p_reviewer_id, p_reviewer_name, p_notes)`                                             | O; A + `manage_stock`                                    | Carga un control (IS-31). `p_counted_at`: fecha y hora del conteo (no futura). Revisor: `p_reviewer_id` **o** `p_reviewer_name`. `p_lines`: `[{supply_id, counted_qty (entero >= 0)}]`, solo las filas contadas (las en blanco no se mandan y no se tocan). Diferencia = contado − stock del sistema **a `p_counted_at`** (el actual menos los movimientos posteriores). Un solo movimiento `count` con las diferencias distintas de cero. Devuelve `{"count": <fila>, "movement": <cabecera o null>, "lines": [{supply_id, code, name, presentation, system_qty, counted_qty, difference}]}`.                                                                                                             | `COUNT_DATE_REQUIRED`, `COUNT_IN_FUTURE`, `REVIEWER_REQUIRED`, `REVIEWER_NOT_FOUND`, `COUNT_INCONSISTENT` (los movimientos posteriores dejarían el stock negativo)                                                       |
| `report_supply_shortage(p_supply_id, p_description, p_shift_id, p_site_id, p_comment)`                                             | E, C                                                     | Aviso de faltante: un artículo activo **o** un texto libre. Turno o sede y comentario opcionales (mismas opciones que el retiro). Devuelve la fila (`open`).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               | `SHORTAGE_TARGET_REQUIRED`, `SUPPLY_NOT_FOUND`, `SHIFT_NOT_FOUND`, `SHIFT_NOT_AVAILABLE`, `SHIFT_NOT_ALLOWED`, `SITE_SHIFT_MISMATCH`, `SITE_NOT_FOUND`, `SITE_NOT_ALLOWED`                                               |
| `resolve_supply_shortage(p_report_id, p_note)`                                                                                     | O, A (no exige `manage_stock`)                           | Resuelve un aviso con una nota obligatoria. Devuelve la fila.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | `NOTE_REQUIRED`, `SHORTAGE_NOT_FOUND`, `SHORTAGE_ALREADY_RESOLVED`                                                                                                                                                       |
| `get_stock_summary()`                                                                                                              | O, A (no exige `manage_stock`)                           | Contadores para el Resumen y la barra lateral: `{"open_reports", "open_shortages", "out_of_stock", "below_min"}`. `open_shortages` cuenta por artículo (varios avisos del mismo artículo cuentan uno; los de texto libre, por texto). `out_of_stock`: activos con stock 0. `below_min`: activos con mínimo y stock entre 1 y el mínimo.                                                                                                                                                                                                                                                                                                                                                                    | —                                                                                                                                                                                                                        |

E = empleado, C = coordinador (rol `supervisor`), A = administrador, O = dueño.

### Vistas (todas `security_invoker`)

- **`v_supply_catalog`** (cualquiera con rol activo): artículos activos, **sin precios, stock ni mínimos**. Columnas:
  `id`, `code`, `name`, `presentation`, `category_id`, `category_name`, `category_sort_order`, `image_path`,
  `out_of_stock`. Pasa por la función de definidor `app.supply_catalog()`.
- **`v_stock_admin`** (O, A): una fila por artículo (incluye inactivos) con `min_qty`, `cost_price`, `sale_price`,
  `stock_qty`, `stock_value` (`stock_qty × cost_price`) y `status`: `empty` (stock cero, rojo, haya o no mínimo), `low`
  (hay mínimo y el stock es igual o menor, amarillo) u `ok` (IS-05, IS-25).
- **`v_stock_movements_admin`** (O, A): una fila por **línea**: `movement_id`, `line_id`, `kind`, `recorded_at`,
  `recorded_by(_name)`, `person_id`/`person_name`, `shift_id`, `shift_date`, `start_time`, `end_time`, `client_id`,
  `client_name`, `site_id`, `site_name`, `supplier`, `document_number`, `reason`, `note`, `count_id`,
  `count_counted_at`, `count_reviewer_name`, `reverses_id`, `voided_at`, `voided_by(_name)`, `void_reason`, `supply_id`,
  `supply_code`, `supply_name`, `supply_presentation`, `category_id`, `qty_delta`, `unit_cost`, `unit_sale`, `line_cost`,
  `line_sale`, `stock_after`. Alimenta Movimientos, las fichas y Excel; los filtros los pone el cliente.
- **`v_stock_counts_admin`** (O, A): `count_id`, `counted_at`, `reviewer_id`, `reviewer_name`, `notes`, `created_at`,
  `created_by(_name)`, `movement_id` (nulo si no hubo diferencias), `lines_count`, `differences_count` y `lines`
  (jsonb `[{supply_id, code, name, presentation, system_qty, counted_qty, difference}]`).
- **`v_supply_consumption_by_client`** (O, A): retiros **no anulados** por `day` (fecha de Argentina), cliente, sede y
  artículo: `qty`, `cost_total`, `sale_total` con los precios guardados en cada línea. El período, el cliente y la sede
  los filtra el cliente.
- **`v_my_withdrawals`** (quien retira): sus retiros, también los que cargó la administración a su nombre (`on_behalf`,
  `registered_by_name`), con turno, cliente, sede, observación, anulación (`voided_at`, `void_reason`), `total_qty` y
  `lines` (jsonb `[{supply_id, code, name, presentation, qty}]`) **sin precios**. Más recientes primero.
- **`v_my_shortage_reports`**: mis avisos, abiertos primero: artículo (`supply_name` con presentación) o `description`,
  turno o sede, `comment`, `status`, y si se resolvió, `resolved_at`, `resolved_by_name` y `resolution_note`.
- **`v_withdrawal_shift_options`**: los turnos que puedo elegir (IS-28): empleado, los suyos de hoy a +7 días; coordinador,
  todos de hoy a +7 con `is_priority` («Mis sedes», `priority_kind` `site` o `client`) primero; administración sin rol de
  empleado ni coordinador (retiro en nombre de otro), todos de -30 a +7 días. Sin turnos cancelados. Columnas:
  `shift_id`, `shift_date`, `start_time`, `end_time`, `starts_at`, `open_ended`, `shift_status`, `client_id`,
  `client_name`, `site_id`, `site_name`, `is_assigned`, `priority_kind`, `is_priority`.
- **`v_withdrawal_site_options`**: las sedes para un retiro sin turno puntual: empleado, las de sus asignaciones;
  coordinador y administración, todas las activas, con `is_priority` primero. Columnas: `site_id`, `site_name`,
  `client_id`, `client_name`, `priority_kind`, `is_priority`.

### Retiro en nombre de otra persona (migración `0072`, IS-35)

Hay dueños y administradores que también trabajan turnos como empleados o coordinadores. Para ellos
`v_withdrawal_shift_options` y `v_withdrawal_site_options` devuelven las opciones de su rol operativo, así que la carga
**en nombre de otra persona** usa vistas propias de administración. El contrato del celular no cambia.

- **`v_withdrawal_shift_options_admin`**: todos los turnos de -30 a +7 días (sin cancelados ni dados de baja), sin
  importar los roles operativos de quien consulta. Solo con `manage_stock` (el dueño siempre); sin la capacidad devuelve
  cero filas. Columnas: `shift_id`, `shift_date`, `start_time`, `end_time`, `starts_at`, `open_ended`, `shift_status`,
  `client_id`, `client_name`, `site_id`, `site_name`, `assigned_employee_ids uuid[]`, `supervisor_ids uuid[]` (para
  resaltar los turnos de la persona elegida). Orden: fecha, hora, cliente, sede.
- **`v_withdrawal_site_options_admin`**: todas las sedes activas de clientes activos. Mismo requisito. Columnas:
  `site_id`, `site_name`, `client_id`, `client_name`.
- **`register_withdrawal`** (misma firma): con `p_person_id` de otra persona exige `manage_stock` y valida el turno
  contra `v_withdrawal_shift_options_admin` (`SHIFT_NOT_ALLOWED` fuera de -30 a +7 días) y la sede contra
  `v_withdrawal_site_options_admin` (`SITE_NOT_ALLOWED`). El turno **no** tiene que ser de la persona elegida (como antes).
  Sin `p_person_id`, o con el propio, rigen las reglas del rol de quien retira (IS-28), también para dueños y
  administradores con rol operativo.
- Internas: `app.withdrawal_shift_options_admin()`, `app.withdrawal_site_options_admin()`; `app.resolve_stock_place`
  con `p_restricted = false` usa estas opciones.

### Validación de valores y topes (migración `0073`, P25.5d, IS-36 e IS-37)

Corrige DEF-P25-01 (valores fuera de rango que llegaban al motor y volvían como 22003, 22P02 o 22007, sin `hint` y en
inglés) y DEF-P25-02 (sin tope de largo en los textos libres). Ahora todo valor inválido da `P0001` con `hint` = código y
mensaje en español con voseo. El contrato de éxito de las RPC no cambia.

**Las firmas no cambian.** PostgREST convierte cada parámetro a su tipo _antes_ de entrar a la función: un entero que
no cabe en `integer` falla ahí con 22003, un valor inexistente de un enumerado con 22P02 y una fecha mal formada en un
parámetro `timestamptz` con 22007, y la función nunca llega a ejecutarse. Se evaluó pasar esos parámetros a `numeric` o
`text` para validarlos adentro y se descartó (decisión de Mike, 28 oct 2026): quedan como **comportamiento aceptado**
cuatro casos que solo se ven llamando a la API a mano (la interfaz nunca los manda) y que no tocan el stock:

| Llamada                                                                                                         | Error del motor (sin `hint`) |
| --------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| `adjust_stock` con `p_delta` mayor que `integer`                                                                | 22003                        |
| `upsert_supply` con `p_min_qty` mayor que `integer`                                                             | 22003                        |
| `adjust_stock` con un `p_reason` que no es del enumerado (o `register_stock_entry` con un `p_kind` inexistente) | 22P02                        |
| `register_stock_count` con `p_counted_at` mal formado                                                           | 22007                        |

Lo que sí cabe en el tipo se valida adentro y da `P0001` con código (por ejemplo `p_delta = 1000001` da `INVALID_QTY` y
`p_min_qty = 1000001` da `INVALID_MIN_QTY`). Los `uuid` mal formados en un parámetro `uuid` dan 22P02, como en el resto
de las RPC de la plataforma. La migración `0073` se puede aplicar sobre una base limpia o sobre una que ya tenga una
versión previa de sí misma (App_dev tuvo una con `numeric` y `text`): antes de cada `create` hace `drop function if exists`
de la firma original y de la que tuvo esa versión.

**Topes de largo** (después de recortar los espacios de los extremos; error `TEXT_TOO_LONG`, mensaje
«<Campo>: hasta N caracteres.»). Coinciden con los esquemas zod de `src/features/stock/`; los marcados con asterisco no
tenían tope en la interfaz.

| Campo (RPC)                                               | Tope |
| --------------------------------------------------------- | ---- |
| Código del artículo (`upsert_supply`)                     | 40   |
| Nombre del artículo (`upsert_supply`)                     | 120  |
| Presentación (`upsert_supply`)                            | 80   |
| Notas del artículo (`upsert_supply`)                      | 500  |
| Nombre de la categoría (`upsert_supply_category`)         | 60   |
| Proveedor (`register_stock_entry`)                        | 120  |
| Comprobante (`register_stock_entry`)                      | 60   |
| Nota del ingreso o la devolución (`register_stock_entry`) | 500  |
| Nota del ajuste (`adjust_stock`)                          | 500  |
| Observación del retiro (`register_withdrawal`) *          | 500  |
| Motivo de la anulación (`void_stock_movement`) *          | 500  |
| Observaciones del control (`register_stock_count`)        | 500  |
| Nombre de quien revisó (`register_stock_count`)           | 120  |
| Descripción del aviso (`report_supply_shortage`)          | 200  |
| Comentario del aviso (`report_supply_shortage`) *         | 500  |
| Nota de resolución (`resolve_supply_shortage`)            | 500  |

**Topes numéricos.**

| Valor                                                                                       | Rango                                                               | Código                |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------- | --------------------- |
| Costo y venta (`upsert_supply`, `set_supply_prices`, costo y venta de una línea de ingreso) | 0 a 9.999.999.999,99, dos decimales (lo que admite `numeric(12,2)`) | `INVALID_PRICE`       |
| Stock mínimo                                                                                | entero de 0 a 1.000.000                                             | `INVALID_MIN_QTY`     |
| Orden de la categoría                                                                       | entero de -1.000.000 a 1.000.000                                    | `INVALID_SORT_ORDER`  |
| Cantidad de una línea, delta de un ajuste, cantidad contada                                 | entero, hasta 1.000.000 en valor absoluto                           | `INVALID_QTY`         |
| Stock resultante de un artículo                                                             | hasta 2.147.483.647 (lo que admite `integer`)                       | `STOCK_LIMIT` (nuevo) |

NaN e infinito caen en `INVALID_PRICE`, `INVALID_MIN_QTY` e `INVALID_QTY` según el campo.

**Ventana de fechas del control (IS-36).** `register_stock_count` acepta `p_counted_at` desde 30 días atrás hasta ahora,
con 5 minutos de tolerancia en los dos extremos por el reloj del cliente. Más allá: `COUNTED_AT_OUT_OF_RANGE` (nuevo; hace
más de 30 días, incluido 1900 y `-infinity`) o `COUNT_IN_FUTURE` (como antes; incluido `infinity`). La hora se toma al
minuto que manda la interfaz (IS-31): un movimiento registrado en ese mismo minuto cuenta como posterior al control.

**Códigos nuevos:** `TEXT_TOO_LONG`, `INVALID_SORT_ORDER`, `COUNTED_AT_OUT_OF_RANGE`, `STOCK_LIMIT`. Internas: `app.check_text_max(text, integer, text)`; `app.stock_post_movement`
recreada con los topes de proveedor, comprobante, nota, costo, venta y stock resultante.

**Interfaz.** «Cargar control» (`StockCountScreen`) limita el selector de día a los últimos 30 días y el esquema zod
rechaza una fecha anterior (`COUNT_MAX_DAYS_BACK` en `count.ts`). Los textos libres del celular y de la anulación
llevan `maxLength` y esquema zod con los mismos topes: comentario del aviso 500 y descripción 200
(`SHORTAGE_COMMENT_MAX`, `SHORTAGE_DESCRIPTION_MAX`), observación del retiro 500 (`WITHDRAWAL_NOTE_MAX`) y motivo de la
anulación 500 (`VOID_REASON_MAX`, `ConfirmDialog.reasonMaxLength`). `mapStockError` deja el texto del servidor en
`TEXT_TOO_LONG` y `STOCK_LIMIT` y tiene mensaje propio para `INVALID_SORT_ORDER` y `COUNTED_AT_OUT_OF_RANGE`.

### Storage: bucket `supply-images` (migración `0071`, IS-32)

Privado, 2 MB, `image/webp` e `image/jpeg`. Ruta `{supply_id}/{uuid}.webp`. Lectura: cualquier usuario autenticado y
activo. Escritura (subir, reemplazar, borrar): solo con `manage_stock` (el dueño la tiene implícita).

### Seed de desarrollo

`supabase/seed-insumos-dev.sql` (P25.1b) carga 4 categorías y 16 artículos de limpieza inventados (más un discontinuado) con
presentaciones, códigos (`QUI-`, `DES-`, `PRO-`, `UTE-`), precios, mínimos y stock variado: 3 en cero (rojo), 4 igual o
bajo el mínimo (amarillo) y 3 sin mínimo. La historia que lo explica pasa por `app.stock_post_movement` con la hora
pasada: dos ingresos (uno actualiza el costo), una suba de precio, siete retiros sobre turnos existentes (uno de una
coordinadora para una sede, uno cargado por la oficina en nombre de un empleado y después anulado), dos ajustes, un
control y dos avisos de faltante (uno abierto y uno resuelto). Nada en `seed-prod.sql`.

Cómo cargarlos: `pnpm db:seed:insumos` (`supabase db query --linked -f supabase/seed-insumos-dev.sql`), contra `App_dev`
(verificá con `supabase projects list` que el proyecto vinculado sea `App_dev`). Se puede correr solo y las veces que haga
falta: toma de la base personas, turnos y sedes existentes y activos (de forma determinista, sin crear ninguno), borra
solo lo suyo (los 17 códigos de artículo y lo que cuelga de ellos) y lo vuelve a cargar, sin tocar clientes, empleados,
turnos ni configuración. Su salvaguarda aborta si hay usuarios que no son del seed ni del dominio `example.com` de las
cuentas e2e. `pnpm db:seed:data` lo corre a continuación de `seed.sql`, que ya no carga insumos (es la única fuente).

### Tests pgTAP

`0069_p25_1_enums`, `0070_p25_1_insumos_estructura`, `_catalogo`, `_movimientos`, `_control`, `_permisos` y
`0071_p25_1_imagenes_insumos`: estructura y restricciones, cada RPC y cada código de error, stock nunca negativo,
precios guardados en la línea, anulación y contramovimiento, diferencia del control contra el stock a la hora indicada,
permisos por rol y capacidad, y que empleados y coordinadores no lean precios, cantidades ni retiros ajenos.

`0073_p25_5_validaciones_insumos` (P25.5d): las firmas originales y sus grants, cada tope (justo en el borde y un paso
más) con su código y su mensaje, la ventana de fechas del control con la tolerancia de 5 minutos, `STOCK_LIMIT` y que
ningún caso rechazado toque el stock.

## Tipos para el frontend

`src/lib/database.types.ts` se genera con `pnpm db:types` (`supabase gen types --linked`) contra
el proyecto vinculado. Se regenera siempre que cambia el esquema público y se commitea junto con
la migración; el CI falla si queda diferencia (`git diff --exit-code`, DB-021).

## Migración 0081 (P27.1b): contacto de la sede, generar por servicio y borrado solo del dueño

- **OD-24, contacto de la sede (`sites.contact_name`, `sites.contact_phone`)**: solo dueños y administradores.
  `v_my_day`, `v_my_history`, `v_my_supervisions`, `v_supervisor_today` y `app.supervisor_today()` dejan de devolver
  `site_contact_name` / `site_contact_phone` (se recrearon con `security_invoker = true` y `select` a `authenticated`).
  En `sites` se revocó el `select` de tabla a `authenticated` y se concedió por columna todo menos las dos del contacto:
  empleado y coordinador no lo leen por `select` directo, ni por `select *`, ni por `to_jsonb(sites)`. Como un grant de
  columna es por rol de base, tampoco lo lee el administrador con `select` directo: dueños y administradores lo leen por la
  vista `v_site_contacts` (`site_id`, `client_id`, `contact_name`, `contact_phone`), que filtra `app.is_admin()` y queda
  vacía para el resto. Escribir el contacto sigue por `insert`/`update` sobre `sites` (política `sites_write_admin`).
  Una columna nueva de `sites` necesita su `grant select (columna)` explícito.
- **OD-27, `generate_shifts(p_year int, p_month int, p_service_id uuid default null)`**: con `p_service_id` genera solo los
  turnos de ese servicio (desde su `valid_from`, mismas reglas); sin él, igual que antes. `SERVICE_NOT_FOUND` si no existe.
  La firma de 2 argumentos se reemplazó (no coexisten); las llamadas con 2 argumentos siguen funcionando.
- **`delete_service(uuid)`**: solo el dueño (`FORBIDDEN` para administradores). El cuerpo pasó a `app.delete_service_core(uuid)`
  (no ejecutable por `authenticated`) y `public.delete_service` es un envoltorio con `app.require_role('owner')`.

## Migración 0082 (P28.1): observaciones de la dirección del 11 nov 2026

Una sola migración con OF-02, OF-04b, OF-05, OF-08, OF-10, OF-11, OF-13, OF-19, OF-19b y OF-20. **OF-18** (la excepción del
dueño para los bloqueos por horario) no va: espera la respuesta C-04; las marcas `OF-18` en `app.assign_employee_core`,
`update_assignment_time` y `update_shift_time` indican dónde iría.

### Feriados (OF-19, OF-19b)

- `holidays.holiday_date` ya no es `unique`: el índice único parcial `holidays_holiday_date_active_key` (`where deleted_at is null`)
  hace la fecha única solo entre los vigentes. Una fecha dada de baja se puede volver a cargar.
- `upsert_holiday(p_date, p_name)` (solo dueño): crea, reactiva la fila dada de baja o renombra el vigente. Devuelve
  `{"holiday", "action": "created" | "reactivated" | "updated" | "unchanged"}`. `HOLIDAY_DATE_REQUIRED`, `HOLIDAY_NAME_REQUIRED`.
- `holiday_shift_conflicts(p_date)` (O, A, solo lectura): turnos generados, no cancelados, de servicios con
  `works_on_holidays = false` ese día. `{"date", "is_holiday", "deletable_count", "with_history_count", "shifts": [...]}`.
- `remove_holiday_shifts(p_date)` (O, A con `cancel_shifts`): borra los que no tienen historia (`app.shift_has_history`, 0078) con
  sus asignaciones, tareas y observación; saltea los que sí. `NOT_A_HOLIDAY` si la fecha no tiene feriado vigente. Deja un
  evento `record_deleted`.

### Cancelar un turno libera a los empleados (OF-04b)

**Reemplazado por la 0083 (más abajo):** la 0082 quitaba con `removed_at` y el empleado dejaba de ver el turno cancelado; la 0083 libera con `released_at`.

### Licencias superpuestas (OF-20)

Se quitó `employee_leaves_no_overlap` (el índice GiST). Todas las consultas de licencia del esquema usan «existe alguna que cubra
la fecha» (`exists` o `limit 1`), así que no cambian. Índice nuevo `employee_leaves_employee_id_starts_on_idx`. El front deja de
mapear el `23P01` a `LEAVE_OVERLAP`.

### Mensajes con el detalle del choque (OF-08)

Ayudas internas (`app`, no ejecutables por `authenticated`): `try_jsonb`, `person_label` (apellido), `fmt_dia`, `fmt_hora`,
`leave_range_text`, `leave_conflict(empleado, fecha)`, `overlap_conflict(empleado, desde, hasta, except_shift)` y
`conflicts_detail`. `ASSIGNMENT_OVERLAP` dice «Acosta ya está en YPF RUTA (YPF RUTA TURNO TARDE) el lun 9/11 de 15:00 a 17:00.»
(un turno sin servicio se nombra «turno manual») y `ON_LEAVE` «Boutter tiene licencia (Vacaciones) del 3 al 10/11.». El campo
`detail` del error (texto JSON, `error.details` en PostgREST) trae las claves del primer choque más `conflicts` (todos):
`conflict_shift_id`, `conflict_assignment_id`, `client_name`, `site_id`, `site_name`, `service_id`, `service_name`, `shift_date`,
`start_time`, `end_time`, `open_ended`, o `leaves` (`leave_id`, `reason`, `starts_on`, `ends_on`) para `ON_LEAVE`. Rige para
`assign_employee`, `update_assignment_time`, `update_shift_time` (una frase por persona afectada), `create_shift` /
`create_shift_series` (`rejected[].detail`), `generate_shifts` (`unassigned[].detail`) y `apply_service_fixed_employees`
(`skipped[].detail`). `generate_shifts` pasó a envolver a `app.generate_shifts_core(año, mes, servicio, desde)`.

### Los cambios del servicio llegan a los turnos (OF-05)

`preview_service_changes(p_service_id, p_from_date, p_previous)` y `apply_service_changes(...)` (O, A). La vista previa corre el
mismo cuerpo (`app.service_changes_run`) dentro de una subtransacción que se deshace, así que no puede diferir de aplicar.
Sobre los turnos del servicio con fecha `>= p_from_date`:

1. Borra los turnos generados, sin historia y que no empezaron, que ya no corresponden (`WEEKDAY`, `WEEK_OF_MONTH`, `HOLIDAY`,
   `OUT_OF_VALIDITY`).
2. Actualiza horario, dotación y fotos de los que siguen. Al cambiar el horario revalida a los asignados: franja propia fuera
   del nuevo horario, licencia o superposición con otro turno se quitan (motivo «Cambio de horario del servicio») y se informan.
3. Genera los turnos que faltan, con los fijos, en los meses (desde el de `p_from_date`) en los que el servicio ya tenía turnos
   generados, calculados antes de borrar.

«Cambiado a mano»: `p_previous` trae los valores anteriores del servicio (`start_time`, `end_time`, `open_ended`,
`required_staff`, `requires_photos`); por campo presente solo se actualizan los turnos que todavía lo tienen igual (los demás
conservan el suyo: `MANUAL_TIME`, `MANUAL_STAFF`, `MANUAL_PHOTOS`); un campo ausente se fuerza en todos. Nunca toca turnos
cancelados (`SHIFT_CANCELLED`), creados a mano (`MANUAL_SHIFT`), que ya empezaron (`SHIFT_STARTED`), con historia al borrar
(`HAS_HISTORY`) ni con fichajes o avisos al actualizar (`HAS_ATTENDANCE`, `HAS_NOTICES`). La dotación no baja de los asignados
(`STAFF_BELOW_ASSIGNED`).

### Avisos de duplicados (OF-02) y cronograma (OF-10)

- `service_overlaps(p_site_id, p_weekdays, p_start, p_end, p_except_id)` y `shift_overlaps_in_site(p_site_id, p_date, p_start,
p_end, p_except_id)` (O, A, solo lectura).
- `move_assignment(p_assignment_id, p_target_shift_id, p_start, p_end)` (O, A): quita y asigna en una transacción y devuelve
  `previous` para deshacer. Mover el turno entero de día u hora es `update_shift_time`.

### Cierre automático de asignaciones (OF-11)

`attendance_records.auto_closed` (con su `grant select (auto_closed)` por columna) y `app.auto_close_assignments(p_now)`: con
`pg_cron` cada 15 minutos (`auto-close-assignments`, `*/15 * * * *`), cierra las asignaciones con inicio fichado y sin fin cuando
pasó 1 hora del fin programado de su franja efectiva, solo si ese fin cayó en las últimas 48 horas. Registra el fin con la hora
programada, `source = admin`, `recorded_by` nulo, `auto_closed = true` y el motivo «Cierre automático: no se registró el fin»;
deja la asignación `finished` y completa el turno si era la última. No cierra turnos «A terminar» sin fin propio ni asignaciones
sin inicio fichado. `v_assignments_board.check_out_auto_closed` sirve para filtrar; se corrige con `correct_attendance_time`.
**En `App` hay que verificar, al aplicar `0082`, que `select * from cron.job where jobname = 'auto-close-assignments'` devuelva
la tarea** (misma advertencia que `auto-close-workdays`).

### Mapa por estado de la sede (OF-13)

`v_sites_day_status` (`security_invoker`, solo dueño y administradores): una fila por sede con turnos hoy no cancelados, con
`upcoming_count`, `in_progress_count`, `finished_count`, `shifts_count`, `day_state`, `next_starts_at`, `last_ends_at`,
`latitude`, `longitude` y `radius_m`.

pgTAP: `0082_p28_1_feriados_cancelacion_licencias`, `0082_p28_1_mensajes_mover_y_avisos`, `0082_p28_1_cambios_del_servicio` y
`0082_p28_1_cierre_automatico_y_mapa`, más ajustes en `0006`, `0012_rls_policies_employees_writes`, `0015`, `0023_rpc_shifts`,
`0024`, `0030`, `0033`, `0037`, `0041` y `0059` por las reglas que cambian.

## Migración 0083 (P28.1b): un turno cancelado libera sin quitar (OF-04b, opción b)

Corrige el efecto lateral de la 0082: el empleado tiene que seguir viendo el turno cancelado (DEF-01, P-049).

- `assignments.released_at timestamptz` y `released_by uuid` (check: `released_at` exige `released_by`). «Liberada» = sigue
  vigente (`removed_at` nulo, así que `v_my_day`, `v_my_history`, `app.my_shift_ids`, `assignments_select_employee`,
  `app.shares_shift` y `app.clients_basic` la siguen viendo con `shift_status = 'cancelled'`) pero ya no ocupa horario.
- `assignments_no_overlap` se reconstruye con `where (removed_at is null and released_at is null)` y `app.overlap_conflict`
  ignora las liberadas; con eso `assign_employee`, `update_shift_time`, `update_assignment_time`, `move_assignment`,
  `apply_service_changes` y la generación y los fijos en lote (que usan `overlap_conflict` o la restricción) dejan de ver choques
  con turnos cancelados.
- `cancel_shift` libera (`released_at`, `released_by`) las asignaciones vigentes sin fichajes; las que tienen fichajes quedan
  sin liberar (siguen ocupando el horario como historia de asistencia). No existe acción para descancelar un turno.
- `remove_assignment` y `move_assignment` sobre una liberada responden `SHIFT_CANCELLED` (el turno está cancelado).
- Corrección de datos idempotente: lo que la 0082 quitó con «Turno cancelado» (sin fichajes, turno cancelado) vuelve a
  `removed_at = null` con `released_at` = ese momento, y las vivas sin fichajes de turnos cancelados quedan liberadas.
- Sin cambios en `holiday_shift_conflicts`, `get_leave_conflicts`, `shift_overlaps_in_site`, vistas ni informes: ya excluían los
  turnos cancelados, y las vistas no exponen `released_at`.
- Tests: `0083_p28_1b_turno_cancelado_libera` y ajustes en `0007`, `0023`, `0024`, `0030` (DEF-01 vuelve a no necesitar fichaje) y
  `0082_p28_1_feriados_cancelacion_licencias`.

## Migración 0084 (P28.9a): ajustes después del pase (OF-05b, OF-23, OF-08b, OF-22)

- **OF-05b.** `preview_service_changes` y `apply_service_changes` reciben `p_create_missing boolean default true` como cuarto
  parámetro (y `app.service_changes_run` también). En falso no se genera ningún turno faltante (paso 3): solo se actualizan y
  borran los existentes; `created_count = 0` y `created`, `unassigned` y `months` quedan vacíos. Se reemplazaron las firmas de
  la 0082 (sin sobrecargas); llamarlas con tres argumentos sigue funcionando por el default.
- **OF-23.** `public.move_assignment_to_new_shift(p_assignment_id, p_date, p_start, p_end) returns jsonb`. O, A. Crea un turno
  manual del mismo cliente, sede y servicio que el turno actual de la asignación (dotación 1, sin observación, fotos del
  servicio) con `app.create_shift_core` y pasa a la persona con `move_assignment`: todo en una transacción. Devuelve lo mismo
  que `move_assignment` (`assignment`, `warnings`, `previous`, `removed_assignment_id`) más `shift_id` (turno nuevo),
  `assignment_id` (asignación nueva), `shift` (fila) y `shift_warnings`. Errores propios: `ASSIGNMENT_NOT_FOUND`,
  `INVALID_TIME_RANGE`. Un servicio no puede tener dos turnos vigentes el mismo día (índice único `service_id, shift_date`):
  si el servicio ya tiene turno en `p_date` (lo normal al pasar a la persona a otro horario el mismo día) el turno nuevo nace
  sin servicio (`service_id` nulo, manual), con las fotos del servicio; si no, con el servicio. El resto (`ON_LEAVE`, `ASSIGNMENT_OVERLAP` con `detail`, `ASSIGNMENT_STARTED`...) viene de las
  validaciones de `move_assignment`.
- **OF-08b.** Ayuda interna `app.shift_brief(p_shift_id, p_assignment_id default null)`: `shift_id`, `conflict_shift_id`,
  `conflict_assignment_id`, `client_id`, `client_name`, `site_id`, `site_name`, `service_id`, `service_name`, `shift_date`,
  `start_time`, `end_time`, `open_ended`.
  - `get_leave_conflicts` (se reemplaza por cambio de tipo de retorno) suma al final `service_id`, `service_name` y
    `detail jsonb` = `shift_brief` + `code = 'SHIFT_IN_LEAVE'`, `employee_id`, `employee_name` y `message` («Acosta ya está en
    YPF RUTA (YPF RUTA TURNO TARDE) el lun 9/11 de 15:00 a 17:00.»). Las columnas anteriores no cambian.
  - `assign_supervision` (sigue sin `execute` para `authenticated`, 0063): el `ON_LEAVE` dice la licencia en el `message` y su
    `detail` trae la licencia (`leaves`) y los datos del turno (`shift_brief`) más `conflicts`.
- **OF-22.** La fuente de la hoja imprimible de asistencia es `client_service_summary` (jsonb): cada empleado suma al final
  `check_out_auto_closed` (boolean). `v_assignments_board` ya traía `check_out_auto_closed` (0082) y no se tocó.
- Tests: `0084_p28_9_ajustes` y ajuste de las firmas en `0082_p28_1_cambios_del_servicio`.
- **OF-21.** `preview_shift_series` y `create_shift_series` reciben `p_exclude_dates date[] default null` como último parámetro (se reemplazaron las firmas, sin sobrecargas). Las fechas excluidas no se crean ni se informan; si no queda ninguna, `SERIES_EMPTY`. La vista previa las saca de `dates` y `holidays_skipped`.

## Migración 0085 (P29.1): observaciones de la dirección del 14 nov (OG-01, OG-02, OG-03, OG-04, OG-05, OG-12)

- **OG-04 · CUIT repetido.** Se borra `clients_cuit_key` (queda `clients_cuit_format_check`, 11 dígitos) y se crea el índice común
  `clients_cuit_idx` (parcial, `cuit is not null`). Ninguna RPC capturaba el `23505`: las altas y ediciones de clientes escriben
  directo a la tabla, y la traducción «Ese CUIT ya está registrado» (`mapWriteError`, `src/api/clients.ts`) es del front.
  `find_clients_by_cuit(p_cuit text, p_exclude_client_id uuid default null)` devuelve `id, legal_name, trade_name, cuit` de los
  clientes **activos** (`status = 'active'`, sin baja lógica) con ese CUIT (acepta guiones y puntos), sin contar al excluido.
  Solo `owner` y `admin` (`FORBIDDEN`).
- **OG-02 · Cierre de avisos.** Tabla `attention_dismissals` (`id`, `kind`, `shift_id`, `assignment_id`, `dismissed_by`,
  `dismissed_at`). `kind` tiene un `check` con los `AttentionKind` de `src/features/dashboard/attention.ts` más `delayNotified`
  (`absence`, `uncovered`, `noRecord`, `noCheckout`, `overdue`, `outsideGeo`, `late`, `delayNotified`). `uncovered` va sin
  `assignment_id`; los demás lo exigen (check). Única por situación: `unique nulls not distinct (kind, shift_id, assignment_id)`.
  FK con `on delete cascade` a `shifts` y `assignments` (la regeneración de turnos puede borrar turnos). RLS: lectura solo para
  `app.is_admin()`; `authenticated` solo tiene `select`, se escribe únicamente con las RPC. El cierre vale para toda la dirección
  y la administración (C-01).
  - `dismiss_attention(p_kind text, p_shift_id uuid, p_assignment_id uuid default null) returns attention_dismissals`: `owner` y
    `admin` (cualquier admin, sin capacidad). Idempotente (si ya estaba cerrado devuelve el cierre existente, con quién y cuándo
    lo cerró primero). Errores: `FORBIDDEN`, `INVALID_ATTENTION_KIND`, `SHIFT_NOT_FOUND`, `INVALID_ATTENTION_TARGET`,
    `ASSIGNMENT_NOT_FOUND`.
  - `reopen_attention(p_id uuid) returns attention_dismissals`: borra el cierre y devuelve la fila borrada. Errores: `FORBIDDEN`,
    `DISMISSAL_NOT_FOUND`.
  - Limpieza de más de 30 días: `app.purge_attention_dismissals()` (sin `execute` para `anon` ni `authenticated`), programada con
    `pg_cron` a diario (`purge-attention-dismissals`, `10 6 * * *` UTC, 03:10 de Argentina) y además la llama `dismiss_attention`
    (limpieza oportunista), así que no depende solo de la extensión. **En `App` hay que verificar, al aplicar `0085`, que
    `select * from cron.job where jobname = 'purge-attention-dismissals'` devuelva la tarea** (misma advertencia que `0082`).
- **OG-03 · Demoras avisadas.** `v_assignments_board` ya trae el último aviso vigente (`last_notice_kind`, `last_notice_minutes_late`,
  `last_notice_reason_text`, `last_notice_at`, `last_notice_estimated_arrival_at`) y `AttendanceBoardRow` ya los mapea: no se tocó.
  Una demora avisada es `last_notice_kind = 'notify_delay'` con `status = 'delay_notified'`.
- **OG-05 · Observación del turno.** _(Corregido en `0086`, ver la sección siguiente: `0085` leía `shifts.notes`, que está en desuso
  y siempre null.)_ `shift_notes` (`nullif(btrim(shifts.notes), '')`) al final de `v_my_day`, `v_my_history` y
  `v_my_supervisions` (`create or replace`; el resto de la definición es la de `0081`, mismos grants). El empleado solo ve filas de
  sus asignaciones y el coordinador las de sus supervisiones. `changed_since_last_seen` no se tocó: ya compara `sh.updated_at`, que el
  trigger `set_updated_at` mueve al cambiar `shifts.notes` (ver `0085_*.test.sql`).
- **OG-01 · Mapa.** `map_active_sites()` (`owner` y `admin`): una fila por sede activa con latitud y longitud, de clientes activos con
  al menos un servicio activo (`status = 'active'`, sin baja lógica, `valid_to` nulo o futuro). Columnas: `client_id`,
  `client_legal_name`, `client_trade_name`, `client_calendar_color`, `site_id`, `site_name`, `site_city`, `site_latitude`,
  `site_longitude`, `services` (json: `id`, `name`, `weekdays`, `weeks_of_month`, `start_time`, `end_time`, `open_ended`).
- **OG-12 · Usuarios.** `admin_users_directory()` (`owner` y `admin`) devuelve por persona `profile_id`, `employee_number` (legajo),
  `dni` y `email` de login; se combina en el front con `fetchUsers` por `profile_id` (la consulta actual no cambia). Legajo y DNI los
  ve cualquier dueño o admin; el email sigue CR-07: el dueño ve todos; el admin con `manage_users` ve el de quien no es dueño ni
  admin y el propio; en el resto, `null`.
- **OG-11b (solo verificación).** `set_admin_capability(p_profile_id, p_capability admin_capability, p_enabled)` acepta `manage_stock`
  desde `0069` (el enum lo tiene) y la Edge Function `admin-users` también. Falta solo en `ALL_ADMIN_CAPABILITIES` del front.
- Tests: `0085_p29_1_observaciones_14_nov` y ajuste de `0005_clients_sites` (el CUIT repetido ahora se permite).

## Migración 0086 (P29.1b): el «Mensaje de la oficina» sale de `shift_observations` (OG-05)

- **Causa.** `0085` agregó `shift_notes` como `nullif(btrim(shifts.notes), '')`. Desde `0040` (AJ2-15) `shifts.notes` está en desuso
  (siempre null) y la observación del turno vive en `shift_observations` (la escriben `create_shift_core` y `update_shift_details`;
  el panel la lee de ahí). Por eso el mensaje nunca aparecía.
- **Fuente.** `shift_observations.observation`, con `nullif(btrim(...), '')`: es la misma que muestra el panel. No hay otra ruta que
  escriba `shifts.notes`.
- **RLS.** `shift_observations` solo la lee administración (`shift_observations_select_admin`) y sigue así (también para
  `show_in_print`). Como las vistas son `security_invoker`, un join directo daría siempre null al empleado y al coordinador. Se agrega
  `app.shift_office_message(p_shift_id uuid) returns text` (`stable`, `security definer`, `search_path = public, app, pg_temp`), que
  devuelve la observación de **un** turno solo si `auth.uid()` tiene una asignación vigente en él o lo supervisa; si no, null. Las
  tres vistas la llaman: `app.shift_office_message(sh.id) as shift_notes`. Ejecutable por `authenticated` y `service_role` (las vistas corren con quien consulta; el test 0050 las lee todas con `service_role`), sin acceso a `anon` ni
  `public`.
- `v_my_day`, `v_my_history` y `v_my_supervisions` se redefinen con `create or replace`: mismas columnas, orden y tipos que en `0085`
  (`shift_notes` sigue al final), mismos grants (`select` a `authenticated`) y comentarios de columna actualizados.
  `changed_since_last_seen` no cambia: `update_shift_details` siempre actualiza `shifts` (trigger `set_updated_at`).
- Tipos: `database.types.ts` no cambia (`shift_notes` ya estaba como `string | null` y `app` no se expone).
- Tests: `0085_p29_1_observaciones_14_nov` ahora carga la observación en `shift_observations` y prueba `app.shift_office_message`.

## Migración 0087 (P30.1): observaciones de la dirección del 18 nov (OH-06 a OH-11)

Una sola migración, `0087_p30_1_observaciones_18_nov.sql`. No agrega valores a `security_event_type` (nada nuevo para `securityEventLabels`): la
liberación de licencias y la carga posterior quedan trazadas en `assignments.removed_*` y en `attendance_records` (`recorded_by`, `reason`).

- **OH-08 · `save_employee_leave(p_leave_id uuid, p_employee_id uuid, p_starts_on date, p_ends_on date, p_reason text, p_preview boolean default false) returns jsonb`**
  (`owner` y `admin`). `p_leave_id` nulo = alta; con id = cambio. En una transacción guarda la licencia y quita (`removed_at`, `removed_by`,
  `removed_reason = 'Licencia (motivo) del 3 al 10/11'`) las asignaciones vigentes del empleado en turnos no cancelados ni finalizados, con fecha
  > = hoy (Argentina) dentro del período y **sin fichajes**; anula sus avisos (`attendance_notices.voided_at`, `void_reason = 'LEAVE_RELEASED'`) y
  > vuelve a `scheduled` los turnos que quedan con la dotación incompleta. Las que tienen fichaje no se tocan (`kept`). Con `p_preview = true` no
  > escribe nada. Devuelve `{preview, leave, released: [...], kept: [...], released_count, kept_count}`; cada elemento trae `assignment_id`,
  > `shift_id`, `shift_date`, `start_time`, `end_time`, `open_ended`, `shift_status`, `client_id`, `client_name`, `site_id`, `site_name`,
  > `service_id`, `service_name` y `detail` (claves de `app.shift_brief` + `code` `LEAVE_RELEASED` / `LEAVE_KEPT_HAS_ATTENDANCE`, `employee_id`,
  > `employee_name`, `message`). Errores: `FORBIDDEN`, `INVALID_DATE_RANGE`, `EMPLOYEE_NOT_FOUND`, `LEAVE_NOT_FOUND`. Las licencias se pueden
  > superponer (OF-20): no hay validación de superposición. Borrar o acortar una licencia **no** vuelve a asignar.
  > `authenticated` pierde `insert`, `update` y `delete` directos sobre `employee_leaves`; queda `update (deleted_at, updated_by)` para la baja
  > lógica (la política `employee_leaves_write_admin` sigue). La baja lógica sigue siendo un `update` directo: no hace falta una RPC porque no libera
  > nada (los turnos liberados quedan como `REMOVED` en `employee_fixed_gaps`).
- **OH-06 · `employee_fixed_gaps(p_employee_id uuid, p_from date, p_to date)`** (`owner` y `admin`, hasta 400 días). Una fila por turno no borrado ni
  cancelado, de un servicio activo donde la persona es fija (`service_fixed_employees`) y no tiene asignación vigente. Columnas: `shift_id`,
  `shift_date`, `start_time`, `end_time`, `open_ended`, `client_id`, `client_name`, `site_id`, `site_name`, `service_id`, `service_name`,
  `calendar_color` (del cliente), `reason`, `detail` (jsonb, siempre con `code`), `shift_status`. `reason` por prioridad: `ON_LEAVE`
  (`app.leave_conflict`), `OVERLAP` (`app.overlap_conflict`, trae el turno que choca), `SHIFT_FULL`, `REMOVED` (baja lógica de ese turno: `removed_at`,
  `removed_by`, `removed_reason`), `ADDED_AFTER` (el fijo se agregó después de crearse el turno) y `NOT_ASSIGNED`.
- **OH-07 · `employee_fixed_pattern(p_employee_id uuid)`** (`owner` y `admin`): servicios activos, no borrados y con `valid_to` nulo o >= hoy donde
  es fijo: `service_id`, `service_name`, `client_id`, `client_name`, `site_id`, `site_name`, `calendar_color`, `weekdays` (0 = domingo a 6 = sábado),
  `weeks_of_month`, `start_time`, `end_time`, `open_ended`, `valid_from`, `valid_to`.
- **OH-07 · `employee_week_boards`** (`employee_id` PK -> `employees(profile_id)` con `on delete cascade`, `blocks jsonb`, `updated_by`, `updated_at`).
  RLS: `select` para `owner` y `admin`; sin escritura directa. `save_employee_week_board(p_employee_id, p_blocks jsonb) returns jsonb` valida y
  normaliza (arreglo de hasta 60 bloques `{id, weekday, start, end, label, color_index, service_id}`) y devuelve `{employee_id, blocks, updated_by,
updated_by_name, updated_at}`; `get_employee_week_board(p_employee_id)` devuelve lo mismo o `null` si no hay. Errores: `FORBIDDEN`,
  `EMPLOYEE_NOT_FOUND`, `INVALID_BOARD` (el `message` dice qué bloque y qué campo). **`weekday` usa 0 = domingo a 6 = sábado**, el mismo criterio que
  `services.weekdays` y `employee_availability.weekday`; el orden lunes a domingo de la tabla lo pone la pantalla. No toca turnos ni asignaciones.
- **OH-09 · `register_past_shift(p_client_id, p_site_id, p_date, p_start, p_end, p_required_staff default null, p_service_id default null, p_notes default null, p_show_in_print default true, p_employee_ids default null, p_requires_photos default null) returns jsonb`**
  (`owner`, o `admin` con `manage_attendance`). Exige que el turno ya haya terminado (`SHIFT_NOT_PAST`) y al menos una persona (`EMPLOYEES_REQUIRED`).
  Crea el turno (`app.create_shift_core`), asigna a cada persona (`app.assign_employee_core` con el nuevo `p_allow_leave`: la licencia en un día pasado
  no bloquea, queda `ON_LEAVE` en `warnings`) y carga con `admin_record_attendance` el inicio y el fin con el horario del turno (origen `admin`, motivo
  «Carga posterior», `recorded_by = auth.uid()`): asignaciones `finished`, turno `completed`. Si alguna persona falla, no queda nada guardado y el
  error trae su código (`EMPLOYEE_NOT_ACTIVE`, `ASSIGNMENT_OVERLAP`, `SHIFT_FULL`, ...). No admite «a terminar». Devuelve `{shift, warnings,
warnings_detail, assigned, attendance, rejected: []}`.
  `app.assign_employee_core` pasa a 6 parámetros (`p_allow_leave boolean default false`): se reemplazó la función (los llamadores con 5 siguen
  funcionando).
- **OH-10 · `create_shift`.** Con `p_service_id` de un servicio que ya tiene turno ese día ya no cae en `23505`: devuelve `SHIFT_DATE_TAKEN` con `detail`
  (texto JSON) = turno existente (`shift_id`, `client_name`, `site_name`, `service_name`, `shift_date`, `start_time`, `end_time`, `status`, `assigned`
  `[{assignment_id, employee_id, employee_name, start_time, end_time}]`, `message`). `app.raise_shift_date_taken` es interna. Sin servicio no aplica
  (los turnos de `move_assignment_to_new_shift` y de las series ya nacen sin servicio).
- **OH-11 · `app.service_changes_run`** (misma firma que en `0084`; `apply_service_changes` y `preview_service_changes` no cambian). Gana el último
  cambio: horario, dotación y fotos se actualizan en todos los turnos que siguen aunque estuvieran cambiados a mano (ya no hay notas `MANUAL_TIME`,
  `MANUAL_STAFF` ni `MANUAL_PHOTOS`). Los que `p_previous` marca como cambiados a mano se cuentan en `overridden_count` y se listan en `overridden`
  `[{shift_id, shift_date, fields: [time | required_staff | requires_photos], changes}]` (y `overridden_fields` en cada `updated[]`). En los
  turnos que cambian de horario se borran los horarios por persona. Siguen afuera los cancelados, creados a mano, empezados y los que tienen fichajes
  o avisos. Se conserva la dotación si la nueva es menor que los asignados (`STAFF_BELOW_ASSIGNED`).
- Tests: `0087_p30_1_observaciones_18_nov`; ajustes en `0041` (firma de `assign_employee_core`) y en los que insertaban licencias como `authenticated`.

## Migración 0088 (P31.1): observaciones de la dirección del 23 nov (D-01, D-05, D-07 a D-11, D-14)

Una sola migración, `0088_p31_1_observaciones_23_nov.sql`. Agrega tres valores al enum `geo_unvalidated_reason` (por eso las funciones que los usan los convierten desde texto en tiempo de ejecución: un valor de enum nuevo no se puede usar en la misma transacción).

- **D-01 `employee_fixed_gaps`** (mismas firma y columnas): ya no lista los turnos con la dotación completa por otras personas (aunque la fija tenga licencia o choque), los anteriores a hoy ni los finalizados ni cancelados. El motivo `SHIFT_FULL` desaparece (esos turnos no se listan).
- **D-07 `update_shift_time(uuid, time, time, boolean, date)`** (misma firma): un turno `completed` admite cambiar la franja (inicio y/o fin) con la misma fecha, para dueño y administradores. Con otra fecha o pasándolo a «A terminar» sigue `SHIFT_COMPLETED`. No cambia el estado del turno ni de las asignaciones; las horas se recalculan solas (`app.capped_worked_minutes` sobre `assignments."window"`, que `app.sync_assignment_window` actualiza). `ON_LEAVE` no se evalúa (solo al cambiar de fecha). Una asignación con franja propia (`assignments.start_time/end_time`) conserva su ventana: el cambio solo alcanza a quienes usan la franja del turno. `ASSIGNMENT_OVERLAP` sigue valiendo.
- **D-08 `employee_calendar_notes`** (RLS: `select` solo `app.is_admin()`; nada se escribe directo): `id`, `employee_id` (→ `employees.profile_id`, cascade), `note_date`, `body` (1 a 500), `color` (null o 0 a 11), `created_at/by`, `updated_at/by` (trigger `app.set_updated_at`), `deleted_at` (baja lógica). Índice parcial `(employee_id, note_date)` sin bajas. RPC `save_employee_calendar_note(p_note_id, p_employee_id, p_date, p_body, p_color)` (null = alta; devuelve la fila), `delete_employee_calendar_note(p_note_id)` (baja lógica; devuelve la fila) y `list_employee_calendar_notes(p_employee_id, p_from, p_to)` (hasta 400 días; con `created_by_name` y `updated_by_name`). Solo dueño y administradores. Errores: `FORBIDDEN`, `EMPLOYEE_NOT_FOUND`, `INVALID_DATE`, `INVALID_NOTE_BODY`, `INVALID_COLOR`, `NOTE_NOT_FOUND`, `INVALID_DATE_RANGE`.
- **D-09 `v_supervisor_upcoming`** (`security_invoker`, función definidora `app.supervisor_upcoming()`): mismas columnas y significado que `v_supervisor_today` (0081) para los turnos no cancelados de `app.today() + 1` a `app.today() + 7`, ordenados por fecha y hora. `is_priority` / `priority_kind` separan «Mis sedes» de «Otras sedes». Solo para el rol coordinador (las demás sesiones reciben 0 filas).
- **D-10 `v_assignments_board`**: columnas nuevas al final, `supervision_state` (`none` | `in_progress` | `done`) y `supervisor_name`. Solo para dueño y administradores (null para los demás). `in_progress` = supervisión abierta (`in_progress` sin fin registrado); `done` = terminó (incluye la «Sin cerrar» con fin); si hay varias, gana la abierta y, si no, la más reciente.
- **D-11 `v_supervisor_status`**: `latitude`, `longitude`, `accuracy_m` salen de `app.workday_last_position(workday_id)` (definidora, solo administración): el evento más reciente con posición entre `supervisor_workday_events` (sin bajas) y `supervision_attendance` de las supervisiones de esa jornada. Columna nueva al final, `position_at`. El estado (`status`, `last_event_*`) sigue saliendo del último evento de la jornada.
- **D-14 motivos de ubicación**: `geo_unvalidated_reason` suma `permission_denied` (sin permiso), `position_unavailable` (sin señal o posición no disponible) y `timeout` (tiempo agotado). Cambian de firma (drop + create) `record_check_in`, `record_check_out`, `take_supervision` y `complete_supervision`: reciben `p_geo_reason text default null` al final. Solo se usa si no hay coordenadas (con coordenadas se ignora); `null` o vacío = `no_location` como antes; otro texto, `INVALID_GEO_REASON`. Las firmas viejas ya no existen.
- **D-05 color**: sin DDL. `employee_week_boards.blocks[].color_index` queda sin uso (se sigue aceptando por compatibilidad). Dueño y administradores ya actualizan `clients.calendar_color` (política `clients_write_admin`): no hace falta una RPC.
- Tests: `0088_p31_1_huecos_y_franja`, `0088_p31_1_notas_y_proximos`, `0088_p31_1_supervision_y_posicion`, `0088_p31_1_motivos_de_ubicacion`; ajustes en `0026`, `0029`, `0052`, `0063` (jornada y supervisión libre: firmas nuevas) y `0087` (D-01).

## Migración 0089 (P32.1): observaciones de la dirección del 24 nov (OJ-01, OJ-03; D-01, D-02, D-05 a D-07)

Una sola migración, `0089_p32_1_observaciones_24_nov.sql`. Sin tablas ni columnas nuevas.

- **OJ-01 recarga de tareas en lote.** `app.outdated_template_shifts(p_client_id, p_site_id)` (interna, `setof uuid`): turnos del cliente `scheduled`/`assigned`, no dados de baja y con `starts_at > now()`. Con sede: los de esa sede (`SITE_NOT_FOUND` si no es del cliente; `CLIENT_NOT_FOUND` si el cliente no existe). Sin sede: los de las sedes cuya plantilla vigente (`app.checklist_template_for`) es la del cliente. «Desactualizado» = `checklist_template_id` distinto de la vigente, o tareas que no coinciden con los ítems no borrados (cantidad, orden por `position`, título, descripción, obligatoriedad); se saltea el turno con alguna tarea distinta de `pending`. Dos RPC públicas, `security definer`, `edit_checklists`: `count_outdated_template_shifts(p_client_id uuid, p_site_id uuid default null) returns integer` y `reload_template_shift_tasks(p_client_id uuid, p_site_id uuid default null) returns integer` (aplica `app.copy_checklist_to_shift` a cada turno y devuelve cuántos actualizó).
- **OJ-03 coordinador.** `app.supervisor_shifts_between(p_from, p_to)` (mismas columnas y reglas que `app.supervisor_upcoming` de 0088, sin recorte); `app.supervisor_upcoming()` pasa a llamarla con mañana a hoy + 7 (misma firma y columnas; `v_supervisor_upcoming` no cambia). RPC `get_supervisor_shifts(p_from date, p_to date)`: solo rol supervisor (`FORBIDDEN`), `INVALID_DATE_RANGE` si hay fecha nula o `p_from > p_to`, y **recorta en silencio** a mañana .. hoy + 60 (Argentina); sin intersección devuelve cero filas.
- **OJ-03 empleado.** Vista interna `app.my_services_base` (`security_invoker`): la consulta de `v_my_day` sin filtro de fechas (solo asignaciones vigentes propias). `v_my_day` queda como `select * from app.my_services_base` de hoy a hoy + 7 (mismas columnas y filas que en 0086; `create or replace`). RPC `get_my_services(p_from date, p_to date) returns setof v_my_day` (`security invoker`, la RLS sigue valiendo), mismo recorte (mañana .. hoy + 60) y mismo error de rango; orden por fecha, hora efectiva de inicio y asignación.
- Efecto en los tipos: como `v_my_day` ahora lee de otra vista, `gen types` ya no genera las `Relationships` de `v_my_day` hacia otras tablas (y el resto de las tablas dejan de listar `v_my_day` en las suyas).
- Tests: `0089_p32_1_observaciones_24_nov`.

## Migración 0090 (P32.1b): cerrar el aviso «En camino» (D-09, OG-02)

Una sola migración, `0090_p32_1b_cerrar_en_camino.sql`. Sin tablas ni columnas nuevas.

- `attention_dismissals_kind_check` admite `onTheWay` además de los ocho tipos de 0085 (drop + add). La regla de `attention_dismissals_assignment_check` no cambia: `onTheWay` exige asignación, como `late` y `delayNotified` (solo `uncovered` va sin ella).
- `dismiss_attention(p_kind, p_shift_id, p_assignment_id)` se redefine con la lista nueva de tipos; el resto (permisos owner/admin, errores, idempotencia) queda igual. Ninguna otra función ni vista lista los tipos.
- Tests: `0090_p32_1b_cerrar_en_camino`.

## 0092 · Agenda (P37.1)

Pizarra mensual de dueños y administradores (AG-01..AG-20). Todo se lee con RLS (`select` solo para `app.is_admin()`) y se escribe únicamente con RPC `security definer` (`app.require_role('owner','admin')`; `FORBIDDEN` si no).

- **`agenda_items`**: `kind` (`evento`, `nuevo`, `nota`), `month` (primer día del mes), `day` (solo evento, dentro de `month`), `slot` (0 a 6, solo nuevo), `position`, textos de evento (`work_type`, `time_text`, `place`, `client_person`, `people`), de nuevo (`place_name`, `client_name`, `address`, `days_hours`, `budget numeric(14,2)`), `observation` (evento y nuevo), `body` (nota), `resolved`, `resolved_at`, `border_color` (0 a 19 o null), `fill_color` (0 a 19 o null; **20 = verde resuelto** de la plataforma), `fill_before_resolved`, `client_id` (→ `clients`, set null), `copied_from` (→ propia tabla, set null) y auditoría. Borrado físico. Índices `(month, kind)` y `(day)`.
- **`agenda_employee_colors`**: `employee_id` (→ `employees.profile_id`, cascade), `border_color`, `fill_color` (0 a 19 o null), `updated_at/by`.
- **RPC**: `save_agenda_item(p_id, p_kind, p_month, p_day, p_slot, p_position, p_fields jsonb, p_border_color, p_fill_color)`, `delete_agenda_item(p_id)`, `set_agenda_item_resolved(p_id, p_resolved)`, `duplicate_agenda_item_to_next_month(p_id)`, `mark_agenda_item_client(p_id, p_client_id)`, `set_agenda_employee_color(p_employee_id, p_border, p_fill)`. Función interna `app.agenda_apply_resolved`.
- **Errores**: `FORBIDDEN`, `AGENDA_ITEM_NOT_FOUND`, `INVALID_AGENDA_KIND` (tipo inválido o `mark_agenda_item_client` sobre algo que no es `nuevo`), `EMPTY_AGENDA_ITEM`, `INVALID_DATE`, `INVALID_SLOT`, `INVALID_BUDGET`, `INVALID_COLOR`, `CLIENT_NOT_FOUND`, `EMPLOYEE_NOT_FOUND`.
- **Reglas**: al resolver, `fill_before_resolved = fill_color` y `fill_color = 20`; al desmarcar, si sigue en 20 se restaura. Duplicar al mes siguiente: evento mismo día o último del mes (31 oct a 30 nov), nuevo misma columna, sin resolver, sin `client_id`, `copied_from` = original. Editar no cambia `kind`; el mes del evento se deriva de `p_day`.

## 0093 · Lista diaria de la Agenda (P37.1b)

Renglones de la lista diaria como el parte de WhatsApp (AG-21..AG-25). Los renglones automáticos (turnos y licencias) no tienen tabla propia: el front los lee de `v_employees` (activos, `employee_number`, `roles`) y de `employee_leaves` (el tipo es `reason`, texto libre; «DIA N» = día - `starts_on` + 1).

- **`agenda_employee_colors.fixed_line`** (`text`, 1 a 1000 caracteres o null): renglón fijo por persona (AG-22). La fila existe mientras tenga algún color o el renglón fijo.
- **`agenda_staff_lines`**: `id`, `employee_id` (→ `employees.profile_id`, cascade), `day`, `body` (1 a 1000), `position`, auditoría. Índice `(day, employee_id, position)`. RLS: `select` solo para `app.is_admin()`; se escribe con RPC. Borrado físico.
- **RPC** (solo owner y admin): `set_agenda_employee_fixed_line(p_employee_id, p_text)`, `save_agenda_staff_line(p_id, p_employee_id, p_day, p_body, p_position)` (alta con `p_id` null; `p_position` null = al final de la persona y el día; en edición `p_day` y `p_position` null no cambian) y `delete_agenda_staff_line(p_id)`. `set_agenda_employee_color` se redefine: ya no borra la fila si tiene `fixed_line`.
- **Errores**: `FORBIDDEN`, `EMPLOYEE_NOT_FOUND`, `INVALID_DATE`, `EMPTY_AGENDA_ITEM`, `TEXT_TOO_LONG`, `STAFF_LINE_NOT_FOUND`.
- Tests: `0093_p37_lista_diaria`.

## 0099 · Observaciones del 14 dic (P44.1)

Una sola migración, `0099_p44_observaciones_14_dic.sql` (OS-01 a OS-06, D-01 a D-24). Tests: `0099_p44_agenda`, `0099_p44_avisos`, `0099_p44_insumos`; se actualizaron `0042`, `0070_estructura`, `0070_permisos`, `0072`, `0092` y `0095` por las firmas y reglas que cambian.

### Agenda (OS-01, OS-02, OS-03)

- **`agenda_items`**: columnas `status` (`pending` por defecto, `done`, `cancelled`; fuente de verdad), `remind_from`, `remind_to`, `time_from`, `time_to` (solo notas). Checks: `remind_to >= remind_from` y exige `remind_from`; `time_to > time_from` y exige `time_from`; las cuatro solo con `kind = 'nota'`. `fill_color` vuelve a ir de 0 a 19: la migración restaura `fill_color = fill_before_resolved` donde valía 20 (D-09) y deja `fill_before_resolved` en `null` (columna sin uso).
- **Sincronización**: el trigger `trg_agenda_sync_status` deriva `resolved = (status = 'done')` y `resolved_at` (`now()` al pasar a resuelto o cancelado, `null` si vuelve a pendiente). Nadie escribe `resolved` a mano.
- **`set_agenda_item_status(p_id, p_status)`**: `pending`, `done` o `cancelled` (`INVALID_STATUS` si no). Mismos permisos que antes (O, A; autor o destinatario; si no, `AGENDA_ITEM_NOT_FOUND`). No toca colores (D-08). `set_agenda_item_resolved(p_id, p_resolved)` queda como envoltorio (`true` = `done`; `false` = `pending` solo si estaba resuelto).
- **`save_agenda_item`** (misma firma): en la nota acepta en `p_fields` `remind_from`, `remind_to` (`yyyy-mm-dd`), `time_from`, `time_to` (`HH:MM`). Con `remind_from`, `month` se deriva de esa fecha. Errores nuevos: `INVALID_DATE_RANGE` (hasta sin desde o anterior) e `INVALID_TIME_RANGE` (hora ilegible, fin sin inicio o no posterior); el relleno ahora va de 0 a 19 (`INVALID_COLOR` con 20).
- **`duplicate_agenda_item_to_next_month`**: la copia sale `pending`, con los mismos colores; en las notas copia el horario pero no `remind_from` ni `remind_to`. `mark_agenda_item_client` deja el elemento en `done` sin cambiar colores.
- **Lectura del mes: `get_agenda_month(p_month date)`** (`security invoker`, devuelve filas de `v_agenda_items`, que se recreó para incluir las columnas nuevas). Eventos y Nuevos por `month`; notas sin fecha por `month`; notas con `remind_from` cuyo rango toca el mes. Sin `remind_to`: pendiente = en todos los meses desde `remind_from`; resuelta o cancelada = hasta el mes en que se resolvió o canceló (`resolved_at` en hora de Buenos Aires; mínimo el mes de `remind_from`). Sin orden garantizado.
- **Realtime** (0097): `agenda_items` ya viaja con la fila completa, así que las columnas nuevas llegan sin cambios.

### Avisos y anuncios (OS-04)

- **`announcements.video_id`**: 11 caracteres `[A-Za-z0-9_-]` o `null` (check). `create_announcement(..., p_video_id text default null)` y `update_announcement(..., p_video_id text default null)` (las firmas de 0042 se eliminaron): `INVALID_VIDEO_ID` si no cumple; texto vacío = sin video. `update_announcement` reemplaza todo: omitir `p_video_id` quita el video. Cambiar el video actualiza `content_updated_at` (D-15).
- **`announcement_images`**: `id`, `announcement_id`, `storage_path`, `thumb_path` (opcional), `width`, `height`, `size_bytes`, `position` (0 a 2, única por aviso), `created_at`, `created_by`. Solo `select`: dueño/administrador, o quien ve el aviso (la RLS de `announcements`, o sea destinatarios de un aviso vigente y no archivado).
- **Bucket privado `announcement-media`** (5 MB; jpeg, png, webp). Ruta: `{announcement_id}/{nombre}`. Lectura de objetos: dueño/administrador o quien ve la fila de `announcement_images` (imagen o miniatura). Alta y baja de objetos: dueño/administrador. Sin política de update.
- **`add_announcement_image(p_announcement_id, p_storage_path, p_width, p_height, p_size_bytes, p_thumb_path default null)`**: O, A. El archivo ya tiene que estar subido. Errores: `ANNOUNCEMENT_NOT_FOUND`, `ANNOUNCEMENT_ARCHIVED`, `INVALID_IMAGE_PATH`, `INVALID_IMAGE`, `IMAGE_NOT_UPLOADED`, `IMAGES_LIMIT_REACHED` (máximo 3), `IMAGE_ALREADY_ADDED`. **`remove_announcement_image(p_image_id)`**: devuelve la fila borrada (el front borra los archivos con la API de Storage); `IMAGE_NOT_FOUND`, `ANNOUNCEMENT_ARCHIVED`. Ambas actualizan `content_updated_at`.
- **Vistas**: `v_my_announcements` y `v_announcements_admin` suman al final `video_id` e `images` (jsonb ordenado por `position`: `{id, storage_path, thumb_path, width, height, size_bytes, position}`).
- **Medidor de espacio**: `storage_usage()` ya suma todos los buckets, así que incluye `announcement-media` sin cambios.

### Insumos (OS-06)

- **`v_open_shortage_reports`** (`security_invoker`, sobre `app.open_shortage_reports()`): avisos de faltante abiertos de todas las personas, sin precios ni stock; solo coordinador, dueño y administradores (el resto, cero filas).
- **`v_withdrawal_people`** (`security_invoker`, sobre `app.withdrawal_people()`): personas a las que se les puede registrar un retiro en nombre de ellas: `id`, `display_name`, `employee_number` (legajo) y `roles` (`empleado` / `coordinador`); activas con rol empleado o coordinador, igual que la validación de `register_withdrawal`; solo coordinador, dueño y administradores (el resto, cero filas).
- **`resolve_supply_shortage(p_report_id, p_note)`**: ahora también el coordinador (el empleado sigue con `FORBIDDEN`).
- **`register_withdrawal(p_lines, p_shift_id, p_site_id, p_note, p_person_id, p_shortage_report_id)`** (6 parámetros; se eliminó la de 5): el retiro en nombre de otra persona sigue en `p_person_id`. Lo carga la administración con `manage_stock` (opciones de administración, IS-35) o el coordinador (sus opciones: todos los turnos de hoy a +7 y todas las sedes activas); quien no es ninguno, `FORBIDDEN`. `recorded_by` es quien carga. `p_shortage_report_id` (coordinador, dueño o administrador; si no, `FORBIDDEN`) resuelve ese aviso en la misma transacción con la nota `Entregado: <cantidad × artículo>, ...` y devuelve la fila en la clave `shortage_report`; `SHORTAGE_NOT_FOUND`, `SHORTAGE_ALREADY_RESOLVED`. El error de stock insuficiente del coordinador no dice cuánto queda (D-22).

## 0100 · Observaciones del 23 dic (P45.1)

Una sola migración, `0100_p45_corregir_turnos_agenda_y_coordinador.sql` (OT-01, OT-02, OT-05; D-01 a D-17 y D-21 a D-24). Tests: `0100_p45_corregir_turnos`, `0100_p45_agenda_series`, `0100_p45_coordinador_empleados`; se actualizó `0002_enums` por el valor nuevo del enum.

### Corregir turnos y asignaciones (OT-01)

- Enum `security_event_type`: valor nuevo `assignment_corrected` (un evento por persona corregida; `details` con `action`, `via`, `reason`, ids de turno y de asignación, horas).
- RPC públicas (todas `security definer`, exigen rol owner o admin):
  - `correct_assignment(p_assignment_id, p_reason, p_target_shift_id default null, p_new_shift jsonb default null, p_raise_staff default false, p_check_in_at default null, p_check_out_at default null, p_cancel_original_if_empty default false) returns jsonb`. Exige `manage_attendance` (y `cancel_shifts` si cancela el original). Sin destino, quita a la persona del turno; con `p_target_shift_id` o `p_new_shift` (`client_id`, `site_id`, `shift_date`, `start_time`, `end_time`, `open_ended`, `required_staff`) la pasa a otro turno, existente o nuevo. El turno original puede estar finalizado.
  - `correct_assignment_preview(p_assignment_id, p_target_shift_id, p_new_date, p_new_start, p_new_end, p_new_open_ended) returns jsonb` (`stable`, sin escribir): qué pasaría (quiénes quedan, historia que se queda en el original, choques, licencia, horas propuestas del destino).
  - `cancel_shift_with_moves(p_shift_id, p_reason, p_moves jsonb default '[]') returns jsonb`: cancela un turno y pasa a cada persona indicada a otro turno en una sola transacción (todo o nada). Exige `cancel_shifts`; además `manage_attendance` solo si hay que cargar asistencia. `cancel_shift` queda como estaba.
- Funciones internas de `app` (sin `execute` para `authenticated`): `lock_shifts`, `refresh_shift_status_after_removal`, `correction_target_kind`, `correction_proposed_times`, `correction_add_assignment`, `correction_record_attendance`, `cancel_shift_core`, `correct_assignment_core`.
- Reglas: destino futuro ignora horarios y la licencia lo bloquea (`ON_LEAVE`); destino en curso ficha normalmente (se carga el inicio si hay horario fichado ese día o se pasa `p_check_in_at`); destino pasado carga asistencia de administración con motivo `Corrección: <motivo>` y la licencia solo avisa. Sin nadie, el original queda `scheduled`; con todos terminados, `completed`. La historia (fotos, tareas, stock, faltantes, supervisiones, calificaciones) se queda en el turno original; las calificaciones siguen contando.
- Códigos de error: `REASON_REQUIRED`, `INVALID_TARGET`, `ASSIGNMENT_NOT_FOUND`, `SAME_SHIFT`, `FORBIDDEN`, `NEW_SHIFT_INVALID`, `NEW_SHIFT_INCOMPLETE`, `REQUIRED_STAFF_RANGE`, `SHIFT_DATE_TAKEN`, `SHIFT_NOT_FOUND`, `SHIFT_CANCELLED`, `EMPLOYEE_NOT_ACTIVE`, `ALREADY_ASSIGNED`, `SHIFT_FULL`, `ON_LEAVE`, `ASSIGNMENT_OVERLAP`, `AT_OUT_OF_RANGE`, `INVALID_TIME_RANGE`, `CLIENT_NOT_ACTIVE`, `SITE_NOT_ACTIVE`, `CANCEL_REASON_REQUIRED`, `SHIFT_COMPLETED`, `INVALID_MOVES`, `DUPLICATE_MOVE`.

### Auditoría de asignaciones quitadas (D-03)

Se revisaron todas las vistas y funciones que leen `assignments` y ahora una asignación quitada (`removed_at`) no suma en ningún cálculo nuevo. Cambiaron:

- `v_assignments_board`: la quitada devuelve `worked_minutes = 0`, `minutes_late` y `minutes_early_leave` nulos y `has_outside_geo = false`; sigue exponiendo `removed_at` para que la pantalla la rotule.
- `client_service_summary`: `done_shifts` exige `removed_at is null` en el `exists` de fichajes.
- `set_assignment_notes`: rechaza una asignación quitada.
- `app.supervised_assignment_ids`: agrega `removed_at is null`.

Revisadas sin cambios (ya filtraban `removed_at`): `my_services_base`, `v_my_day`, `v_my_history`, `v_presence_today`, `v_supervisions_admin`, `v_my_supervisions`, `v_shifts_board`, `app.my_assignment_ids`, `app.auto_close_assignments`, `clients_worked_minutes`, `get_supervisor_shifts`, `supervisor_shifts_between`, `record_check_in`, `record_check_out`, `close_assignment`, `notify_*`, `admin_record_attendance`, `app.overlap_conflict`, `complete_shift_if_done`. Sin tocar a propósito, porque la historia debe conservarse: `shift_history`, `od_*`, los bloqueos de borrado, `update_shift_time` y `service_changes_run` (cuentan fichajes de quitadas), `correct_attendance_time`, `override_geo_validation`, `get_attendance_location`, `v_employee_ratings` y las políticas RLS de `assignments`.

### Series de eventos de la Agenda (OT-02)

- Tabla `agenda_series` (RLS habilitada sin políticas y `revoke all`: solo se toca por RPC): `owner_id`, `mode` (`weekly` o `days`), `starts_on`, `ends_on` (nulo = sin fin, solo `weekly`), `weekdays`, `weeks_of_month`, `custom_dates`, `include_holidays`, `template jsonb`, colores, `share_with`, `generated_until` y trazas.
- `agenda_items.series_id` (FK `on delete set null`, índice `agenda_items_series_day_idx`). `v_agenda_items` y `get_agenda_month` se recrearon para traer `series_id`.
- RPC (owner o admin): `preview_agenda_series(p_mode, p_start, p_end, p_weekdays, p_weeks_of_month, p_dates, p_include_holidays)`, `create_agenda_series(p_mode, p_start, p_end, p_weekdays, p_weeks_of_month, p_dates, p_include_holidays, p_fields, p_border_color, p_fill_color, p_from_item_id, p_share_with)`, `update_agenda_series_from(p_item_id, p_fields, p_border_color, p_fill_color)`, `delete_agenda_series_from(p_item_id)`, `get_agenda_series(p_series_id)`. «Solo este» usa `save_agenda_item` y `delete_agenda_item` de siempre.
- Topes: 400 fechas por serie, 100 días sueltos, 24 meses con fin; una serie sin fin carga 12 meses y la tarea diaria `extend-agenda-series` (pg_cron, `20 6 * * *` UTC, tolerante si no hay `pg_cron`) llama a `app.extend_agenda_series(p_today)`: idempotente, solo agrega fechas posteriores a `generated_until`, no recrea las borradas ni extiende series cortadas, y saltea al autor inactivo.
- Editar o borrar «este y los siguientes» toca solo las repeticiones pendientes; las resueltas o canceladas quedan. Borrar corta la serie con `ends_on` y la elimina si queda vacía. Los destinatarios del evento se heredan.
- Códigos: `INVALID_SERIES_MODE`, `INVALID_DATES`, `INVALID_DATE`, `INVALID_WEEKDAYS`, `INVALID_WEEKS_OF_MONTH`, `SERIES_RANGE_INVALID`, `SERIES_RANGE_TOO_LONG`, `SERIES_TOO_MANY`, `SERIES_EMPTY`, `INVALID_COLOR`, `EMPTY_AGENDA_ITEM`, `AGENDA_ITEM_NOT_FOUND`, `AGENDA_ITEM_ALREADY_REPEATED`, `INVALID_AGENDA_KIND`, `FORBIDDEN`, `AGENDA_NOT_IN_SERIES`, `AGENDA_SHARE_INVALID_RECIPIENT`, `AGENDA_SERIES_NOT_FOUND`.

### Empleados para el coordinador (OT-05)

- `app.coordinator_visible_employee(uuid)`: empleado activo con rol `employee` o `supervisor` y sin rol de owner ni admin.
- `get_coordinator_employees()` (rol `supervisor`) devuelve `profile_id`, `first_name`, `last_name`, `employee_number`, `avatar_path`, `is_coordinator`, ordenado por legajo. Sin DNI, teléfono ni domicilio.
- `get_coordinator_employee_calendar(p_employee_id, p_from, p_to) returns jsonb` con `employee`, `assignments` (sin quitadas ni de turnos cancelados, con horario efectivo, cliente, color y sede) y `leaves` (con el motivo). Errores: `INVALID_DATE_RANGE`, `DATE_RANGE_TOO_LONG` (más de 62 días), `EMPLOYEE_NOT_FOUND`, `FORBIDDEN`.
- No se abrió ninguna política RLS: el coordinador sigue sin leer `employees`, `employee_leaves`, turnos ajenos ni asignaciones ajenas (lo prueba `0100_p45_coordinador_empleados`).
- Fotos: `avatars_select_own_or_admin` (0030) no deja al coordinador listar fotos ajenas, así que 0100 suma la política `avatars_select_coordinator` (`select` en `storage.objects`, solo bucket `avatars`, `to authenticated`): `(select app.has_role('supervisor'))` y `app.coordinator_can_see_avatar_folder((storage.foldername(name))[1])`. Esa función auxiliar (`security definer`, con `execute` para `authenticated`) exige el rol supervisor, valida con regex que la carpeta sea un uuid (una carpeta que no lo es da `false` sin error) y recién ahí consulta `coordinator_visible_employee`, que sigue sin grant. Dueños, administradores y bajas siguen sin ser visibles (salvo la propia foto); no hay políticas de escritura nuevas.
