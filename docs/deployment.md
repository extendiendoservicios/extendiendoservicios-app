# Despliegue

Fuente: `03_Plan_Maestro_Tecnico.md` secciones 3.6 (dominios y cabeceras), 3.7
(CI/CD) y 16 (Deployment) del Plan Maestro (`Docs/Plan_Maestro/`, fuera de
este repo); ADR-013, ADR-014, ADR-015, ADR-016, ADR-017, ADR-018, ADR-020,
ADR-021. Este archivo se actualiza en el mismo PR que cambie algo de lo que
describe (primera versión: INFRA-015, INFRA-016, INFRA-017, INFRA-021,
INFRA-022, F3; ampliado en P03.4: INFRA-012, INFRA-018, INFRA-020,
`public/_headers`; puesto al día en P03.7 tras P03.5/P03.6: los tres
interruptores activos, `dev.`/`app.` publicando de verdad, primer respaldo
real, GitHub Pages desactivado, y `restore-test.yml`, INFRA-024; corregida
y validada el 23 sep 2026 en `fix/TEST-024-restore-sequence` la secuencia
de restauración de `scripts/restore-from-r2.sh` (sección 6.3); ampliada el
23 sep 2026 en `ci/TEST-004-deno` con los tests Deno de las Edge Functions
dentro de `ci.yml` (cierre de TEST-004, sección 2); revisada y ampliada el
3 oct 2026 en `test/TEST-024-restauracion` la restauración de prueba
(sección 6.3, TEST-024)).

## 1. Los siete workflows

`.github/workflows/` tiene los cinco workflows de `03` sección 3.7 más
`restore-test.yml` (TEST-024, agregado en P03.7, ver sección 6.3) y
`e2e-app-dev.yml` (TEST-021, F18, ver sección 14).

| Workflow                | Dispara                                                                                                                                                            | Qué hace                                                                                                                                                          | Estado                                                                                                                                                                                                                                                                      |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                | Pull Request a `develop` o `main`                                                                                                                                  | Instala, lintea, tipa, formatea, testea, construye y corre e2e (chromium)                                                                                         | Activo desde P03.3; verificación obligatoria de `develop` y `main` desde P03.6                                                                                                                                                                                              |
| `deploy-staging.yml`    | Push a `develop`, o `workflow_dispatch`                                                                                                                            | Migra `App_dev`, construye con variables de staging, publica en Pages, smoke test                                                                                 | Activo desde P03.6 (`STAGING_DEPLOY_ENABLED=true`); primera corrida real verificada                                                                                                                                                                                         |
| `deploy-production.yml` | Push a `main`                                                                                                                                                      | Volcado a R2, migra `App`, construye con variables de producción, publica, smoke test                                                                             | Activo desde P03.6 (`PRODUCTION_DEPLOY_ENABLED=true`), con aprobación de Mike en `production`                                                                                                                                                                               |
| `backup.yml`            | Cron diario 03:00 Argentina (06:00 UTC), o `workflow_dispatch`                                                                                                     | `pg_dump` cifrado de `App` a R2, retención 30 diarios / 12 mensuales (ADR-015)                                                                                    | Activo desde P03.7 (`BACKUP_ENABLED=true`); primer respaldo real verificado (sección 6.2)                                                                                                                                                                                   |
| `keepalive.yml`         | Cron semanal (lunes 12:00 UTC), o `workflow_dispatch`                                                                                                              | Consulta trivial a `App_dev` para evitar la pausa por inactividad (ADR-014)                                                                                       | Activo desde P03.2 (INFRA-019); disparado a mano y verificado en P03.6                                                                                                                                                                                                      |
| `restore-test.yml`      | Solo `workflow_dispatch`, con confirmación explícita                                                                                                               | Restaura un respaldo de R2 en `App_dev` (`public` + usuarios de `auth`), verifica y borra todo antes de terminar (TEST-024)                                       | Escrito en P03.7, secuencia validada en Docker el 23 sep 2026 y revisada contra las 29 migraciones y ensayada de nuevo en Docker el 3 oct 2026 (TEST-024); **la corrida real contra `App_dev` la dispara Mike en una ventana sin e2e**, ver `restore-test.md` (sección 6.3) |
| `e2e-app-dev.yml`       | Cron lunes, miércoles y viernes 04:30 Argentina (07:30 UTC; la matriz de permisos solo los lunes) con el interruptor `E2E_NOCTURNO_ENABLED`, o `workflow_dispatch` | Corre las suites e2e reales contra `App_dev` sobre `develop` (o la rama elegida), con reporte y trazas ante fallas (sección 14)                                   | Escrito en F18; hace falta cargar los cuatro secretos `E2E_*` y que llegue a `main`                                                                                                                                                                                         |
| `evidence-cleanup.yml`  | Cron diario 03:30 Argentina (06:30 UTC) con el interruptor `EVIDENCE_CLEANUP_ENABLED`, o `workflow_dispatch` con el entorno a elegir                               | Llama a la Edge Function `evidence-cleanup` de `App_dev` y de `App`: borra la evidencia vencida del bucket `evidence` (P21.5, `docs/environments.md` sección 5.1) |

Los primeros cinco ya corrieron de verdad contra recursos remotos (staging,
producción, R2 y `App_dev`): detalle y números de corrida en
`12_Registro_de_Progreso.md`. Solo `restore-test.yml` sigue sin correr contra
recursos remotos (sección 6.3): borra y recarga `App_dev`, así que lo dispara
Mike a mano en una ventana en la que nadie lo use (las suites e2e también
escriben ahí). Desde el pase 0.14.0 el archivo ya existe en `main` y el botón
"Run workflow" está disponible (sección 13); la guía clic por clic es
[`restore-test.md`](restore-test.md).

## 2. `ci.yml` (INFRA-015)

Un solo job, nombrado **`CI`** (así aparece en la pestaña Checks de un Pull
Request), para que se lo pueda marcar como verificación obligatoria en la
protección de ramas de `develop` y `main` — hecho en P03.6, ver sección 12.

Pasos, en orden: instalar dependencias (`pnpm install --frozen-lockfile`),
`pnpm lint`, `pnpm typecheck`, `pnpm format:check`, `pnpm test` (Vitest),
los tests Deno de las Edge Functions (ver más abajo), `pnpm build`, y por
último Playwright con **solo el proyecto `chromium`** contra el propio
build local (`pnpm preview`, que `playwright.config.ts` levanta solo). Los
navegadores de Playwright se instalan en el runner en cada corrida
(`playwright install --with-deps chromium`): no están cacheados ni
preinstalados.

**Tests Deno de las Edge Functions (TEST-004, P07.6).** `supabase/functions/**`
corre en Deno, no en el proyecto de Vite (está excluido de `vitest.config.ts`
y de `eslint.config.js`, ver `supabase/functions/README.md`), así que sus
`*.test.ts` no los levanta `pnpm test`: `ci.yml` los corre aparte, con un
paso previo (`Detectar si hay tests Deno en supabase/functions/`) que busca
cualquier `*.test.ts` bajo esa carpeta con `find` — genérico a propósito,
para que alcance también a funciones futuras sin tocar el workflow. Si
encuentra alguno:

1. Instala Deno 2 con la acción `denoland/setup-deno@v2`, fijando
   `deno-version: '2.2.4'` — la misma versión que `denoland/deno:2.2.4` que
   ya se venía usando a mano con Docker en P07.1/P07.5, y coincide con
   `deno_version = 2` de `supabase/config.toml`.
2. Corre `deno test --allow-env --allow-net $(find supabase/functions -name
'*.test.ts')`. Permisos mínimos, verificados en local: `--allow-env`
   porque los tests fijan variables con `Deno.env.set`; `--allow-net` porque
   el propio `index.ts` de la función llama a `Deno.serve` al importarse (abre
   un socket) y sin el permiso el runner corta antes de llegar a correr un
   solo test, con `NotCapable`. Ninguno de los dos permisos habilita tráfico
   de red saliente real en los escenarios que cubren estos tests: todos
   cortan antes de llamar a la Admin API o a PostgREST (CORS, falta de
   `Authorization`, método) o usan un cliente de Supabase simulado
   (`supabase/functions/README.md`).
3. Si no encuentra ningún `*.test.ts` (hoy no puede pasar: ya existe
   `supabase/functions/admin-users/index.test.ts`), el paso condicionado deja
   un mensaje en el log y no ejecuta nada, mismo patrón que `db:types`/pgTAP
   más abajo.

Si algún test Deno falla, el paso (y por lo tanto todo el job `CI`) falla —
verificado a propósito rompiendo una aserción del archivo de tests y
confirmando el corte, después revertido (reporte de la tarea
`ci/TEST-004-deno`).

`deno.lock` (raíz del repo) no se toca en este paso ni en ningún otro de
`ci.yml`: `deno test` sin `--frozen` puede reescribirlo si detecta que el
`package.json` de la raíz tiene una dependencia que el lock todavía no
conoce (Deno trata el `package.json` de un proyecto Node como un
"workspace" para resolver `npm:`/`jsr:`, aunque no haya `deno.json`) — un
efecto que no persiste en CI (cada corrida usa un checkout nuevo) pero que
sí se puede ver corriendo el comando en una copia local. Al momento de este
encargo, `deno.lock` ya estaba desactualizado respecto de `package.json`
(le faltaba `npm:@tanstack/react-query`, agregado en otra tarea sin
regenerar `deno.lock`) — no se corrigió acá por no ser parte del alcance de
TEST-004; ver el reporte de la tarea para la pregunta a Mike.

**Jobs y pgTAP condicionado (P22, 14 oct 2026):** `ci.yml` tiene tres jobs. `calidad` hace todo lo de esta sección salvo pgTAP. `pgtap` corre en paralelo, solo si el PR toca `supabase/migrations/`, `supabase/tests/`, `scripts/db-test.sh` o el propio `ci.yml`, o si va a `main`; lo decide el job `cambios` con `git diff` contra la base del PR. Tiene `timeout-minutes: 40` y la concurrencia `pgtap-app-dev`, para que dos PR no lo corran a la vez contra `App_dev`. `ci` (nombre «CI», la verificación obligatoria) solo junta los resultados: falla si falla `calidad`, o si `pgtap` debía correr y no terminó bien. Un PR de pantallas pasa de ~20 a ~8 min.

