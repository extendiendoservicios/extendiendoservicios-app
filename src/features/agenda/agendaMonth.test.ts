import { describe, expect, it } from 'vitest'
import type { AgendaItem } from '@/api/agenda'
import {
  buildAgendaGrid,
  daysWithEvents,
  eventSummary,
  groupEventsByDay,
  groupNewBySlot,
  leadingTimeMinutes,
  notesOf,
  sortEventsByTime,
  monthStartIso,
} from './agendaMonth'

function item(overrides: Partial<AgendaItem>): AgendaItem {
  return {
    id: 'i',
    kind: 'evento',
    month: '2026-11-01',
    day: null,
    slot: null,
    position: 0,
    workType: null,
    timeText: null,
    place: null,
    clientPerson: null,
    people: null,
    placeName: null,
    clientName: null,
    address: null,
    daysHours: null,
    budget: null,
    observation: null,
    body: null,
    status: 'pending',
    resolved: false,
    remindFrom: null,
    remindTo: null,
    timeFrom: null,
    timeTo: null,
    borderColor: null,
    fillColor: null,
    clientId: null,
    seriesId: null,
    ownerId: 'u1',
    ownerName: 'Yo',
    sharedWith: [],
    ...overrides,
  }
}

describe('grilla del mes de la Agenda', () => {
  it('arma semanas de lunes a domingo con el número de día automático', () => {
    const weeks = buildAgendaGrid(2026, 11, [])
    // Noviembre de 2026 empieza un domingo: la primera semana arranca el lunes 26 de octubre.
    expect(weeks[0]?.[0]?.date).toBe('2026-10-26')
    expect(weeks[0]?.[6]?.date).toBe('2026-11-01')
    expect(weeks.every((week) => week.length === 7)).toBe(true)
    expect(weeks[0]?.[0]?.isCurrentMonth).toBe(false)
    expect(weeks[0]?.[6]?.dayNumber).toBe(1)
    expect(weeks[0]?.[6]?.isCurrentMonth).toBe(true)
  })

  it('pone cada evento en su día y marca los feriados', () => {
    const items = [
      item({ id: 'a', day: '2026-11-03', workType: 'Reunión' }),
      item({ id: 'b', day: '2026-11-03', workType: 'Turno' }),
      item({ id: 'c', day: '2026-11-20', workType: 'Final de obra' }),
    ]
    const weeks = buildAgendaGrid(
      2026,
      11,
      items,
      new Map([['2026-11-23', 'Día de la Soberanía Nacional']]),
    )
    const days = weeks.flat()
    expect(days.find((d) => d.date === '2026-11-03')?.events).toHaveLength(2)
    expect(days.find((d) => d.date === '2026-11-20')?.events).toHaveLength(1)
    const holiday = days.find((d) => d.date === '2026-11-23')
    expect(holiday?.isHoliday).toBe(true)
    expect(holiday?.holidayName).toBe('Día de la Soberanía Nacional')
    expect(days.find((d) => d.date === '2026-11-24')?.isHoliday).toBe(false)
  })

  it('muestra hasta el máximo y cuenta el «+N» del resto', () => {
    const items = Array.from({ length: 5 }, (_, index) =>
      item({ id: `e${index}`, day: '2026-11-10', workType: `E${index}` }),
    )
    const day = buildAgendaGrid(2026, 11, items)
      .flat()
      .find((d) => d.date === '2026-11-10')
    expect(day?.shownEvents).toHaveLength(3)
    expect(day?.hiddenCount).toBe(2)
  })

  it('no pone eventos en los días de los meses vecinos', () => {
    const items = [item({ day: '2026-10-30', workType: 'Otro mes' })]
    const day = buildAgendaGrid(2026, 11, items)
      .flat()
      .find((d) => d.date === '2026-10-30')
    expect(day?.events).toHaveLength(0)
  })

  it('lista los días con eventos en orden para el celular', () => {
    const items = [
      item({ id: 'b', day: '2026-11-20', workType: 'B' }),
      item({ id: 'a', day: '2026-11-03', workType: 'A' }),
      item({ id: 'n', kind: 'nota', body: 'Nota' }),
    ]
    expect(daysWithEvents(items).map((d) => d.date)).toEqual([
      '2026-11-03',
      '2026-11-20',
    ])
  })

  it('reparte los nuevos en siete columnas', () => {
    const columns = groupNewBySlot([
      item({ id: 'x', kind: 'nuevo', slot: 0, placeName: 'X' }),
      item({ id: 'y', kind: 'nuevo', slot: 6, placeName: 'Y' }),
      item({ id: 'z', kind: 'nuevo', slot: 6, placeName: 'Z' }),
    ])
    expect(columns).toHaveLength(7)
    expect(columns[0]).toHaveLength(1)
    expect(columns[6]?.map((i) => i.id)).toEqual(['y', 'z'])
    expect(columns[3]).toHaveLength(0)
  })

  it('resume un evento y arma el primer día del mes', () => {
    expect(
      eventSummary(
        item({ timeText: '08:00', workType: 'Reunión', place: 'Oficina' }),
      ),
    ).toBe('08:00 · Reunión · Oficina')
    expect(eventSummary(item({ observation: 'Llevar llaves' }))).toBe(
      'Llevar llaves',
    )
    expect(monthStartIso(2026, 3)).toBe('2026-03-01')
  })
})

