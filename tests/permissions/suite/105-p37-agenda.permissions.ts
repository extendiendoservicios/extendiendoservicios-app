// tests/permissions/suite/105-p37-agenda.permissions.ts — Agenda (P37, 0092 y 0093; personal y compartida desde P40, 0095)
//
// Lo de la Agenda por API directa con `supabase-js`, contra App_dev y con DATOS REALES. Por rol
// (dueño, administrador con todas las capacidades, administrador sin capacidades, coordinador, doble
// rol, empleado y anon):
//   1. Tablas `agenda_items`, `agenda_item_shares`, `agenda_employee_colors` y `agenda_staff_lines`
//      y vista `v_agenda_items`: solo leen dueño y administradores; nadie las escribe por PostgREST
//      (insert, update y delete dan 42501). Cada elemento es de su autor y solo lo ve él y a quien
//      se lo compartió (AP-01, AP-10 a AP-14): ni siquiera el dueño ve lo personal de otro.
//   2. RPC de la Agenda (`save_agenda_item`, `delete_agenda_item`, `set_agenda_item_resolved`,
//      `duplicate_agenda_item_to_next_month`, `mark_agenda_item_client`, `share_agenda_item`,
//      `unshare_agenda_item`, `set_agenda_employee_color`, `set_agenda_employee_fixed_line`,
//      `save_agenda_staff_line`, `delete_agenda_staff_line`): solo dueño y administradores (con o
//      sin capacidades); el resto FORBIDDEN / 42501. Con datos: solo el autor elimina y quita a
//      otros; quien no ve el elemento recibe AGENDA_ITEM_NOT_FOUND y no cambia nada.
// Todo con el prefijo `e2e-perm-p37-`; lo que se crea se borra en `afterAll`.

import { randomBytes } from 'node:crypto'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { anioLejano } from '../../fixtures/accounts.ts'
import { describir, filas, tabla } from './ayudas.ts'
import { clienteDe, contexto, idDe, servicio } from './contexto.ts'
import { PREFIJO } from './escenario.ts'
import { ETIQUETA, type Perfil } from './perfiles.ts'
import type { Db } from './contexto.ts'

const P = `${PREFIJO}p37-`
const sfx = () => randomBytes(3).toString('hex')

const SIN_ADMIN: Perfil[] = ['empleado', 'supervisor', 'dual']
const ADMINS: Perfil[] = ['adminSin', 'admin', 'owner']
const TODOS: Perfil[] = [...SIN_ADMIN, ...ADMINS, 'anon']
const INEXISTENTE = '00000000-0000-4000-8000-0000000000bb'

interface Resp {
  data: unknown
  error: {
    code?: string
    hint?: string | null
    message: string
    details?: string | null
  } | null
}

function llamar(
  db: Db,
  rpc: string,
  args: Record<string, unknown> = {},
): Promise<Resp> {
  return db.rpc(
    rpc as 'mark_changes_seen',
    args as never,
  ) as unknown as Promise<Resp>
}

function codigo(res: Resp): string {
  if (!res.error) return 'OK'
  return res.error.code === '42501'
    ? '42501'
    : (res.error.hint ?? res.error.code ?? 'ERROR')
}

const fila = (res: Resp) => (res.data ?? {}) as Record<string, unknown>