**pgTAP en 3 tandas en paralelo (30 oct 2026):** el job `pgtap` sigue corriendo `pnpm db:test`, pero `scripts/db-test.sh` ya no ejecuta los archivos de `supabase/tests/` de a uno (~24 min): los reparte en 3 tandas balanceadas por duración (los 10 archivos más lentos tienen un peso fijo en el script; el resto, 14 s; un archivo nuevo cae solo en la tanda menos cargada) y lanza 3 `supabase test db` a la vez dentro del mismo job (procesos en segundo plano y `wait`). Cada tanda deja su salida en un archivo temporal que se imprime entero, con el título «Tanda n/3», cuando todas terminaron; el job falla si falla cualquiera. La concurrencia `pgtap-app-dev` se mantiene: dos PR siguen sin correr pgTAP a la vez contra `App_dev`. Las tandas solo funcionan con `--db-url` (CI): en local, con `--linked`, la CLI regenera la contraseña del rol temporal `cli_login_postgres` en cada proceso y tres corridas a la vez se invalidan entre sí (y el pooler las frena con `ECIRCUITBREAKER`), así que local corre en una sola tanda (el comportamiento anterior). `DB_TEST_TANDAS=2` baja la cantidad de tandas en CI si el pooler rechazara conexiones. Para correr archivos sueltos, `pnpm db:test supabase/tests/xxxx.test.sql` (sin tandas). Como los archivos corren a la vez contra la misma base, no pueden repetir claves únicas ni el nombre de su esquema auxiliar (`tests_<NNNN>`); la regla y el control previo del script están en `supabase/tests/README.md`. `timeout-minutes: 40` queda como tope.

Limitación conocida: `db:types` sigue en `calidad` y compara contra `App_dev`. Si se aplica en `App_dev` una migración que la rama todavía no trae, el PR falla en ese paso hasta sumarla.

**Condicionados, no eliminados:** `db:types --check` (genera
`src/lib/database.types.ts` desde `App_dev` y falla si difiere de lo
commiteado, DB-021) y `pnpm db:test` (pgTAP, DB-022) están escritos en el
workflow pero se saltean mientras no exista al menos un archivo `.sql` en
`supabase/migrations/` o en `supabase/tests/` respectivamente (hoy ninguna
de las dos carpetas tiene uno: son placeholders con solo un `README.md`).
Un paso previo (`Detectar si ya hay migraciones o tests de base`) revisa
ambas carpetas y expone el resultado; los pasos reales (y sus explicaciones
alternativas, que sí corren y dejan un mensaje en el log) usan ese
resultado en su `if:`. No hace falta tocar `ci.yml` cuando F4 agregue el
primer archivo: se activan solos.

## 3. Interruptores de despliegue (INFRA-016, INFRA-017, INFRA-018)

`deploy-staging.yml`, `deploy-production.yml` y `backup.yml` dependen de
secretos y, los dos primeros, de la protección de ramas y el `environment`
de producción. Para que fusionar en `develop` no fallara por falta de
secretos ni publicara nada antes de tiempo mientras eso no estaba listo,
cada workflow entero queda detrás de una **variable de repositorio** de
GitHub (`vars`, no `secrets`: no es información sensible, así se puede leer
en el `if:` del job sin gastar un secreto):

- `STAGING_DEPLOY_ENABLED` para `deploy-staging.yml`.
- `PRODUCTION_DEPLOY_ENABLED` para `deploy-production.yml`.
- `BACKUP_ENABLED` para `backup.yml`.

El job entero (`if: vars.STAGING_DEPLOY_ENABLED == 'true'`, etc.) no corre si
la variable no existe o vale cualquier cosa distinta de la cadena exacta
`"true"` — un push a `develop`/`main`, o el disparo diario del cron, sigue
activando el workflow, pero el run queda marcado como "skipped", sin gastar
minutos de runner ni intentar nada.

**Estado actual: los tres en `true`.** Mike cargó los secretos en P03.5 y
activó `STAGING_DEPLOY_ENABLED`/`PRODUCTION_DEPLOY_ENABLED` en P03.6 (primer
despliegue verificado en `dev.`/`app.`) y `BACKUP_ENABLED` en P03.7 (primer
respaldo verificado, sección 6.2). El comando que los activó, como
referencia:

```bash
gh variable set STAGING_DEPLOY_ENABLED --body true --repo extendiendoservicios/extendiendoservicios-app
gh variable set PRODUCTION_DEPLOY_ENABLED --body true --repo extendiendoservicios/extendiendoservicios-app
gh variable set BACKUP_ENABLED --body true --repo extendiendoservicios/extendiendoservicios-app
```

Para volver a apagar uno sin borrar el workflow: `gh variable set ... --body false`, o borrar
la variable con `gh variable delete`.

## 4. Aprobación manual de producción

