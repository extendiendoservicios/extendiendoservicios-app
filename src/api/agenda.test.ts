import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fromMock, rpcMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { from: fromMock, rpc: rpcMock },
}))

const { fetchAgendaItems, mapAgendaViewRow, parseSharedWith, shareAgendaItem } =
  await import('./agenda')

function chain(result: unknown) {
  const c: Record<string, unknown> = {
    select: () => c,
    eq: () => c,
    order: () => c,
    then: (resolve: (v: unknown) => void, reject?: (r: unknown) => void) =>
      Promise.resolve(result).then(resolve, reject),
  }
  return c
}

beforeEach(() => {
  fromMock.mockReset()
  rpcMock.mockReset()
})

describe('v_agenda_items (P40)', () => {
  it('lee de la vista y mapea las columnas nulables, el autor y los destinatarios', async () => {
    fromMock.mockReturnValue(
      chain({
        data: [
          {
            id: 'a',
            kind: 'nota',
            month: '2026-11-01',
            position: null,
            resolved: null,
            budget: '1500',
            owner_id: 'u2',
            owner_name: 'María Gómez',
            shared_with: [{ id: 'u1', name: 'Ana Pérez' }],
          },
        ],
        error: null,
      }),
    )
    const items = await fetchAgendaItems('2026-11-01')
    expect(fromMock).toHaveBeenCalledWith('v_agenda_items')
    expect(items[0]).toMatchObject({
      id: 'a',
      kind: 'nota',
      position: 0,
      resolved: false,
      budget: 1500,
      ownerId: 'u2',
      ownerName: 'María Gómez',
      sharedWith: [{ id: 'u1', name: 'Ana Pérez' }],
    })
  })

  it('shared_with ausente o mal formado queda en lista vacía', () => {
    expect(parseSharedWith(null)).toEqual([])
    expect(parseSharedWith({ id: 'x' })).toEqual([])
    expect(
      parseSharedWith([{ id: 1 }, null, { id: 'ok', name: 'Juan' }]),
    ).toEqual([{ id: 'ok', name: 'Juan' }])
    expect(
      mapAgendaViewRow({ id: 'z', shared_with: null } as never).sharedWith,
    ).toEqual([])
  })

  it('shareAgendaItem traduce el hint del servidor', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        message: 'No podés compartirlo con esa persona.',
        hint: 'AGENDA_SHARE_INVALID_RECIPIENT',
      },
    })
    await expect(shareAgendaItem('a', ['x'])).rejects.toMatchObject({
      hint: 'AGENDA_SHARE_INVALID_RECIPIENT',
    })
  })
})