describe('Agenda (P37, P40): permisos con datos reales', () => {
  const db = () => servicio()
  const c = () => contexto()
  // Un mes del año lejano del conjunto: no pisa ningún otro dato.
  const MES = `${anioLejano()}-04-01`
  const DIA = `${anioLejano()}-04-15`

  const T: Record<string, string> = {}
  const elementos: string[] = []
  const renglones: string[] = []
  let teniaColor = false

  async function nota(quien: Perfil, texto: string): Promise<string> {
    const r = await llamar(clienteDe(quien), 'save_agenda_item', {
      p_id: null,
      p_kind: 'nota',
      p_month: MES,
      p_day: null,
      p_slot: null,
      p_position: null,
      p_fields: { body: `${P}${texto}-${sfx()}` },
      p_border_color: null,
      p_fill_color: null,
    })
    if (r.error) throw new Error(`nota de ${quien}: ${r.error.message}`)
    const id = fila(r).id as string
    elementos.push(id)
    return id
  }

  async function existe(id: string): Promise<boolean> {
    const { data } = await db().from('agenda_items').select('id').eq('id', id)
    return (data ?? []).length === 1
  }

  async function destinatarios(id: string): Promise<string[]> {
    const { data } = await db()
      .from('agenda_item_shares')
      .select('profile_id')
      .eq('item_id', id)
    return (data ?? []).map((f) => f.profile_id)
  }

  beforeAll(async () => {
    // A: del dueño, sin compartir. B: del dueño, compartida con el administrador. C: del
    // administrador sin capacidades, sin compartir.
    T.a = await nota('owner', 'A')
    T.b = await nota('owner', 'B')
    T.c = await nota('adminSin', 'C')
    const compartir = await llamar(clienteDe('owner'), 'share_agenda_item', {
      p_id: T.b,
      p_profile_ids: [idDe('admin')],
    })
    if (compartir.error)
      throw new Error(`compartir B: ${compartir.error.message}`)
    T.empleado = c().ids.empleado1
    const { data: previo } = await db()
      .from('agenda_employee_colors')
      .select('employee_id')
      .eq('employee_id', T.empleado)
    teniaColor = (previo ?? []).length > 0
    const color = await llamar(
      clienteDe('owner'),
      'set_agenda_employee_color',
      {
        p_employee_id: T.empleado,
        p_border: 1,
        p_fill: 2,
      },
    )
    if (color.error) throw new Error(`color: ${color.error.message}`)
    const linea = await llamar(clienteDe('owner'), 'save_agenda_staff_line', {
      p_id: null,
      p_employee_id: T.empleado,
      p_day: DIA,
      p_body: `${P}renglón-${sfx()}`,
      p_position: 0,
    })
    if (linea.error) throw new Error(`renglón: ${linea.error.message}`)
    T.linea = fila(linea).id as string
    renglones.push(T.linea)
  })

  afterAll(async () => {
    if (renglones.length > 0)
      await db().from('agenda_staff_lines').delete().in('id', renglones)
    if (!teniaColor && T.empleado)
      await db()
        .from('agenda_employee_colors')
        .delete()
        .eq('employee_id', T.empleado)
    // Las filas de `agenda_item_shares` se borran en cascada con el elemento.
    if (elementos.length > 0)
      await db().from('agenda_items').delete().in('id', elementos)
  })

  // -----------------------------------------------------------------------------------------------
  // 1. Lectura de agenda_items, agenda_item_shares y v_agenda_items
  // -----------------------------------------------------------------------------------------------
  const VEN_ITEMS: Record<Perfil, string[]> = {
    anon: [],
    empleado: [],
    supervisor: [],
    dual: [],
    // El administrador sin capacidades es administrador: solo ve lo suyo (la C).
    adminSin: ['c'],
    // El administrador con todas ve lo que le compartieron (la B), no lo personal de otro.
    admin: ['b'],
    // El dueño ve lo suyo (A y B) y NO lo personal de otro administrador (C).
    owner: ['a', 'b'],
  }

  for (const perfil of TODOS) {
    it(`[${ETIQUETA[perfil]}] agenda_items: solo ve lo propio y lo que le compartieron (RB-X02, CB-15, AP-01, AP-10)`, async () => {
      const ids = [T.a, T.b, T.c]
      const r = await tabla(clienteDe(perfil), 'agenda_items')
        .select('id')
        .in('id', ids)
      const vistos = filas(r)
        .map((f) => f.id as string)
        .sort()
      const esperados = VEN_ITEMS[perfil].map((k) => T[k]).sort()
      expect(vistos, describir(r)).toEqual(esperados)
    })

    it(`[${ETIQUETA[perfil]}] v_agenda_items: la misma regla que la tabla, con quién lo compartió (RB-X02, AP-14)`, async () => {
      const r = await tabla(clienteDe(perfil), 'v_agenda_items')
        .select('id, owner_name, shared_with')
        .in('id', [T.a, T.b, T.c])
      const vistos = filas(r)
        .map((f) => f.id as string)
        .sort()
      expect(vistos, describir(r)).toEqual(
        VEN_ITEMS[perfil].map((k) => T[k]).sort(),
      )
      if (perfil === 'owner') {
        // El autor ve a todos los destinatarios; un destinatario, solo su propia fila.
        const b = filas(r).find((f) => f.id === T.b)
        expect(b?.shared_with).toEqual([
          expect.objectContaining({ id: idDe('admin') }),
        ])
      }
      if (perfil === 'admin') {
        const b = filas(r).find((f) => f.id === T.b)
        expect(b?.shared_with).toEqual([
          expect.objectContaining({ id: idDe('admin') }),
        ])
      }
    })

    it(`[${ETIQUETA[perfil]}] agenda_item_shares: la ve el autor del elemento y el propio destinatario (RB-X02, AP-10, AP-13)`, async () => {
      const r = await tabla(clienteDe(perfil), 'agenda_item_shares')
        .select('item_id, profile_id')
        .eq('item_id', T.b)
      const esperado = perfil === 'owner' || perfil === 'admin' ? 1 : 0
      expect(filas(r), describir(r)).toHaveLength(esperado)
    })
  }

  // -----------------------------------------------------------------------------------------------
  // 2. Colores y renglones de la lista diaria: solo dueño y administradores
  // -----------------------------------------------------------------------------------------------
  for (const nombre of ['agenda_employee_colors', 'agenda_staff_lines']) {
    const columna = nombre === 'agenda_staff_lines' ? 'id' : 'employee_id'
    const buscado = () =>
      nombre === 'agenda_staff_lines' ? T.linea : T.empleado
    for (const perfil of TODOS) {
      const ve = ADMINS.includes(perfil)
      it(`[${ETIQUETA[perfil]}] ${nombre}: ${ve ? 've la fila plantada' : 'cero filas o error de permisos'} (RB-X02, CB-15, AG-16, AG-23)`, async () => {
        const r = await tabla(clienteDe(perfil), nombre)
          .select(columna)
          .eq(columna, buscado())
        expect(filas(r), describir(r)).toHaveLength(ve ? 1 : 0)
      })
    }
  }

  // -----------------------------------------------------------------------------------------------
  // 3. Nadie escribe las tablas por PostgREST
  // -----------------------------------------------------------------------------------------------
  const ESCRITURAS: Array<{
    tabla: string
    insertar: () => Record<string, unknown>
    parche: Record<string, unknown>
    filtro: () => [string, string]
  }> = [
    {
      tabla: 'agenda_items',
      insertar: () => ({ kind: 'nota', month: MES, body: `${P}directo` }),
      parche: { body: `${P}editado` },
      filtro: () => ['id', T.a],
    },
    {
      tabla: 'agenda_item_shares',
      insertar: () => ({
        item_id: T.a,
        profile_id: idDe('admin'),
        shared_by: idDe('owner'),
      }),
      parche: { profile_id: idDe('adminSin') },
      filtro: () => ['item_id', T.b],
    },
    {
      tabla: 'agenda_employee_colors',
      insertar: () => ({ employee_id: c().ids.empleado2, border_color: 3 }),
      parche: { border_color: 4 },
      filtro: () => ['employee_id', T.empleado],
    },
    {
      tabla: 'agenda_staff_lines',
      insertar: () => ({
        employee_id: T.empleado,
        day: DIA,
        body: `${P}directo`,
      }),
      parche: { body: `${P}editado` },
      filtro: () => ['id', T.linea],
    },
  ]

  for (const e of ESCRITURAS) {
    for (const perfil of TODOS) {
      it(`[${ETIQUETA[perfil]}] ${e.tabla}: insertar, editar y borrar por PostgREST dan 42501 y no cambia nada (RB-X02, CB-17, AP-01)`, async () => {
        const cliente = clienteDe(perfil)
        const insertar = await tabla(cliente, e.tabla).insert(e.insertar())
        expect(codigo(insertar as never), describir(insertar)).toBe('42501')
        const [col, val] = e.filtro()
        const editar = await tabla(cliente, e.tabla)
          .update(e.parche)
          .eq(col, val)
        expect(codigo(editar as never), describir(editar)).toBe('42501')
        const borrar = await tabla(cliente, e.tabla).delete().eq(col, val)
        expect(codigo(borrar as never), describir(borrar)).toBe('42501')
      })
    }
  }

  it('nada se escribió por PostgREST: siguen los datos plantados (RB-X02, AP-01)', async () => {
    expect(await existe(T.a)).toBe(true)
    expect(await existe(T.b)).toBe(true)
    expect(await existe(T.c)).toBe(true)
    const { data } = await db()
      .from('agenda_items')
      .select('body')
      .eq('id', T.a)
      .single()
    expect(String(data?.body)).not.toContain('editado')
    expect(await destinatarios(T.b)).toEqual([idDe('admin')])
  })

  // -----------------------------------------------------------------------------------------------
  // 4. RPC de la Agenda: la puerta de rol (ids inexistentes: no se escribe nada)
  // -----------------------------------------------------------------------------------------------
  const nuevaNota = (extra: Record<string, unknown> = {}) => ({
    p_id: INEXISTENTE,
    p_kind: 'nota',
    p_month: MES,
    p_day: null,
    p_slot: null,
    p_position: null,
    p_fields: { body: `${P}puerta` },
    p_border_color: null,
    p_fill_color: null,
    ...extra,
  })
  const PUERTAS: Array<{
    rpc: string
    args: () => Record<string, unknown>
    pasa: string
  }> = [
    {
      rpc: 'save_agenda_item',
      args: () => nuevaNota(),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'delete_agenda_item',
      args: () => ({ p_id: INEXISTENTE }),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'set_agenda_item_resolved',
      args: () => ({ p_id: INEXISTENTE, p_resolved: true }),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'duplicate_agenda_item_to_next_month',
      args: () => ({ p_id: INEXISTENTE }),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'mark_agenda_item_client',
      args: () => ({ p_id: INEXISTENTE, p_client_id: INEXISTENTE }),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'share_agenda_item',
      args: () => ({ p_id: INEXISTENTE, p_profile_ids: [INEXISTENTE] }),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'unshare_agenda_item',
      args: () => ({ p_id: INEXISTENTE, p_profile_id: INEXISTENTE }),
      pasa: 'AGENDA_ITEM_NOT_FOUND',
    },
    {
      rpc: 'set_agenda_employee_color',
      args: () => ({ p_employee_id: INEXISTENTE, p_border: 1, p_fill: 1 }),
      pasa: 'EMPLOYEE_NOT_FOUND',
    },
    {
      rpc: 'set_agenda_employee_fixed_line',
      args: () => ({ p_employee_id: INEXISTENTE, p_text: 'e2e' }),
      pasa: 'EMPLOYEE_NOT_FOUND',
    },
    {
      rpc: 'save_agenda_staff_line',
      args: () => ({
        p_id: INEXISTENTE,
        p_employee_id: INEXISTENTE,
        p_day: DIA,
        p_body: `${P}puerta`,
        p_position: 0,
      }),
      pasa: 'STAFF_LINE_NOT_FOUND',
    },
    {
      rpc: 'delete_agenda_staff_line',
      args: () => ({ p_id: INEXISTENTE }),
      pasa: 'STAFF_LINE_NOT_FOUND',
    },
  ]

  for (const p of PUERTAS) {
    for (const perfil of TODOS) {
      const esperado = ADMINS.includes(perfil)
        ? p.pasa
        : perfil === 'anon'
          ? '42501'
          : 'FORBIDDEN'
      it(`[${ETIQUETA[perfil]}] ${p.rpc}: ${esperado} (solo dueño y administradores) (RB-X02, CB-17)`, async () => {
        const r = await llamar(clienteDe(perfil), p.rpc, p.args())
        expect(codigo(r), describir(r as never)).toBe(esperado)
      })
    }
  }

  // -----------------------------------------------------------------------------------------------
  // 5. Con datos: lo personal es de su autor
  // -----------------------------------------------------------------------------------------------
  it('[Administrador] el destinatario no elimina el elemento ajeno: FORBIDDEN y sigue ahí (RB-X02, AP-11)', async () => {
    const r = await llamar(clienteDe('admin'), 'delete_agenda_item', {
      p_id: T.b,
    })
    expect(codigo(r), describir(r as never)).toBe('FORBIDDEN')
    expect(await existe(T.b)).toBe(true)
  })

  it('[Administrador] el destinatario no puede sacar a otra persona de un elemento ajeno: FORBIDDEN (RB-X02, AP-13)', async () => {
    const r = await llamar(clienteDe('admin'), 'unshare_agenda_item', {
      p_id: T.b,
      p_profile_id: idDe('adminSin'),
    })
    expect(codigo(r), describir(r as never)).toBe('FORBIDDEN')
    expect(await destinatarios(T.b)).toEqual([idDe('admin')])
  })

  it('[Dueño] no ve lo personal de otro administrador: AGENDA_ITEM_NOT_FOUND al editar, resolver o eliminar la C, que no cambia (RB-X02, AP-01)', async () => {
    const dueno = clienteDe('owner')
    const editar = await llamar(
      dueno,
      'save_agenda_item',
      nuevaNota({ p_id: T.c, p_fields: { body: `${P}pisada` } }),
    )
    expect(codigo(editar), describir(editar as never)).toBe(
      'AGENDA_ITEM_NOT_FOUND',
    )
    const resolver = await llamar(dueno, 'set_agenda_item_resolved', {
      p_id: T.c,
      p_resolved: true,
    })
    expect(codigo(resolver), describir(resolver as never)).toBe(
      'AGENDA_ITEM_NOT_FOUND',
    )
    const eliminar = await llamar(dueno, 'delete_agenda_item', { p_id: T.c })
    expect(codigo(eliminar), describir(eliminar as never)).toBe(
      'AGENDA_ITEM_NOT_FOUND',
    )
    expect(await existe(T.c)).toBe(true)
    const { data } = await db()
      .from('agenda_items')
      .select('body')
      .eq('id', T.c)
      .single()
    expect(String(data?.body)).not.toContain('pisada')
  })

  it('[Administrador] el destinatario sí edita el elemento compartido (AP-11)', async () => {
    const r = await llamar(
      clienteDe('admin'),
      'save_agenda_item',
      nuevaNota({
        p_id: T.b,
        p_fields: { body: `${P}B-editada-por-el-destinatario` },
      }),
    )
    expect(codigo(r), describir(r as never)).toBe('OK')
    expect(fila(r).owner_id).toBe(idDe('owner'))
  })

  it('[Dueño] compartir con alguien que no es dueño ni administrador: AGENDA_SHARE_INVALID_RECIPIENT y no se comparte (RB-X02, AP-10)', async () => {
    const r = await llamar(clienteDe('owner'), 'share_agenda_item', {
      p_id: T.a,
      p_profile_ids: [c().ids.empleado1],
    })
    expect(codigo(r), describir(r as never)).toBe(
      'AGENDA_SHARE_INVALID_RECIPIENT',
    )
    expect(await destinatarios(T.a)).toEqual([])
  })
})