`deploy-production.yml` corre bajo `environment: production` (declarado en
el YAML, como pide INFRA-017). **Ya existe** en GitHub con
`extendiendoservicios` como revisor obligatorio (creado por el orquestador
con OK de Mike antes de P03.5, verificado por API): un push a `main` con
`PRODUCTION_DEPLOY_ENABLED=true` queda esperando esa aprobación antes de
tocar nada. Se verificó en la práctica en P03.6 (PR #10 `develop → main`):
el job quedó en espera hasta que Mike aprobó, y recién ahí migró, construyó,
publicó y corrió el smoke test.

`backup.yml` corre diariamente por cron y **no** usa `environment:
production` (correr bajo ese environment exigiría que Mike apruebe a mano
cada corrida diaria del respaldo, lo que rompería la automatización) — sus
secretos son de repositorio, no de `environment` (sección 11).

## 5. Migraciones, Edge Function y el volcado previo a producción

Igual que en `ci.yml`, `supabase db push` y `supabase functions deploy
admin-users` están escritos en ambos workflows de despliegue pero
condicionados a que ya existan migraciones (F4) o la función (F7) — hoy
ninguna de las dos existe, así que ambos pasos se saltean con un mensaje
explicativo en el log, en cada uno de los dos workflows.

`deploy-production.yml` además exige, **antes** de tocar `App`, un volcado a
R2 (ADR-015: nunca migrar producción sin un respaldo fresco). Ese paso
invoca `scripts/backup-to-r2.sh` (sección 6): si hay migraciones que aplicar
y el script no existe o perdió el bit ejecutable, **el workflow falla ahí a
propósito** en vez de seguir con `db push` sin respaldo — no es un paso
"opcional" como los de arriba, que se saltean en silencio mientras no haya
nada que migrar todavía.

## 6. Respaldos a R2 y restauración (INFRA-018, INFRA-020, ADR-015)

### 6.1 `scripts/backup-to-r2.sh`

Lo reutilizan dos workflows: `backup.yml` (cron diario) y el paso "Volcado
previo de `App` a R2" de `deploy-production.yml` (sección 5). Qué hace, en
orden:

1. Verifica que estén las seis variables de entorno que necesita (abajo);
   si falta alguna, falla enseguida con un mensaje que dice cuál, sin
   imprimir ningún valor.
2. Se asegura de tener un **cliente de PostgreSQL 17** (`scripts/lib/dependencias-ci.sh`,
   función `asegurar_pg17`): los proyectos de Supabase corren Postgres 17.6
   y un `pg_dump`/`pg_restore` más viejo no puede volcar ni restaurar ese
   formato. Ubuntu (el runner de GitHub) no siempre trae la versión 17 por
   defecto; si no la encuentra en el `PATH` la instala desde el repositorio
   oficial de PostgreSQL (PGDG), nunca desde un paquete de terceros.
3. `pg_dump --format=custom --no-owner --no-privileges` de `App`
   (`SUPABASE_DB_URL_PROD`, Session pooler) a un archivo temporal.
4. Cifra ese archivo con `gpg --symmetric --cipher-algo AES256` usando
   `BACKUP_PASSPHRASE`, y borra el volcado sin cifrar del disco. **El
   volcado sin cifrar nunca se sube**: solo existe unos segundos en un
   directorio temporal que un `trap` borra al salir, pase lo que pase.
5. Sube el archivo cifrado a R2 por su API S3 (`aws s3 cp`, con
   `asegurar_aws_cli` instalando la AWS CLI si hace falta), con el nombre y
   el prefijo de retención que corresponda.

Variables de entorno (ninguna se imprime en ningún momento):
`SUPABASE_DB_URL_PROD`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`,
`R2_BUCKET`, `CLOUDFLARE_ACCOUNT_ID`, `BACKUP_PASSPHRASE`.

**Nombre y prefijo de retención:** `diarios/App_<fecha_hora_argentina>.dump.gpg`
todos los días salvo el 1º de cada mes, que va a
`mensuales/App_<fecha_hora_argentina>.dump.gpg`. La **retención la aplica el
propio bucket `es-backups`** con sus reglas de ciclo de vida (INFRA-020, ya
creadas): `retencion-diaria` expira los objetos de `diarios/` a los 30 días,
`retencion-mensual` expira los de `mensuales/` a los 370 días (~12 meses).
El script no borra nada.

### 6.2 `backup.yml`

Cron diario `0 6 * * *` (06:00 UTC = 03:00 Argentina, UTC-3 todo el año, sin
horario de verano — ADR-019) más `workflow_dispatch` para correrlo a mano.
Detrás de `vars.BACKUP_ENABLED == 'true'` (sección 3). Si el volcado, el
cifrado o la subida fallan, el job falla sin reintento: eso es lo que
dispara el correo de alerta de GitHub Actions a quien tenga notificaciones
activadas para el repositorio (mismo criterio que `keepalive.yml`; a quién
le llega exactamente ese correo cuando el workflow es por `schedule`, y la
guía clic por clic para activarlo: `docs/environments.md` sección 7,
INFRA-024).

**Primer respaldo real (P03.7, 19 sep 2026):** con `BACKUP_ENABLED=true`, el
orquestador disparó `backup.yml` a mano desde `main` (`workflow_dispatch`,
run `35424708501`) con el OK de Mike. Resultado: éxito, objeto
`diarios/App_20260919_024332.dump.gpg` en `es-backups`, 46.702 bytes,
verificado por el orquestador con `wrangler` (existencia y tamaño del
objeto, cuenta `extserviciosapp@gmail.com`). Desde entonces corre solo,
todos los días a las 06:00 UTC.

### 6.3 Restauración de prueba (`scripts/restore-from-r2.sh`, `restore-test.yml`, TEST-024)

> **Corrección validada, en dos rondas (23 sep 2026, `fix/TEST-024-restore-sequence`).** La
> versión anterior de esta sección describía dos defectos conocidos y una traba en
> `restore-test.yml` mientras no se corrigieran. Primera ronda: los dos se corrigieron, se
> validaron de punta a punta contra un Postgres 17 local en Docker (con las 19 migraciones reales
> aplicadas, datos de prueba y un volcado generado con los mismos comandos que `backup-to-r2.sh`)
> y aparecieron además dos defectos más de `pg_restore` en PostgreSQL 17.11 que no estaban
> documentados. Resumen de los cuatro:
>
> 1. **Recrear la estructura era innecesario y arriesgado.** La versión anterior recreaba
>    `public` desde cero (`DROP TABLE` + `CREATE TABLE`, pre-data/post-data). Eso fallaba por
>    claves foráneas y políticas RLS de post-data que el `--clean` de pre-data no toca, y al
>    intentar arreglarlo borrando esas claves/políticas antes apareció un problema más de fondo:
>    `DROP TABLE ... CASCADE` puede llevarse puesta una función de OTRO esquema si depende del
>    tipo fila de la tabla (por ejemplo, `app.log_security_event` devuelve `public.security_events`).
>    Solución adoptada: **no recrear la estructura en absoluto.** El paso 0 (más abajo) ya
>    garantiza que `App_dev` tiene exactamente las mismas migraciones que el volcado, así que la
>    estructura es idéntica en los dos lados — alcanza con reemplazar los datos.
> 2. **`--no-privileges` habría dejado un ACL más abierto que el de las migraciones.** Con la
>    estructura recreada, las tablas nuevas heredaban el ACL por defecto de Supabase (más amplio
>    que `0017_grants.sql`). Al no recrear nunca la estructura (punto 1), este defecto desaparece
>    solo: ningún `GRANT`, `REVOKE` ni política se toca jamás durante la restauración — quedan
>    exactamente como los dejaron las migraciones, siempre. Verificado comparando, permiso por
>    permiso y tabla por tabla, el estado de `App_dev` antes y después de una restauración de
>    prueba: idéntico (y también idéntico al de una base recién migrada, sin restaurar nada).
> 3. **`pg_restore -t esquema.tabla` no matchea nada en PostgreSQL 17.11** (el cliente que instala
>    `asegurar_pg17`): la restauración de `auth.users`/`auth.identities` con `-t auth.users`
>    terminaba sin error pero sin restaurar una sola fila (confirmado también con
>    `public.clients`: `--table=esquema.tabla` no encuentra nada, `--table=tabla` sí). Corregido
>    usando `-n <esquema> -t <tabla>` (dos argumentos separados).
> 4. **`pg_restore --data-only -t <tabla>` sin `--dbname` ni `--file` ahora corta con error**
>    ("one of -d/--dbname and -f/--file must be specified") en vez de imprimir a la salida
>    estándar como antes: el paso 0 (lee las migraciones del volcado sin tocar ninguna base)
>    quedaba roto por esto. Corregido agregando `-f -`.
>
> La primera ronda resolvía el orden de carga entre tablas con
> `alter table ... disable trigger all` en todas las tablas de `public` (permiso, se creyó, de
> dueño de tabla). **Segunda ronda, revisión del orquestador:** eso tenía un defecto bloqueante.
> `disable trigger all` deshabilita TAMBIÉN los triggers internos de las claves foráneas
> (`RI_ConstraintTrigger_*`), y deshabilitar esos puntualmente exige superusuario, no alcanza con
> ser dueño de la tabla. La validación de la primera ronda no lo detectó porque corrió como
> superusuario de un Postgres vainilla; reproducido por el orquestador en Docker con un rol dueño
> de las tablas sin superusuario (`ERROR: permission denied: "RI_ConstraintTrigger_c_..." is a
system trigger`), y confirmado que en Supabase el rol `postgres` **no** es superusuario
> (`select rolsuper from pg_roles where rolname = 'postgres'` da `false` en `App_dev`) — la
> restauración real habría abortado en ese paso.
>
> **Corrección adoptada:** en vez de deshabilitar triggers tabla por tabla, cada carga de datos
> fija `session_replication_role = replica` en su propia conexión antes de insertar filas. Con
> `replica` activo, ni los triggers de usuario (incluido el que crea la fila de `profiles` al
> insertar en `auth.users`) ni los internos de las claves foráneas se disparan: el orden de carga
> entre tablas deja de importar, sin tocar ningún trigger de ninguna tabla ni recrear nada. Esto
> funciona sin superusuario en Supabase porque la extensión `supautils` (que Supabase instala en
> todos sus proyectos) mantiene su propia lista de parámetros que roles no-superusuario sí pueden
> fijar (`supautils.privileged_role_allowed_configs`), y `session_replication_role` para
> `postgres` figura ahí — confirmado por el orquestador en `App_dev`, en una transacción revertida
> (`begin; set local session_replication_role = replica; rollback;`, sin dejar ningún cambio),
> aunque `select has_parameter_privilege('postgres', 'session_replication_role', 'SET')` devuelva
> `false` (esa función solo conoce el mecanismo estándar de PostgreSQL 15+,
> `GRANT SET ON PARAMETER ... TO ...`, no el mecanismo propio de `supautils`). Como el parámetro
> vale por conexión, cada carga arma el `SET` junto con el SQL que genera `pg_restore -f -` y
> manda todo por la misma tubería a un único `psql --single-transaction` — nunca `PGOPTIONS`,
> porque el Session pooler de Supabase puede no reenviar opciones de arranque al servidor real, y
> `supautils` valida el permiso en el momento del `SET` explícito dentro de la sesión, no en el
> arranque de la conexión. Con `replica` ya no hace falta el paso que vaciaba `public` por segunda
> vez (el trigger que crea `profiles` tampoco se dispara), así que la secuencia quedó con un paso
> menos. Validado de nuevo en Docker, esta vez con roles sin superusuario en `public` y en `auth`
> (`auth.users` con dueño distinto de `postgres`, igual que en Supabase). Detalle completo, con
> los números de las dos rondas de validación, en el reporte de la tarea
> `fix/TEST-024-restore-sequence`.

**Estado (3 oct 2026, TEST-024, P18.5).** La restauración de prueba se revisó contra
el estado actual (29 migraciones, la Edge Function `admin-users`, los buckets de Storage, el
hook de Auth y `jwt_expiry = 900`), se amplió la verificación y se ensayó de punta a punta en
Docker con un Supabase local propio. **La guía para correrla, con el acta y la recuperación de
`App_dev`, está en [`restore-test.md`](restore-test.md)**; esta sección es el diseño. Lo nuevo:

- **El volcado se inspecciona antes de tocar nada**: tiene que traer los usuarios, las
  migraciones, el hook de Auth, los triggers de `auth.users` y `auth.sessions`, los buckets y las
  seis políticas de Storage, y las mismas políticas RLS de `public` que `App_dev`.
- **Las columnas de `auth.users`/`auth.identities` del volcado tienen que existir en `App_dev`**
  (Supabase actualiza Auth por proyecto; si difieren, la carga fallaría a mitad de camino).
- **Estructura y permisos con comprobaciones, no con la suposición**
  (`scripts/lib/verificar-estructura.sql`): RLS en todas las tablas, `anon` solo con `select`
  sobre `v_public_branding`, `authenticated` sin `TRUNCATE`/`TRIGGER`/`REFERENCES` (el `GRANT ALL`
  por defecto de Supabase), las diez tablas "RPC" sin escritura directa, privilegios por defecto,
  `search_path` fijo en las funciones `security definer`, hook y triggers de `auth`, buckets y
  políticas de Storage. Se corre antes y después, más una **huella** de todos los permisos
  (`scripts/lib/huella-permisos.sql`) que tiene que ser idéntica.
- **Filas de cada tabla contra el volcado**, no solo la cantidad de tablas.
- **Claves foráneas sin huérfanas y sesión simulada** (`scripts/lib/verificar-datos.sql`): con
  `session_replication_role = replica` Postgres no comprueba las claves foráneas al cargar, así
  que se comprueban después; y una persona dueña o administradora, con el token que arma el hook
  de Auth real, tiene que ver con RLS las mismas filas que ve el dueño de las tablas. Si el
  respaldo no tiene usuarios (hoy, `App` no tiene), queda `OMITIDA`.
- **Resumen con tiempos** en la salida y en la pestaña **Summary** de la corrida de GitHub: es el
  insumo del acta.
- **Modo `--archivo <ruta>`** para restaurar un volcado local (ensayos y restauraciones a mano), y
  **`scripts/recuperar-app-dev.ts`** para dejar `App_dev` utilizable después.
- **`main` ya tiene el workflow** (pase 0.14.0): el botón "Run workflow" existe; la versión que
  corre es la de la rama que se elija en el desplegable.
- **Condición de uso: `App_dev` y `App` con las mismas migraciones** (paso 0b). Como `App_dev`
  recibe cada migración al fusionar en `develop` y `App` recién en el pase a `main`, conviene
  correrla justo después de un pase.

Las secciones siguientes conservan la historia de las decisiones y de los defectos corregidos.

**Decisión de Mike:** la restauración de prueba es un workflow de GitHub
(así los secretos de R2/Supabase nunca salen de Actions). Se escribió y validó en P03.7 con
`App` todavía sin tablas y se corre recién cuando hay algo real que restaurar (F18, y otra vez
antes de F20 con la carga inicial). Para dispararlo hace falta que el archivo exista en `main`
(sección 13): desde el pase 0.14.0 ya está.

**Solo `App_dev`.** Ni el workflow ni el script leen `SUPABASE_DB_URL_PROD`
en ningún lado: estructuralmente no pueden apuntar a `App` (producción) ni
por accidente ni por una variable mal cargada. Restaurar producción es un
procedimiento manual y excepcional aparte, para `docs/runbook-produccion.md`
(F20, todavía no existe).

**Decisiones de Mike (19 sep 2026, corrección de P03.7):**

1. **Se restaura `App_dev` con usuarios reales de producción.** No solo el
   esquema `public`: también `auth.users` y `auth.identities` (lo mínimo
   para que las referencias de `public` hacia `auth.users` cierren, por
   ejemplo si `public.profiles.id` termina con una clave foránea hacia
   `auth.users(id)` — el patrón habitual de Supabase,
   `04_Modelo_de_Datos.md` sección 2.1: "= `auth.users.id`"). Motivo: sin
   los usuarios reales, esas filas de `public` quedarían huérfanas y la
   prueba no sería representativa. Mike aceptó que datos personales y
   hashes de contraseña de producción pasen por `App_dev` durante la
   prueba.
2. **La prueba limpia lo que restauró antes de terminar, siempre.**
   `App_dev` tiene que quedar sin los datos reales apenas termina la
   prueba, corra lo que corra durante la restauración: `dev.` sirve desde
   `App_dev`, así que mientras los usuarios restaurados sigan ahí,
   cualquier empleado real podría iniciar sesión en staging con su
   contraseña de producción, y los emails de Auth de `App_dev` podrían
   llegarle a gente real. **Mientras dura la prueba (unos minutos),
   `dev.` no es un entorno seguro.**

**Alcance en `public`:** todas las tablas, vistas, funciones, índices y
datos que crean las migraciones propias. **No se toca la estructura de
`auth`** (ni `storage` ni `extensions`): nunca se hace `DROP` ni `ALTER`
sobre `auth.users`/`auth.identities`, tablas que administra Supabase
(`supabase_auth_admin` es su dueño, no el rol de conexión) — solo se
reemplazan sus filas (`DELETE` + `INSERT` vía `pg_restore --data-only`). El
`pg_dump` de `backup.yml` sigue siendo completo (todos los esquemas): el
recorte es solo al restaurar.

**Secuencia** (validada de punta a punta, ver el recuadro de arriba y el ensayo del 3 oct 2026 en
[`restore-test.md`](restore-test.md) sección 11; el detalle completo está en los comentarios de
`scripts/restore-from-r2.sh`):

0. Comprobaciones previas, **antes de tocar nada** (si alguna falla, `App_dev` queda intacto):
   a. el volcado es un respaldo completo (usuarios, migraciones, hook, triggers de `auth`,
   buckets, políticas de Storage y de `public`); b. `App_dev` tiene las mismas migraciones
   aplicadas que el volcado (`supabase_migrations.schema_migrations`, la tabla de control de la
   CLI) — esto es lo que garantiza que la ESTRUCTURA de `public` es idéntica en los dos lados y
   que el resto de la secuencia no tenga que recrear nada; c. las columnas de `auth.users` y
   `auth.identities` del volcado existen en `App_dev`; d. la estructura y los permisos de
   `App_dev` son los esperados, y se toma la huella de permisos.
1. Vacía `public` (`TRUNCATE ... CASCADE`) por si `App_dev` tenía datos de
   antes. `TRUNCATE` no necesita `session_replication_role` ni deshabilitar
   nada: alcanza con ser dueño de la tabla, y `CASCADE` ya se encarga de
   las tablas dependientes.
2. Reemplaza `auth.users`/`auth.identities`, todo en **una única conexión**:
   borra lo que haya (primero `identities`, después `users`) **antes** de
   fijar `session_replication_role = replica`, porque con `replica` activo
   tampoco se disparan los `ON DELETE CASCADE` y quedarían huérfanas las
   filas de `auth.sessions`, `auth.refresh_tokens`, `auth.mfa_factors` y
   demás (comprobado en Docker el 23 sep 2026); después fija `replica` y
   restaura los datos
   del volcado (`pg_restore --data-only -n auth -t users`/`-t identities`,
   primero `users`, después `identities` — nunca `-t auth.users`, ver el
   recuadro de arriba, defecto 3). Con `replica` activo, el trigger que F4
   agrega sobre `auth.users` (crea la fila de `profiles`, según
   `04_Modelo_de_Datos.md`) **no se dispara** — ya no hace falta un paso
   aparte para limpiar ese efecto secundario.
3. Carga los datos de `public` (`--section=data`), también con
   `session_replication_role = replica` fijado en esa misma conexión: ni
   los triggers de usuario ni los internos de las claves foráneas se
   disparan, así que el orden de carga entre tablas no importa.
4. Verifica, solo cantidades y nombres de objetos (nunca contenido): filas de cada tabla contra el
   volcado, claves foráneas sin huérfanas (`replica` no las comprueba al cargar), estructura y
   permisos otra vez, huella de permisos idéntica a la de antes, y sesión simulada de una persona
   dueña o administradora (hook de Auth y RLS).
5. **Limpieza, siempre** (por un `trap` de bash: corre aunque cualquiera de
   los pasos de arriba falle): vacía `public` y borra los usuarios de auth
   restaurados, y confirma que quedaron vacíos; después imprime el resumen. El workflow además corre
   un paso `if: always()` aparte (`scripts/restore-from-r2.sh
--confirmar-vacio`) como segunda confirmación independiente, visible en
   el log de la corrida. Validado forzando una falla a mitad de camino
   (después del paso 1, y de nuevo el 3 oct 2026 en la carga de `public`): la limpieza dejó
   `App_dev` vacío igual.

Cada paso de la secuencia corre en su propia transacción (`begin`/`commit`
explícito en los bloques de `psql`, incluidos los que arman
`session_replication_role = replica` junto con el SQL que genera
`pg_restore -f -` y los mandan juntos a un único `psql
--single-transaction`): si algo falla a mitad de un paso, ESE paso se
revierte solo. No hay una única transacción global para toda la secuencia
(el paso 3 necesita ver ya confirmados los datos del paso 2, escritos en una
conexión distinta) — la garantía de "nunca dejar nada a medias" la da la
limpieza del paso 5, que corre siempre.

**Por qué cada carga usa su propia conexión.** `session_replication_role`
vale por conexión, no por rol ni de forma global: fijarlo en un `psql`
aparte y restaurar después con un `pg_restore --dbname ...` (que abre OTRA
conexión) no serviría de nada. Por eso los pasos 2 y 3 arman el `SET` más el
SQL que genera `pg_restore -f -` y lo mandan todo por la misma tubería a un
único `psql`, que abre una sola conexión para las dos cosas.

**Ningún dato personal se imprime en ningún log.** La verificación (paso 4)
y la limpieza (paso 5) solo cuentan filas (números) y nombran objetos de la base; nunca hacen
`SELECT *` ni imprimen contenido de ninguna tabla ni de `auth.users`/`auth.identities`. El
resumen de la pestaña Summary tiene la misma regla.

**Permisos del rol `postgres` sobre `auth`: confirmados el 19 sep 2026.** La documentación
pública de Supabase describe a `postgres` como _"the default Postgres role. This has admin
privileges"_ y no dice nada de `INSERT`/`DELETE` sobre `auth.users`/`auth.identities` (en otra
página recomienda no escribir ahí a mano: "may change at any time"). Se comprobó en `App_dev` con
la consulta de abajo, que pide **cada permiso por separado** (`has_table_privilege` con una lista
como `'INSERT, DELETE'` devuelve `true` si el rol tiene CUALQUIERA de los dos, no sirve para
confirmar los dos): los cuatro dieron `true`. El ensayo local del 3 oct 2026, con un `postgres`
sin superusuario como el de Supabase, también pudo borrar y cargar esas tablas.

```sql
select has_table_privilege('postgres', 'auth.users', 'INSERT') as auth_users_insert,
       has_table_privilege('postgres', 'auth.users', 'DELETE') as auth_users_delete,
       has_table_privilege('postgres', 'auth.identities', 'INSERT') as auth_identities_insert,
       has_table_privilege('postgres', 'auth.identities', 'DELETE') as auth_identities_delete;
```

Si algún día alguno diera `false` (Supabase cambió permisos), el paso 2 falla con un error de
permisos claro y la limpieza deja `App_dev` vacío; la alternativa, que no está construida, es
recrear los usuarios con la Auth Admin API en vez de SQL directo.

**Después de la prueba: `App_dev` queda vacío, a propósito.** Ni el seed de prueba que tuviera
antes, ni las cuentas fijas de las suites e2e, ni los datos restaurados sobreviven a una corrida
de `restore-test.yml`. Volver a dejarlo utilizable es un paso aparte, que no hace este workflow
(mezclar "restaurar un respaldo real" con "volver a poner datos ficticios" en el mismo mecanismo
sería confuso y más difícil de auditar): `pnpm db:recuperar-dev`
(`scripts/recuperar-app-dev.ts`) aplica las migraciones que falten, comprueba Auth, crea los
usuarios de prueba, carga `supabase/seed.sql`, corre el setup de las cuentas fijas de P18.1 y
valida cada paso. Paso a paso en [`restore-test.md`](restore-test.md) sección 8.

**Verificación con resultado claro.** Cada comprobación imprime `[OK]`, `[FALLA]` u `[OMITIDA]`
y queda registrada; si alguna da `[FALLA]` el script termina en error (la limpieza corre igual).
Todo vuelve resumido, con los tiempos por etapa, al final de la salida y en la pestaña Summary
de la corrida (`$GITHUB_STEP_SUMMARY`). Los ejemplos del resumen y la plantilla de acta están en
[`restore-test.md`](restore-test.md) sección 9.

Uso (workflow, cuando corresponda dispararlo):

```bash
gh workflow run restore-test.yml --repo extendiendoservicios/extendiendoservicios-app \
  -f confirmacion=restaurar-app-dev
# Opcional: -f objeto_r2=diarios/App_20260101_030000.dump.gpg (si no se indica, usa el más
# reciente de diarios/)
```

Uso (a mano, para una restauración manual fuera del workflow):

```bash
# 1. Listar los respaldos disponibles en el bucket (más recientes primero)
R2_ACCESS_KEY_ID=<...> R2_SECRET_ACCESS_KEY=<...> R2_BUCKET=es-backups \
  CLOUDFLARE_ACCOUNT_ID=<...> \
  scripts/restore-from-r2.sh --listar

# 2. Restaurar uno elegido (pide confirmación interactiva además del
#    segundo argumento si la terminal es interactiva)
SUPABASE_DB_URL_DEV=<...> R2_ACCESS_KEY_ID=<...> R2_SECRET_ACCESS_KEY=<...> \
  R2_BUCKET=es-backups CLOUDFLARE_ACCOUNT_ID=<...> BACKUP_PASSPHRASE=<...> \
  scripts/restore-from-r2.sh diarios/App_20260101_030000.dump.gpg restaurar-app-dev

# 2b. O, para no elegir la clave a mano, restaurar el más reciente de diarios/
SUPABASE_DB_URL_DEV=<...> R2_ACCESS_KEY_ID=<...> R2_SECRET_ACCESS_KEY=<...> \
  R2_BUCKET=es-backups CLOUDFLARE_ACCOUNT_ID=<...> BACKUP_PASSPHRASE=<...> \
  scripts/restore-from-r2.sh --ultimo restaurar-app-dev

# 2c. O restaurar un volcado local (.dump, o .dump.gpg con BACKUP_PASSPHRASE) sin pasar por R2;
#     es lo que usa scripts/ensayo-restauracion-local.sh
SUPABASE_DB_URL_DEV=<...> scripts/restore-from-r2.sh --archivo ./respaldo.dump restaurar-app-dev

# 3. Confirmar que App_dev quedó vacío (la corrida de arriba ya limpia sola; esto es una
#    segunda confirmación independiente, por ejemplo si algo se cortó antes de la limpieza)
SUPABASE_DB_URL_DEV=<...> scripts/restore-from-r2.sh --confirmar-vacio
```

Las variables son las mismas que documenta `docs/environments.md` sección 4
para `SUPABASE_DB_URL_DEV`, `R2_*` y `BACKUP_PASSPHRASE`: se pegan a mano en
la sesión de quien restaura (nunca en un archivo ni en un commit).

**`BACKUP_PASSPHRASE` es indispensable y no se puede recuperar:** sin la
frase exacta que se usó para cifrar un volcado, ese volcado queda
inservible para siempre (cifrado simétrico, sin puerta trasera). Por eso
`docs/environments.md` sección 4 insiste en guardarla también fuera de
GitHub.

## 7. Cloudflare Pages y R2 (INFRA-012, INFRA-020, ADR-013, ADR-015)

Creados con `wrangler` en la cuenta de Cloudflare `extserviciosapp@gmail.com`
(P03.4; verificado antes con `wrangler whoami`, `03` sección 3.2):

- **Pages** `extendiendoservicios-app` (`wrangler pages project
create extendiendoservicios-app --production-branch=main`): sin proyecto
  de Git conectado a propósito (el build lo hace GitHub Actions, sección 11
  de este documento explica por qué). Dominios personalizados conectados en
  P03.6 (INFRA-013): `dev.extendiendoservicios.com` → rama `develop`
  (`dev` es un `CNAME` a `develop.extendiendoservicios-app.pages.dev`, con
  proxy de Cloudflare) y `app.extendiendoservicios.com` → rama `main`
  (conectado como dominio propio de Pages, con proxy). Los dos migraron
  desde GitHub Pages **sin corte**: se creó el proyecto, se verificó en
  `*.pages.dev`, se cambió el CNAME/dominio y recién después se desactivó
  GitHub Pages (`README.md` conserva el detalle histórico de esa migración
  mientras estuvo vigente, en el control de versiones). GitHub Pages quedó
  desactivado y la rama `gh-pages-legacy` que lo servía, borrada.
- **R2** `es-backups` (`wrangler r2 bucket create es-backups`, clase
  Standard): sin acceso público (`r2 bucket dev-url get` confirma que el
  acceso `r2.dev` está deshabilitado) y sin dominios personalizados. Reglas
  de ciclo de vida ya creadas: `Default Multipart Abort Rule` (aborta cargas
  multiparte incompletas a los 7 días), `retencion-diaria` (expira
  `diarios/` a los 30 días) y `retencion-mensual` (expira `mensuales/` a los
  370 días) — sección 6.1. Primer objeto real desde P03.7 (sección 6.2).

Los dos tienen su token de API cargado desde P03.5 (`docs/environments.md`
sección 4), con permisos mínimos (Pages: solo **Cloudflare Pages · Edit**
sobre la cuenta; R2: **Object Read & Write** acotado al bucket
`es-backups`).

## 8. Rollback (`03` sección 16)

|               | Staging                                                                                                                                                                                        | Producción                                                                                                                                                                       |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Frontend      | Re-desplegar la versión anterior en Cloudflare Pages (cada despliegue queda como una entrada separada en el panel de Pages; `wrangler pages deployment list` / el botón "Rollback" del panel). | Igual que en staging.                                                                                                                                                            |
| Base de datos | Migración correctiva nueva (nunca se edita una migración ya aplicada, `03` sección 3.5).                                                                                                       | Igual, más — solo si una migración dañó datos — restaurar el volcado más reciente de R2 a `App`. Procedimiento detallado: `docs/runbook-produccion.md` (F20, todavía no existe). |

Restaurar un volcado de R2 sobre `App` (producción) es destructivo y no está
automatizado por diseño: es una acción manual y excepcional de Mike, nunca
un paso de un workflow ni de `scripts/restore-from-r2.sh` (que, a
diferencia de esto, solo apunta a `App_dev` — sección 6.3).

## 9. Sentry (INFRA-021)

- Organización `extendiendo-servicios`, proyecto `extendiendoservicios-app`,
  región de datos **Unión Europea**. La región importa para dos cosas
  distintas:
  - El **DSN** (`VITE_SENTRY_DSN`) que usa el SDK del navegador para mandar
    errores ya apunta al host de ingesta correcto de la región (algo como
    `https://<clave>@o<org>.ingest.de.sentry.io/<proyecto>`); Mike lo copia
    tal cual del panel de Sentry, no hace falta construirlo a mano.
  - La **API** que usan la CLI y los plugins de build (para crear
    releases y subir source maps) es distinta por región: `sentry.io` es la
    de EE. UU. (el valor por omisión de `@sentry/vite-plugin`); la de la
    Unión Europea es **`de.sentry.io`**. `vite.config.ts` fija
    `url: 'https://de.sentry.io/'` explícitamente en la configuración del
    plugin — verificado contra la documentación de Sentry sobre
    almacenamiento de datos por región, y confirmado en la práctica: un
    build local con un token inválido contra ese host devolvió un 401 real
    de la API (no un error de DNS ni de timeout), confirmando que el host
    es correcto y está accesible.
- `src/lib/sentry.ts` inicializa el SDK (`@sentry/react`) **solo si existe
  `VITE_SENTRY_DSN`**; sin esa variable (todo build local, y cualquier build
  en CI antes de que Mike cargue el secreto) no se ejecuta ni una llamada
  de red. Test: `src/lib/sentry.test.ts`.
- `environment` = `VITE_APP_ENV`, `release` = `VITE_APP_VERSION` (la misma
  versión de `package.json`, ADR-020). `sendDefaultPii: false` explícito
  (`03` sección 15: nunca se manda información personal identificable
  además de la del propio error). Sin Session Replay ni tracing de
  rendimiento: no se agregan las integraciones `browserTracingIntegration`
  ni `replayIntegration`, y no se declara `tracesSampleRate` — el plan pide
  solo captura de errores.
- **Source maps**: `vite.config.ts` agrega `sentryVitePlugin` (de
  `@sentry/vite-plugin`) **solo si hay `SENTRY_AUTH_TOKEN`** en el entorno
  del build (secreto de CI, nunca en local). Sin el token, `build.sourcemap`
  también queda en `false`: no se generan `.map` en absoluto, así que no hay
  nada que pueda terminar publicado sin querer. Con el token, el plugin:
  1. Genera los `.map` (`build.sourcemap: true`).
  2. Los sube a Sentry junto con la release (`release.name` = versión de
     `package.json`, la misma que ve el SDK en runtime).
  3. Los borra de `dist/` en el mismo paso del build
     (`sourcemaps.filesToDeleteAfterUpload: ['dist/**/*.map']`) — verificado
     en local: incluso forzando una subida que falla (token inválido,
     org inexistente, 401 de Sentry), el plugin igual borra el `.map` local
     antes de terminar el build. Además, `errorHandler` atrapa cualquier
     error de la subida y solo lo advierte por consola (`console.warn`) sin
     hacer fallar el build: una falla de Sentry (red, token vencido, límite
     de cuota) no tiene que bloquear un despliegue.
  4. Como respaldo — por si en algún escenario el paso anterior no llegara
     a correr — `deploy-staging.yml` y `deploy-production.yml` tienen
     además un paso propio `find dist -name '*.map' -delete` justo antes de
     publicar en Pages. Es idempotente: si ya no hay ningún `.map`, no hace
     nada.
- El host de ingesta EU de Sentry ya está en el `connect-src` de
  `public/_headers` (`https://*.ingest.de.sentry.io`, sección 10.3): sin
  esto el navegador bloquea las llamadas del SDK y los errores no llegan a
  Sentry en ningún entorno. El comodín cubre cualquier `o<org>` sin conocer
  todavía el número exacto de organización (Sentry no está creado aún,
  P03.5); si el DSN real usa un host distinto de `*.ingest.de.sentry.io` va
  a haber que ajustar esta línea cuando Mike lo cree.

## 10. `public/_headers` (INFRA-018), `robots.txt` y `noindex` (INFRA-022)

### 10.1 `robots.txt`

`public/robots.txt` bloquea todo (`Disallow: /`) y es **el mismo archivo en
los tres entornos** (local, staging, producción): la aplicación es una
herramienta interna con login (administración, empleados, supervisores), no
un sitio público — el sitio público de la empresa vive aparte
(`extendiendoservicios.com`, repositorio `extendiendoservicios-web`) y ese sí
se indexa normalmente. No hay contenido en `app.`/`dev.` que aporte valor de
búsqueda, y sí hay una razón para no exponer la estructura de rutas de una
herramienta interna a un buscador.

Esto es una **recomendación, no una decisión cerrada** (el plan solo dice
"robots por entorno" para producción, sin más detalle) — si en algún momento
la aplicación suma alguna página realmente pública, este archivo tiene que
dejar de bloquear esa ruta puntual.

### 10.2 `public/_headers`

Un único bloque `/*` (aplica a todo el sitio, en los tres entornos) con las
cabeceras de `03` sección 3.6:

| Cabecera                    | Valor                                                                                                                                             | Motivo                                                                                                                                                                                                                     |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Strict-Transport-Security` | `max-age=63072000; includeSubDomains`                                                                                                             | Fuerza HTTPS dos años, incluidas subdominios de `app.`/`dev.`. Sin `preload`: es una decisión más grande (alta a una lista fija del navegador, difícil de revertir) que queda abierta para Mike si la quiere más adelante. |
| `X-Content-Type-Options`    | `nosniff`                                                                                                                                         | Evita que el navegador adivine el tipo de contenido.                                                                                                                                                                       |
| `Referrer-Policy`           | `strict-origin-when-cross-origin`                                                                                                                 | Pedido explícito de `03` sección 3.6.                                                                                                                                                                                      |
| `X-Frame-Options`           | `DENY`                                                                                                                                            | Protección contra framing, redundante a propósito con `frame-ancestors 'none'` de la CSP (defensa en profundidad, navegadores viejos).                                                                                     |
| `Permissions-Policy`        | `geolocation=(self), camera=(self), microphone=(self), payment=(), usb=(), magnetometer=(), gyroscope=(), accelerometer=(), midi=(), sync-xhr=()` | Geolocalización propia (ADR-009, fichada con posición) y cámara y micrófono propios (módulo H, «Grabar video»); el resto de las funciones sensibles reconocidas, en cero.                                                  |
| `Content-Security-Policy`   | ver 10.3                                                                                                                                          | —                                                                                                                                                                                                                          |

### 10.3 `Content-Security-Policy`

```
default-src 'self';
script-src 'self';
style-src 'self' 'unsafe-inline';
font-src 'self';
img-src 'self' data: blob: https://i.ytimg.com https://anesttvrnpsaaaxaquce.supabase.co https://fysuppdadwvabrjpnnoh.supabase.co https://tile.openstreetmap.org https://*.tile.openstreetmap.org https://static-map-tiles-api.arcgis.com https://ibasemaps-api.arcgis.com;
connect-src 'self' https://anesttvrnpsaaaxaquce.supabase.co https://fysuppdadwvabrjpnnoh.supabase.co https://*.ingest.de.sentry.io https://nominatim.openstreetmap.org;
media-src 'self' blob: https://anesttvrnpsaaaxaquce.supabase.co https://fysuppdadwvabrjpnnoh.supabase.co;
base-uri 'self';
form-action 'self';
frame-ancestors 'none';
object-src 'none';
frame-src https://www.youtube-nocookie.com
```

P44.3: `frame-src` y `img-src https://i.ytimg.com` existen solo para el video de YouTube de los anuncios (reproductor sin cookies y su miniatura). El iframe se monta recién cuando la persona toca «Ver video».

(en el archivo real va todo en una sola línea, formato que exige `_headers`).

- **`media-src`** (módulo H, P21.6e): los videos de evidencia se reproducen con URL firmadas de Storage de los dos proyectos, y `blob:` para la vista previa y la recompresión en el celular. Sin esta directiva caía en `default-src 'self'` y el `<video>` no cargaba.

- **`connect-src`**: los dos proyectos de Supabase por su host único
  (`<ref>.supabase.co` sirve REST, Auth y Storage bajo el mismo origen —
  `anesttvrnpsaaaxaquce` es `App_dev`, `fysuppdadwvabrjpnnoh` es `App`,
  `docs/environments.md` sección 2); la ingesta de Sentry región UE
  (sección 9); Nominatim (`nominatim.openstreetmap.org`, ADR-017, para el
  buscador de direcciones del `MapPicker`, todavía no implementado). Sin
  `wss://`: el plan usa polling, no Supabase Realtime (ADR-012), así que no
  hace falta abrir WebSockets.
- **`img-src`**: `'self'` (logo e íconos propios de `public/`), `data:`
  (por si algún componente necesita un placeholder inline, hoy ninguno lo
  usa), `blob:` (agregado en P09.2, EMP-011: la vista previa del recorte de
  `AvatarUpload` dibuja el `<img>` elegido con
  `URL.createObjectURL(file)` antes de subirlo — sin este esquema, el
  navegador bloquea esa vista previa aunque la imagen final sí venga de un
  origen permitido; era la nota pendiente de
  `12_Registro_de_Progreso.md`), los dos hosts de Supabase (Storage:
  buckets `avatars` y `branding` de ADR-016) y los tiles de OpenStreetMap —
  se listan las dos formas (`tile.openstreetmap.org` y
  `*.tile.openstreetmap.org`) porque Leaflet puede pedirlos con o sin el
  esquema de subdominios `a/b/c` según la configuración final del mapa
  (ADR-017, todavía sin implementar).
- **`style-src 'self' 'unsafe-inline'`**: **probado**, no supuesto. Con
  `style-src 'self'` a secas (sin `'unsafe-inline'`), sonner (el `Toaster`
  de `src/components/ui/sonner.tsx`, dependencia real del proyecto) inyecta
  su hoja de estilos con `document.createElement('style')` +
  `appendChild(document.createTextNode(...))`: el navegador la bloquea y lo
  reporta como violación de `style-src-elem` (verificado con Playwright
  contra un build real servido con `wrangler pages dev`, ver "Cómo lo
  verifiqué" del reporte del encargo). El posicionamiento dinámico de
  Radix/Floating UI (`Popover`, `Select`, `Tooltip`, etc. — todos via
  `@radix-ui/react-popper`), en cambio, **no** necesitó `'unsafe-inline'`:
  asigna sus estilos de posición vía CSSOM (`style.setProperty(...)` y el
  `style` de React, que React aplica propiedad por propiedad, no como
  `setAttribute('style', ...)` ni `.cssText`), algo que los navegadores
  actuales no tratan como "estilo en línea" a los efectos de la CSP. Con
  `'unsafe-inline'` agregado, cero violaciones para ambos casos.
- **`script-src 'self'`**: sin `'unsafe-inline'` ni `'unsafe-eval'` — nada
  en el proyecto necesita scripts inline ni `eval` (Vite compila todo a
  módulos con `<script type="module" src="...">`).
- **`default-src 'self'`**: sirve de resguardo para cualquier directiva de
  "fetch" no listada arriba (por ejemplo `manifest-src`/`worker-src` del
  manifest/service worker de la PWA, F17 — todavía no existen); como todo
  lo que sirve la app hoy es de origen propio, no bloquea nada.
- **`frame-ancestors 'none'` / `object-src 'none'` / `base-uri 'self'` /
  `form-action 'self'`**: variantes de defensa en profundidad estándar,
  seguras porque la app no necesita ser embebida en un `<iframe>` ajeno, no
  usa plugins/`<object>`, y no tiene ninguna razón para que se inyecte un
  `<base>` ni un formulario que apunte a otro origen.

### 10.4 `X-Robots-Tag: noindex` en staging, sin pisar el resto

`deploy-staging.yml` agrega una línea más **dentro del mismo bloque `/*`**
de `dist/_headers` (que ya trae el build, porque Vite copia `public/` tal
cual): `sed -i '/^\/\*$/a\  X-Robots-Tag: noindex' dist/_headers`. Se eligió
insertar en el mismo bloque, no agregar un segundo bloque `/*` aparte,
porque aunque Cloudflare Pages documenta que combina cabeceras de reglas
distintas que matchean el mismo path ("an incoming request which matches
multiple rules' URL patterns will inherit all rules' headers"), esa
combinación entre bloques no se pudo verificar en local: `wrangler pages
dev` (versión instalada, 4.99.0) mostró un comportamiento inconsistente al
combinar dos bloques `/*` separados (algunas cabeceras del primer bloque no
aparecían en la respuesta), mientras que insertar la línea dentro de un
único bloque sí se verificó funcionando de punta a punta. Producción no
lleva esta cabecera (`robots.txt` alcanza como base ahí).

### 10.5 Verificar `_headers` en local con `wrangler pages dev`

Dos detalles de esta versión de `wrangler` (4.99.0) que no son evidentes:

- Hace falta pasar `--compatibility-date` explícito y no más nuevo que el
  que soporta el binario instalado (por ejemplo
  `--compatibility-date=2026-06-16`): sin el flag, `wrangler` usa la fecha
  de hoy por defecto y el runtime local (`workerd`) puede rechazarla si es
  más nueva que la que soporta esa versión del paquete, con un error
  "requires compatibility date ... but the newest date supported by this
  server binary is ...".
- En Windows, `wrangler pages dev` corre bajo `workerd.exe` como proceso
  hijo separado del que reporta la terminal: matar el proceso de la
  terminal (`kill $!`/Ctrl+C) no siempre lo termina. Si un puerto queda
  "pegado" o las cabeceras de una corrida anterior parecen no actualizarse
  después de reconstruir, conviene revisar `tasklist | findstr workerd` y
  `netstat -ano | findstr <puerto>` y terminar esos procesos con
  `taskkill //F //IM workerd.exe //T` antes de reintentar.

## 11. Secretos y variables por workflow

Nombres completos, de dónde salen y para qué exactamente en `docs/environments.md`
sección 4. Resumen de qué usa cada workflow:

| Workflow                | Secretos / variables                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`                | `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF_DEV`, `SUPABASE_DB_URL_DEV` — los tres solo se leen en los pasos condicionados de `db:types`/pgTAP (hoy no se ejecutan).                                                                                                                                                                                                                                                          |
| `deploy-staging.yml`    | `vars.STAGING_DEPLOY_ENABLED`; `SUPABASE_DB_URL_DEV`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF_DEV`; `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` (secretos del `environment: staging`); `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`; `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`.                                                                                                                                          |
| `deploy-production.yml` | `vars.PRODUCTION_DEPLOY_ENABLED`; `SUPABASE_DB_URL_PROD`, `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF_PROD`; `R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`/`R2_BUCKET`/`CLOUDFLARE_ACCOUNT_ID`/`BACKUP_PASSPHRASE` (volcado previo, sección 6.1); `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` (secretos del `environment: production`); `VITE_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`; `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`. |
| `backup.yml`            | `vars.BACKUP_ENABLED`; `SUPABASE_DB_URL_PROD`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `CLOUDFLARE_ACCOUNT_ID`, `BACKUP_PASSPHRASE` — todos secretos de **repositorio**, no de `environment` (sección 4): un cron diario no puede depender de una aprobación manual.                                                                                                                                            |
| `keepalive.yml`         | `SUPABASE_DB_URL_DEV`.                                                                                                                                                                                                                                                                                                                                                                                                           |
| `restore-test.yml`      | `SUPABASE_DB_URL_DEV`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET`, `CLOUDFLARE_ACCOUNT_ID`, `BACKUP_PASSPHRASE` — nunca `SUPABASE_DB_URL_PROD` (sección 6.3).                                                                                                                                                                                                                                                       |
| `e2e-app-dev.yml`       | `vars.E2E_NOCTURNO_ENABLED` (solo el cron); `E2E_SUPABASE_URL`, `E2E_SUPABASE_ANON_KEY`, `E2E_SUPABASE_SERVICE_ROLE_KEY`, `E2E_SEED_DEV_PASSWORD` — secretos de **repositorio**, todos de `App_dev` (sección 14.2); nunca los de producción.                                                                                                                                                                                     |
| `evidence-cleanup.yml`  | `vars.EVIDENCE_CLEANUP_ENABLED` (solo el cron); `EVIDENCE_CLEANUP_SECRET_DEV` y `EVIDENCE_CLEANUP_SECRET_PROD` — secretos de repositorio.                                                                                                                                                                                                                                                                                        |

**Nota sobre `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY` / `VITE_SENTRY_DSN`:**
`docs/environments.md` (P03.2) las documentó como "variable de Pages por
rama", asumiendo que Cloudflare Pages construía el sitio a partir del
repositorio conectado por Git. Este encargo (INFRA-016/017) resolvió el
despliegue distinto: **el build lo hace GitHub Actions** (`pnpm build`) y
`wrangler pages deploy` solo sube el `dist/` ya construido — Cloudflare no
ejecuta ningún build propio (confirmado también en P03.4: el proyecto de
Pages se creó sin conectar ningún repositorio de Git). Por eso estas
variables también tienen que existir como **secretos de GitHub**, no solo
como variables del panel de Pages: `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY`
difieren entre `App_dev` y `App`, así que se cargan como secretos de cada
`environment` (`staging` / `production`) con el mismo nombre en los dos,
en vez de dos pares de secretos con sufijo `_DEV`/`_PROD`. `VITE_SENTRY_DSN`
es el mismo proyecto de Sentry en ambos entornos (el plan usa un solo
proyecto, diferenciado por `environment` dentro de Sentry), así que alcanza
con un secreto de repositorio, sin scoping por `environment`. Queda
anotado también en `docs/environments.md`.

## 12. Qué falta para que esto corra de verdad

**Estado al cierre de F3 (P03.7).** Todo lo de la sección 1 corrió de verdad
contra un proyecto remoto salvo `restore-test.yml` (sección 6.3; su corrida
real quedó para F18, TEST-024). En orden:

- P03.5 (Mike): tokens con permisos mínimos (Cloudflare, R2, Sentry) y todos
  los secretos de GitHub y de cada `environment` cargados
  (`docs/environments.md` sección 4), incluida `BACKUP_PASSPHRASE` guardada
  también fuera de GitHub (sección 6.3). Hecho.
- P03.6 (infra-devops + Orq, con OK explícito de Mike): primer despliegue a
  Pages y verificación en `*.pages.dev`, alta de `dev.`, cambio del CNAME de
  `app.` y desactivación de GitHub Pages (INFRA-013, INFRA-014, sin corte —
  sección 7); `environment` `production` con revisor obligatorio (sección
  4); protección de ramas con `CI` como verificación obligatoria (sección
  2); interruptores de staging y producción activados (sección 3). Hecho.
- P03.7 (infra-devops): INFRA-024 (alertas de uso de Supabase y de fallos de
  workflows, `docs/environments.md` sección 7), interruptor de respaldo
  activado y primer respaldo real verificado (sección 6.2), y
  `restore-test.yml` escrito y listo, sin ejecutar todavía (sección 6.3).
  Hecho, con esa única restauración real pendiente.

Lo único que queda pendiente del alcance de F3 es disparar `restore-test.yml`
por primera vez, y eso es a propósito (sección 6.3): se corre en F18
(TEST-024), con el acta de [`restore-test.md`](restore-test.md) sección 9, y
se repite antes de F20 con la carga inicial.

## 13. Pase de `develop` a `main` y `workflow_dispatch` desde `main`

**El pase a producción es un PR de `develop` a `main`, fusionado con merge
commit** (decisión de Mike, 19 sep 2026) — no squash. Motivo: las ramas de
tarea siguen yendo a `develop` con squash merge (`README.md`, "Flujo de
ramas"); si el pase de `develop` a `main` también fuera squash, el segundo
pase quedaría bloqueado porque GitHub ve historiales distintos entre las dos
ramas y no encuentra un ancestro común limpio para el siguiente PR. Con
merge commit, `main` conserva el historial real de `develop` y cada pase
siguiente es un fast-forward o un merge sin conflictos de historial. En
`main`, la protección de rama exige solo "por PR" y `CI` en verde (sin
"historial lineal" ni "al día con el destino": esas dos reglas son las que
un merge commit no puede cumplir a la vez que un squash en `develop`).

Cada pase corre así:

1. PR de `develop` a `main` (lo abre el orquestador).
2. `ci.yml` corre igual que en cualquier PR (verificación obligatoria).
3. Al fusionar (merge commit), `deploy-production.yml` se dispara por el
   push a `main`: volcado previo a R2 (sección 5), migraciones a `App` si
   las hay, build, publicación en Pages y smoke test — todo eso **esperando
   la aprobación de Mike** en el `environment` `production` (sección 4).
4. Una vez en `main`, el orquestador crea la etiqueta de versión que
   corresponda (`08_Fases_y_Backlog.md` sección 5).

**`workflow_dispatch` solo funciona con workflows que ya estén en `main`.**
GitHub solo ofrece el botón "Run workflow" en la pestaña **Actions**, y solo
acepta `gh workflow run`, para un workflow cuyo archivo `.yml` ya existe en
la **rama por defecto del repositorio** (`main`), aunque después se elija
correr ese workflow apuntando a otra rama. Un workflow con `workflow_dispatch`
que solo existe en `develop` no aparece como opción para disparar a mano
hasta que llegue a `main`. Esto ya se comprobó en la práctica en P03.6:
`keepalive.yml` se había fusionado en `develop` en P03.2, pero recién pudo
dispararse a mano una vez que el primer pase `develop → main` lo llevó
también a la rama por defecto — el orquestador lo disparó desde `main`
apenas se pudo (la consulta a `App_dev` anduvo). Le pasó lo mismo a
`restore-test.yml` (sección 6.3) entre P03.7 y el pase 0.14.0: ahora ya está en
`main` y el botón aparece. Recordá que corre la versión del archivo de la rama
que se elija en el desplegable "Use workflow from": una mejora que solo está en
`develop` se prueba eligiendo `develop`.

## 14. Suites e2e contra App_dev (`e2e-app-dev.yml`, TEST-021)

F18 pide "toda la suite verde en CI en menos de 15 minutos". `ci.yml` solo corre un
humo de Playwright con variables falsas, sin datos. Este workflow corre las suites
**reales** (backend verdadero, cuentas fijas de `tests/fixtures/`) contra `App_dev`.
Decisión de Mike (3 oct 2026): de noche y a mano; **no** en cada Pull Request. Desde el
21 oct 2026 (P19.13) corre **3 veces por semana** y la matriz de permisos **una vez por
semana**, por el límite de Log Ingestion del plan gratis de Supabase (ver 14.1).

### 14.1 Qué hace y cuándo corre

- **Cron:** lunes, miércoles y viernes (`30 7 * * 1,3,5`) a las 07:30 UTC (04:30 de
  Argentina), una hora y media después del respaldo de `backup.yml` (06:00 UTC). Solo si
  la variable de repositorio `E2E_NOCTURNO_ENABLED` vale `true` (sección 14.2).
- **Por qué 3 veces por semana (P19.13):** en el plan gratis de Supabase la organización
  consumió 2,29 GB de Log Ingestion (límite de 1 GB) y 2,15 GB eran de `App_dev`, por la
  cantidad de pedidos de las e2e (los logs de Postgres ya son mínimos). Menos corridas,
  menos pedidos.
- **Matriz de permisos (`perm`):** es la que más consultas hace, así que en el cron corre
  **solo los lunes**; miércoles y viernes se saltea. Lo decide el paso "Decidir si corre la
  matriz de permisos" del job `guarda` (salida `correr_perm`, según `date -u +%u`). `dueno` y
  `ajustes` siguen corriendo con `perm` salteado (su `if` usa `!cancelled()`); un `perm`
  fallido sigue marcando la corrida como fallida.
- **A mano:** `workflow_dispatch` con un campo `rama` (por defecto `develop`) y un
  interruptor `matriz_permisos` (por defecto tildado: corre la matriz; destildalo para
  saltearla). La corrida a mano ignora el interruptor `E2E_NOCTURNO_ENABLED`.
- **Cuándo rige:** GitHub ejecuta el `schedule` con el archivo de `main`, así que el cambio
  de frecuencia rige recién después del próximo pase a producción.
- **Qué código prueba:** GitHub corre el cron y el botón con el archivo del workflow
  que está en `main`, pero el workflow hace checkout de `develop` (o de la rama del
  campo `rama`). Por eso lo que se prueba es siempre el código nuevo, no el de `main`.
- **Jobs (cada uno en su runner, en tres tandas: ver "Tiempo" más abajo):**

  | Job          | Qué hace                                                                                                                                                                   | `E2E_CONJUNTO` | Estimado                          |
  | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------- | --------------------------------- |
  | `guarda`     | Corta si falta algún secreto `E2E_*`, si la URL es la de `App` (`fysuppdadwvabrjpnnoh`) o no es la de `App_dev` (`anesttvrnpsaaaxaquce`)                                   | ninguno        | 0,3 min                           |
  | `build`      | `pnpm install`, `pnpm exec vite build` con las variables de `App_dev`, sube `dist/` como artefacto (1 día)                                                                 | ninguno        | 2,0 min                           |
  | `barrido`    | `node tests/fixtures/setup-accounts.ts --barrer`: crea o repone los conjuntos de cuentas y borra los residuos `e2e-`; **es el único que barre**                            | ninguno        | 1,5 min (en paralelo con `build`) |
  | `admin`      | Administración, proyectos `chromium` y `mobile`                                                                                                                            | `base`         | 5,7 min                           |
  | `admin-edge` | Administración, `--project=edge --no-deps` (Edge ya viene en la imagen; si no, `playwright install msedge`)                                                                | `edge`         | 5,2 min                           |
  | `admin-a11y` | Accesibilidad con axe, `--project=a11y --no-deps`                                                                                                                          | `a11y`         | 3,7 min                           |
  | `emp-movil`  | Empleado, proyecto `mobile`                                                                                                                                                | `emp-movil`    | 7,2 min                           |
  | `emp-webkit` | Empleado, `--project=webkit --no-deps` (iPhone 14)                                                                                                                         | `emp-webkit`   | 5,9 min                           |
  | `sup`        | Supervisor (`mobile` y `webkit`) y después la suite vieja `e2e-auth`                                                                                                       | `sup`          | 6,2 min                           |
  | `perm`       | Matriz de permisos por API (`vitest`), sin navegador ni `dist/`. En el cron solo los lunes; a mano, según `matriz_permisos`                                                | `perm`         | 6,9 min                           |
  | `dueno`      | Espera a todos (`if: !cancelled()`, pero no corre si falló `build` o `barrido`): `dueno-config` (configuración de la empresa)                                              | `base`         | 2,5 min                           |
  | `ajustes`    | Ajustes de la reunión del 6 oct 2026 (`tests/e2e-ajustes-reunion/`, proyectos `desktop` y `mobile`); espera a todos, `dueno` incluido: cambia y repone el nombre del dueño | `ajustes`      | 5 min                             |

  Todos los jobs de suites (`needs: [build, barrido]`) bajan `dist/`, ejecutan Playwright
  directo (los scripts `pnpm test:e2e:*` agregan `--env-file=.env.local` y rehacen el build),
  con `E2E_SKIP_SWEEP=1`, instalan solo los navegadores que usan (con caché de
  `~/.cache/ms-playwright`) y levantan su propio `vite preview` en el puerto 5173 (el único
  origen que acepta la Edge Function `admin-users` por CORS; no chocan porque cada job es una
  máquina distinta). Cada uno escribe un resumen en la pestaña Summary y, si algo falla, sube
  el reporte HTML y las trazas como artefacto `e2e-<job>-reporte` (7 días). Los pasos repetidos
  están en dos acciones locales: `.github/actions/preparar-e2e` (corepack, Node, pnpm,
  navegadores) y `.github/actions/resumen-e2e` (el resumen).

- **Tandas y tiempo:** la primera corrida en GitHub (5 oct 2026) lanzó las siete suites a la
  vez y `App_dev` (un plan gratuito, una sola base) no aguantó: consultas de 10 a 16
  segundos, un `canceling statement due to statement timeout` en `record_check_in`, esperas
  vencidas y la matriz de permisos cortada por su `timeout-minutes`. Las mismas suites pasan
  en local, incluso `admin` y `admin-edge` a la vez. Por eso ahora corren en **tres tandas**,
  y cada una espera a la anterior aunque haya fallado: tanda 1 (`admin`, `emp-movil`, `sup`),
  tanda 2 (`admin-edge`, `emp-webkit`, `admin-a11y`), tanda 3 (`perm`, sola), al final `dueno` y, después de él, `ajustes`.
  Tiempo estimado de la corrida completa: **2 a 2,5 horas** (tanda 1 ~40, tanda 2 ~40,
  `perm` ~30 a 40, `dueno` ~3, `ajustes` ~12, más la preparación de cada job; medido el 4 dic 2026); la meta de 15 minutos de F18 se
  cambió por una corrida estable. Lo confirma la segunda corrida manual. Cada job tiene su
  `timeout-minutes` (4 dic 2026: `admin` 50, `admin-edge` y `perm` 45, `emp-movil` 35, `emp-webkit` y `sup` 30, `ajustes` 20,
  `admin-a11y` 15, `dueno` 10, `barrido` 20, `build` 8, `guarda` 2). Los jobs corren en `ubuntu-24.04`, no en
  `ubuntu-latest` (la 26.04 no está soportada por Playwright 1.63: WebKit no arrancaba por falta de `libicu*.so.74`). El workflow fija `TZ=America/Argentina/Buenos_Aires` (los
  runners están en UTC).
- **Una corrida a la vez:** `concurrency: e2e-app-dev` sin cancelar la que está en
  curso (las cuentas fijas son compartidas; dos corridas se pisarían). Lo que llegue
  mientras otra corre queda en cola. **No lo dispares mientras alguien corre suites
  e2e en su máquina** contra `App_dev`, ni durante `restore-test.yml` (borra y
  recarga `App_dev`; comparte el grupo de `concurrency`): GitHub no puede saber lo que
  pasa fuera de él.

### 14.2 Secretos y puesta en marcha

Cuatro secretos de repositorio con prefijo `E2E_` (para no confundirlos con los de los
despliegues; ver `docs/environments.md` sección 4): `E2E_SUPABASE_URL`,
`E2E_SUPABASE_ANON_KEY`, `E2E_SUPABASE_SERVICE_ROLE_KEY` y `E2E_SEED_DEV_PASSWORD`.
No se reutilizan `VITE_SUPABASE_URL`/`VITE_SUPABASE_ANON_KEY` del `environment`
`staging`: usarlos obligaría a que el job declare `environment: staging` (quedaría
registrado como un despliegue y heredaría sus reglas) y, además, faltarían igual la
service_role y la contraseña de las cuentas fijas, así que quedarían secretos en dos
lugares distintos para una sola suite.

1. Abrí PowerShell y corré
   `powershell -ExecutionPolicy Bypass -File "D:\Claude\Extendiendo_Servicios\P18_cargar_secretos_e2e.ps1"`.
   Lee los valores de `app\.env.local` sin mostrarlos, los valida contra `App_dev` y
   los carga con `gh secret set`. Al final muestra solo los nombres.
2. Cuando el workflow esté en `main` (sección 13), disparalo una vez a mano
   (sección 14.3). Si sale verde, prendé el cron: el mismo script lo ofrece, o
   `gh variable set E2E_NOCTURNO_ENABLED --repo extendiendoservicios/extendiendoservicios-app --body true`.

### 14.3 Cómo dispararlo a mano, clic por clic

1. Entrá a `https://github.com/extendiendoservicios/extendiendoservicios-app/actions`
   (con la cuenta `extendiendoservicios`).
2. En la columna izquierda, elegí **E2E App_dev**. Si no aparece, el archivo todavía no
   llegó a `main` (sección 13).
3. Tocá **Run workflow** (arriba a la derecha de la lista de corridas).
4. En "Use workflow from" dejá `main` (es el archivo del workflow; no cambia lo que se
   prueba). En "Rama a probar" dejá `develop` o escribí otra rama.
5. Tocá el botón verde **Run workflow** y esperá unos segundos a que aparezca la
   corrida; entrá a ella.
6. Al terminar, la pestaña **Summary** de la corrida muestra la tabla de resultados y
   los tests que fallaron.

### 14.4 Qué hacer si falla

1. Abrí la corrida y mirá **Summary**: qué tests fallaron y en qué archivo.
2. Si el job cortó en "Guarda contra producción", revisá los secretos `E2E_*`: o falta
   uno, o la URL no es la de `App_dev`. Volvé a correr `P18_cargar_secretos_e2e.ps1`.
3. Para ver el detalle: abajo de todo, en **Artifacts**, bajá `e2e-<job>-reporte`
   (se conserva 7 días). Descomprimilo, abrí `playwright-report/index.html` y, en cada
   test, la traza (`trace`) muestra paso a paso lo que hizo el navegador. Para abrir
   una traza suelta: `pnpm exec playwright show-trace ruta\trace.zip`.
4. Antes de dar por roto un test, descartá lo ajeno al código: ¿corrió a la vez otra
   cosa contra `App_dev` (una suite local, `restore-test.yml`)? ¿Está `App_dev`
   pausado por inactividad o con las cuentas fijas desfasadas? Reproducilo en tu
   máquina con `pnpm test:e2e:admin` (los mismos comandos).
5. Si fue un residuo de datos de una corrida cortada, la siguiente lo barre sola
   (lo hace el job `barrido`, que borra los clientes `e2e-`). Si un job falla en el
   arranque con un 429 de Auth (límite de ingresos por IP), las suites esperan y
   reintentan solas; si igual falla, volvé a correr solo ese job (**Re-run failed jobs**).
6. Un fallo real se avisa al orquestador con el nombre del test y el artefacto.

### 14.5 Por qué las suites pueden correr en paralelo (y qué no hay que romper)

Entre suites hay dos cosas compartidas en `App_dev`: las **cuentas fijas** (y sus sesiones)
y el **barrido de residuos** `e2e-`. Se resolvió así (P18.4, `tests/fixtures/`):

- cada suite tiene su **conjunto de cuentas** (`E2E_CONJUNTO`: `base`, `edge`, `a11y`,
  `emp-movil`, `emp-webkit`, `sup`, `perm`, `ajustes`), con cuentas y carpetas de sesión distintas:
  dos suites en paralelo no usan nunca la misma cuenta;
- el barrido corre **una sola vez**, en el job `barrido`; las suites lo saltean con
  `E2E_SKIP_SWEEP=1`. Si agregás un job de suites sin esa variable, borrará los datos de
  los demás;
- el dueño del seed es **una sola cuenta** que no se puede duplicar. Desde P18.6 el «Cerrar
  sesión» de la app es local (DEF-04 corregido) y su recorrido (`recorrido-dueno`) corre con
  `admin` y `admin-edge`. Lo que edita la configuración de la empresa (`dueno-config`), que la
  matriz de permisos también toca, va solo en el job `dueno`, que espera a todos;
- el año lejano de las pruebas que generan turnos o cargan feriados es propio de cada conjunto
  (`anioLejano()`: 2193 en `base`, 2194 en `edge`), porque `generate_shifts` y `holidays` son
  globales y `admin` y `admin-edge` corren a la vez;
- los ingresos por API contra Auth tienen un límite (unos 30 cada 5 minutos por IP): los
  runners son máquinas distintas pero pueden compartir salida, y los ingresos esperan y
  reintentan ante un 429.

Costo extra de cada job: 1 a 2 minutos de instalación (con caché de pnpm y de navegadores).
El plan gratuito de Supabase tiene un límite de conexiones: con siete suites a la vez la base
se saturó (ver sección 14.1); por eso corren en tres tandas. El repositorio es público (sin límite de minutos
de Actions); si pasara a privado, ver `docs/test-inventory.md` sección 10.2.

### 14.6 Cómo sumar una suite

1. Que la suite tenga su config de Playwright (por ejemplo
   `tests/e2e/empleado/playwright.empleado.config.ts`), con `globalSetup` de
   `tests/fixtures/`, `webServer` en el puerto 5173 y, si necesita otro navegador,
   su proyecto (`webkit`, canal `msedge`) dentro del mismo config.
2. Que use un **conjunto de cuentas propio**: sumarlo a `CONJUNTOS` en
   `tests/fixtures/accounts.ts`. Sin eso se pisaría con otra suite (sección 14.5).
3. En `.github/workflows/e2e-app-dev.yml`, copiá un job de suites (por ejemplo `emp-webkit`)
   y cambiá el nombre, el conjunto (`E2E_CONJUNTO`), los navegadores (`navegadores:`) y el
   comando de Playwright. Dejá `needs: [build, barrido]` y `E2E_SKIP_SWEEP: '1'`, y sumalo
   a `needs` del job `dueno`.
4. Si la suite usa un script de `package.json` con `--env-file=.env.local`, no se
   invoca ese script: el workflow llama a Playwright directo y las variables vienen del
   `env` del workflow.
5. Actualizá la tabla de la sección 14.1 y `docs/test-inventory.md` sección 10.
6. Los tests de carga (`pnpm test:load`) no son del nocturno: se corren a mano.

### 14.7 Qué verificar en la primera corrida a mano

Los comandos se probaron en local; lo que depende de GitHub, no:

1. Que **Edge** funcione en `ubuntu-latest` (job `admin-edge`, paso "Microsoft Edge").
2. Que el **tiempo total** sea menor a 15 minutos (duración de la corrida).
3. Que no aparezcan **429** de Auth por compartir IP entre runners.
4. Que las acciones locales (`.github/actions/`) y la descarga de `dist/` anden, y que al
   fallar se suba el reporte como artefacto.
5. Que `dueno` espere a todos y corra aunque otra suite haya fallado.
