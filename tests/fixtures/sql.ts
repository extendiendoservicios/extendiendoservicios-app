// tests/fixtures/sql.ts — P28.7
//
// Ejecuta una sentencia SQL en App_dev con la CLI de Supabase (`supabase db query --linked`), para lo
// que PostgREST no expone: por ejemplo `app.auto_close_assignments()` (OF-11), que es la función
// que corre el cron cada 15 minutos y no tiene `execute` para ningún rol de la API. Igual que la
// purga de Insumos (`stock.ts`), antes de ejecutar verifica que el proyecto vinculado de la CLI sea
// el de `VITE_SUPABASE_URL` y que nunca sea producción.

import { execSync } from 'node:child_process'
import { existsSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { requireE2eEnv } from './env.ts'

const RAIZ = fileURLToPath(new URL('../..', import.meta.url))
const REF_PRODUCCION = 'fysuppdadwvabrjpnnoh'

function refDeAppDev(): string {
  const ref = new URL(requireE2eEnv().supabaseUrl).hostname.split('.')[0]
  if (ref === REF_PRODUCCION) {
    throw new Error('Este SQL no corre contra producción.')
  }
  return ref
}

function refVinculado(): string {
  const archivo = path.join(RAIZ, 'supabase', '.temp', 'project-ref')
  return existsSync(archivo) ? readFileSync(archivo, 'utf8').trim() : ''
}

/**
 * Cómo se puede hablar con la base: con el proyecto vinculado de la CLI (local) o, si no hay
 * vínculo, con `--linked --project-ref` y el `SUPABASE_ACCESS_TOKEN` del entorno (CI; la CLI exige los dos flags juntos). Si no hay ninguno de
 * los dos devuelve `null`: los tests que necesitan SQL directo se saltean (`motivoSinCanalSql`).
 */
function canalSql(): string | null {
  const ref = refDeAppDev()
  const vinculado = refVinculado()
  if (vinculado === ref) return '--linked'
  if (vinculado !== '') {
    // Hay un proyecto vinculado, pero es otro: nunca se ejecuta nada ahí.
    return null
  }
  if (process.env.SUPABASE_ACCESS_TOKEN) return `--linked --project-ref ${ref}`
  return null
}

/** `true` si hay forma de ejecutar SQL directo en App_dev (ver `canalSql`). */
export function hayCanalSql(): boolean {
  try {
    return canalSql() !== null
  } catch {
    return false
  }
}

export const MOTIVO_SIN_CANAL_SQL =
  'Este test ejecuta SQL directo en App_dev con la CLI de Supabase y acá no hay proyecto vinculado ni SUPABASE_ACCESS_TOKEN: se saltea.'

export function verificarProyecto(): string {
  const canal = canalSql()
  if (canal === null) {
    throw new Error(
      `El proyecto vinculado de la CLI (${refVinculado() || 'ninguno'}) no es el de VITE_SUPABASE_URL (${refDeAppDev()}) y no hay SUPABASE_ACCESS_TOKEN: no se ejecuta nada.`,
    )
  }
  return canal
}

/** Ejecuta `sql` en App_dev y devuelve la salida de la CLI (JSON con las filas). */
export function ejecutarSqlEnAppDev(sql: string): string {
  const canal = verificarProyecto()
  const archivo = path.join(
    os.tmpdir(),
    `p28-sql-${Date.now().toString(36)}-${Math.floor(Math.random() * 1e6)}.sql`,
  )
  writeFileSync(archivo, sql, 'utf8')
  try {
    const cli = path.join(
      RAIZ,
      'node_modules',
      '.bin',
      process.platform === 'win32' ? 'supabase.cmd' : 'supabase',
    )
    // La CLI tarda unos 5 s; con dos workers llamándola a la vez alguna vez quedó colgada 120 s
    // (ETIMEDOUT). Se corta a los 60 s y se reintenta una vez.
    const comando = `"${cli}" db query ${canal} -f "${archivo}"`
    const opciones = { cwd: RAIZ, stdio: 'pipe', timeout: 60_000 } as const
    try {
      return execSync(comando, opciones).toString('utf8')
    } catch {
      return execSync(comando, opciones).toString('utf8')
    }
  } finally {
    unlinkSync(archivo)
  }
}
