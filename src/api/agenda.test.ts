import { beforeEach, describe, expect, it, vi } from 'vitest'

const { fromMock, rpcMock } = vi.hoisted(() => ({
  fromMock: vi.fn(),
  rpcMock: vi.fn(),
}))

vi.mock('@/lib/supabase', () => ({
  supabase: { from: fromMock, rpc: rpcMock },
}))

const {
  createAgendaSeries,
  deleteAgendaSeriesFrom,
  fetchAgendaItems,
  fetchAgendaSeries,
  mapAgendaViewRow,
  parseSharedWith,
  previewAgendaSeries,
  saveAgendaItem,
  seriesRuleToArgs,
  setAgendaItemStatus,
  shareAgendaItem,
  toServerFields,
  updateAgendaSeriesFrom,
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

const weeklyRule = {
  mode: 'weekly' as const,
  start: '2026-12-28',
  end: null,
  weekdays: [4, 1],
  weeksOfMonth: [2, 1],
  dates: [],
  includeHolidays: true,
}

describe('series de la Agenda (0100, P45)', () => {
  it('seriesRuleToArgs ordena y omite lo que no aplica al modo', () => {
    expect(seriesRuleToArgs(weeklyRule)).toEqual({
      p_mode: 'weekly',
      p_include_holidays: true,
      p_start: '2026-12-28',
      p_weekdays: [1, 4],
      p_weeks_of_month: [1, 2],
    })
    expect(
      seriesRuleToArgs({
        mode: 'days',
        start: '2026-12-01',
        end: null,
        weekdays: [1],
        weeksOfMonth: null,
        dates: ['2027-01-05', '2026-12-30', '2026-12-30'],
        includeHolidays: false,
      }),
    ).toEqual({
      p_mode: 'days',
      p_include_holidays: false,
      p_dates: ['2026-12-30', '2027-01-05'],
    })
  })

  it('sin semanas elegidas no manda p_weeks_of_month (todas las semanas)', () => {
    const args = seriesRuleToArgs({ ...weeklyRule, weeksOfMonth: null })
    expect(args).not.toHaveProperty('p_weeks_of_month')
    expect(args).not.toHaveProperty('p_end')
  })

  it('previewAgendaSeries mapea fechas, feriados y feriados salteados', async () => {
    rpcMock.mockResolvedValue({
      data: {
        open_ended: true,
        count: 2,
        dates: [
          {
            date: '2026-12-24',
            weekday: 4,
            is_holiday: false,
            holiday_name: null,
          },
          {
            date: '2026-12-25',
            weekday: 5,
            is_holiday: true,
            holiday_name: 'Navidad',
          },
        ],
        holidays_skipped: [{ date: '2027-01-01', name: 'Año Nuevo' }],
        generated_until: '2027-12-23',
        max_dates: 400,
      },
      error: null,
    })
    const preview = await previewAgendaSeries(weeklyRule)
    expect(rpcMock).toHaveBeenCalledWith(
      'preview_agenda_series',
      expect.objectContaining({ p_mode: 'weekly', p_weekdays: [1, 4] }),
    )
    expect(preview.openEnded).toBe(true)
    expect(preview.dates[1]).toEqual({
      date: '2026-12-25',
      weekday: 5,
      isHoliday: true,
      holidayName: 'Navidad',
    })
    expect(preview.holidaysSkipped).toEqual([
      { date: '2027-01-01', name: 'Año Nuevo' },
    ])
  })

  it('previewAgendaSeries traduce el hint del servidor', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        message: 'La repetición genera más de 400 fechas. Acortá el período.',
        details: '',
        hint: 'SERIES_TOO_MANY',
        code: 'P0001',
      },
    })
    await expect(previewAgendaSeries(weeklyRule)).rejects.toMatchObject({
      hint: 'SERIES_TOO_MANY',
    })
  })

  it('createAgendaSeries desde cero manda los seis campos y los colores', async () => {
    rpcMock.mockResolvedValue({
      data: {
        series_id: 's1',
        count: 12,
        first_day: '2026-12-28',
        last_day: '2027-12-20',
        open_ended: true,
      },
      error: null,
    })
    const result = await createAgendaSeries({
      rule: weeklyRule,
      fields: { workType: 'Reunión', timeText: '8:30', place: '' },
      borderColor: 3,
      fillColor: null,
    })
    const [name, args] = rpcMock.mock.calls[0] as [
      string,
      Record<string, unknown>,
    ]
    expect(name).toBe('create_agenda_series')
    expect(args.p_fields).toEqual({ work_type: 'Reunión', time_text: '8:30' })
    expect(args.p_border_color).toBe(3)
    expect(args).not.toHaveProperty('p_fill_color')
    expect(args).not.toHaveProperty('p_from_item_id')
    expect(result).toMatchObject({ seriesId: 's1', count: 12, openEnded: true })
  })

  it('createAgendaSeries desde un evento existente solo manda p_from_item_id', async () => {
    rpcMock.mockResolvedValue({
      data: { series_id: 's2', count: 3, open_ended: false },
      error: null,
    })
    await createAgendaSeries({
      rule: weeklyRule,
      fields: { workType: 'ignorado' },
      fromItemId: 'item-9',
    })
    const args = rpcMock.mock.calls[0]?.[1] as Record<string, unknown>
    expect(args.p_from_item_id).toBe('item-9')
    expect(args).not.toHaveProperty('p_fields')
  })

  it('updateAgendaSeriesFrom reemplaza los campos y los colores (null si no hay)', async () => {
    rpcMock.mockResolvedValue({
      data: { series_id: 's1', updated: 4, skipped: 1 },
      error: null,
    })
    const result = await updateAgendaSeriesFrom({
      itemId: 'i1',
      fields: { workType: 'Turno', observation: 'Llevar llaves' },
      borderColor: null,
      fillColor: 5,
    })
    expect(rpcMock).toHaveBeenCalledWith('update_agenda_series_from', {
      p_item_id: 'i1',
      p_fields: { work_type: 'Turno', observation: 'Llevar llaves' },
      p_border_color: null,
      p_fill_color: 5,
    })
    expect(result).toEqual({ updated: 4, skipped: 1 })
  })

  it('deleteAgendaSeriesFrom devuelve cuántos borró y cuántos conservó', async () => {
    rpcMock.mockResolvedValue({
      data: { series_id: 's1', deleted: 3, kept: 2, series_deleted: false },
      error: null,
    })
    expect(await deleteAgendaSeriesFrom('i1')).toEqual({
      deleted: 3,
      kept: 2,
      seriesDeleted: false,
    })
    expect(rpcMock).toHaveBeenCalledWith('delete_agenda_series_from', {
      p_item_id: 'i1',
    })
  })

  it('fetchAgendaSeries mapea el resumen', async () => {
    rpcMock.mockResolvedValue({
      data: {
        id: 's1',
        mode: 'weekly',
        starts_on: '2026-12-28',
        ends_on: null,
        open_ended: true,
        weekdays: [1, 4],
        weeks_of_month: null,
        custom_dates: null,
        include_holidays: false,
        owner_id: 'u1',
        items_count: 20,
        pending_count: 18,
      },
      error: null,
    })
    expect(await fetchAgendaSeries('s1')).toMatchObject({
      mode: 'weekly',
      openEnded: true,
      weekdays: [1, 4],
      weeksOfMonth: [],
      customDates: [],
      includeHolidays: false,
      itemsCount: 20,
      pendingCount: 18,
    })
  })

  it('el seriesId de la vista llega al evento', () => {
    expect(
      mapAgendaViewRow({ id: 'a', kind: 'evento', series_id: 's1' } as never)
        .seriesId,
    ).toBe('s1')
  })
})