describe('hora de los eventos (P44, D-05)', () => {
  it('reconoce una hora al principio del campo', () => {
    expect(leadingTimeMinutes('9')).toBe(540)
    expect(leadingTimeMinutes('9:30')).toBe(570)
    expect(leadingTimeMinutes('09:30 h')).toBe(570)
    expect(leadingTimeMinutes('9.30')).toBe(570)
    expect(leadingTimeMinutes(' 14 a 16')).toBe(840)
  })

  it('no inventa horas', () => {
    expect(leadingTimeMinutes(null)).toBeNull()
    expect(leadingTimeMinutes('')).toBeNull()
    expect(leadingTimeMinutes('a la mañana')).toBeNull()
    expect(leadingTimeMinutes('2026')).toBeNull()
    expect(leadingTimeMinutes('25:00')).toBeNull()
    expect(leadingTimeMinutes('9:75')).toBeNull()
  })

  it('ordena por hora, deja sin hora después y mantiene el orden de los demás', () => {
    const events = [
      item({ id: 'libre1', timeText: 'a la tarde' }),
      item({ id: 'tarde', timeText: '14:00' }),
      item({ id: 'vacio' }),
      item({ id: 'temprano', timeText: '9' }),
      item({ id: 'igual', timeText: '14' }),
    ]
    expect(sortEventsByTime(events).map((event) => event.id)).toEqual([
      'temprano',
      'tarde',
      'igual',
      'libre1',
      'vacio',
    ])
    // No toca la lista original.
    expect(events[0]?.id).toBe('libre1')
  })

  it('cada día queda ordenado en la grilla', () => {
    const items = [
      item({ id: 'b', day: '2026-11-13', timeText: '15' }),
      item({ id: 'a', day: '2026-11-13', timeText: '8:30' }),
    ]
    expect(
      groupEventsByDay(items)
        .get('2026-11-13')
        ?.map((event) => event.id),
    ).toEqual(['a', 'b'])
    const week = buildAgendaGrid(2026, 11, items).flat()
    expect(
      week.find((day) => day.date === '2026-11-13')?.events.map((e) => e.id),
    ).toEqual(['a', 'b'])
  })
})

describe('orden de las notas (P44, D-03)', () => {
  const note = (overrides: Partial<AgendaItem>) =>
    item({ kind: 'nota', ...overrides })

  it('con fecha primero (desde, sin hora antes que con hora), después sin fecha por posición; lo cerrado al final de cada grupo', () => {
    const notes = [
      note({ id: 'sin2', position: 2 }),
      note({ id: 'sin1', position: 1 }),
      note({ id: 'hora', remindFrom: '2026-12-15', timeFrom: '08:00' }),
      note({ id: 'sinhora', remindFrom: '2026-12-15' }),
      note({ id: 'antes', remindFrom: '2026-12-10', timeFrom: '18:00' }),
      note({
        id: 'cerrada',
        remindFrom: '2026-12-01',
        status: 'cancelled',
        resolved: true,
      }),
      note({ id: 'cerradasin', position: 0, status: 'done', resolved: true }),
      item({ id: 'evento', day: '2026-12-01' }),
    ]
    expect(notesOf(notes).map((n) => n.id)).toEqual([
      'antes',
      'sinhora',
      'hora',
      'cerrada',
      'sin1',
      'sin2',
      'cerradasin',
    ])
  })
})
