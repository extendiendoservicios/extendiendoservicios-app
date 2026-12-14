import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fromMock, rpcMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { from: fromMock, rpc: rpcMock },
}))

const {
  fetchAgendaItems,
  mapAgendaViewRow,
  parseSharedWith,
  saveAgendaItem,
  setAgendaItemStatus,
  shareAgendaItem,
  toServerFields,
} = await import('./agenda')

beforeEach(() => {
  fromMock.mockReset()
  rpcMock.mockReset()
})

describe('get_agenda_month (P40, P44)', () => {
  it('lee el mes con la RPC, ordena y mapea estado, fechas y horario', async () => {
    rpcMock.mockResolvedValue({
      data: [
        {
          id: 'b',
          kind: 'nota',
          month: '2026-11-01',
          position: 2,
          status: 'cancelled',
          resolved: true,
          remind_from: '2026-12-15',
          remind_to: null,
          time_from: '09:00:00',
          time_to: '11:30:00',
        },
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
    })
    const items = await fetchAgendaItems('2026-12-01')
    expect(rpcMock).toHaveBeenCalledWith('get_agenda_month', {
      p_month: '2026-12-01',
    })
    expect(fromMock).not.toHaveBeenCalled()
    expect(items.map((item) => item.id)).toEqual(['a', 'b'])
    expect(items[0]).toMatchObject({
      position: 0,
      status: 'pending',
      resolved: false,
      budget: 1500,
      ownerId: 'u2',
      ownerName: 'María Gómez',
      sharedWith: [{ id: 'u1', name: 'Ana Pérez' }],
      remindFrom: null,
      timeFrom: null,
    })
    expect(items[1]).toMatchObject({
      status: 'cancelled',
      resolved: true,
      remindFrom: '2026-12-15',
      remindTo: null,
      timeFrom: '09:00',
      timeTo: '11:30',
    })
  })

  it('sin status usa resolved para el estado', () => {
    expect(mapAgendaViewRow({ id: 'x', resolved: true } as never).status).toBe(
      'done',
    )
  })

  it('traduce el hint del servidor', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: { message: 'x', details: '', hint: 'FORBIDDEN', code: 'P0001' },
    })
    await expect(fetchAgendaItems('2026-12-01')).rejects.toMatchObject({
      hint: 'FORBIDDEN',
    })
  })

  it('manda fechas y horario de la nota en p_fields y omite los vacíos', async () => {
    rpcMock.mockResolvedValue({
      data: { id: 'n', kind: 'nota', month: '2026-12-01' },
      error: null,
    })
    await saveAgendaItem({
      id: null,
      kind: 'nota',
      month: '2026-12-01',
      fields: {
        body: 'Hola',
        remindFrom: '2026-12-15',
        remindTo: null,
        timeFrom: '09:00',
        timeTo: '',
      },
      borderColor: null,
      fillColor: null,
    })
    expect(
      (rpcMock.mock.calls[0]?.[1] as { p_fields: unknown }).p_fields,
    ).toEqual({
      body: 'Hola',
      remind_from: '2026-12-15',
      time_from: '09:00',
    })
    expect(toServerFields({ remindTo: '2026-12-20', timeTo: '11:00' })).toEqual(
      { remind_to: '2026-12-20', time_to: '11:00' },
    )
  })

  it('INVALID_DATE_RANGE e INVALID_TIME_RANGE llegan como hint', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        message: 'Rango inválido',
        details: '',
        hint: 'INVALID_DATE_RANGE',
        code: 'P0001',
      },
    })
    await expect(
      saveAgendaItem({
        id: 'n',
        kind: 'nota',
        month: '2026-12-01',
        fields: { body: 'x' },
        borderColor: null,
        fillColor: null,
      }),
    ).rejects.toMatchObject({ hint: 'INVALID_DATE_RANGE' })
  })

  it('setAgendaItemStatus llama a set_agenda_item_status', async () => {
    rpcMock.mockResolvedValue({
      data: { id: 'n', kind: 'nota', month: '2026-12-01', status: 'done' },
      error: null,
    })
    const item = await setAgendaItemStatus('n', 'done')
    expect(rpcMock).toHaveBeenCalledWith('set_agenda_item_status', {
      p_id: 'n',
      p_status: 'done',
    })
    expect(item).toMatchObject({ status: 'done', resolved: true })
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
