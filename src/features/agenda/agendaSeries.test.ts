import { describe, expect, it } from 'vitest'
import { makeAgendaItem } from './components/agendaTestUtils'
import {
  canRepeatItem,
  createdSeriesToast,
  defaultRepeatState,
  isInSeries,
  maxSeriesEndDate,
  previewDateList,
  repeatStateError,
  repeatStateToRule,
  ruleKey,
  seriesDeleteToast,
  seriesSummaryText,
  seriesUpdateToast,
} from './agendaSeries'

const base = {
  openEnded: false,
  endsOn: null,
  weekdays: [],
  weeksOfMonth: [],
  customDates: [],
}

describe('estado inicial de «Repetir»', () => {
  it('arranca por semana con el día del evento, todas las semanas y feriados incluidos', () => {
    // 2026-12-24 es jueves.
    expect(defaultRepeatState('2026-12-24')).toEqual({
      mode: 'weekly',
      weekdays: ['4'],
      weeksMode: 'all',
      weeksOfMonth: [],
      end: '',
      openEnded: false,
      dates: [],
      includeHolidays: true,
    })
  })

  it('sin fecha no marca ningún día', () => {
    expect(defaultRepeatState('').weekdays).toEqual([])
  })
})

describe('validación de la regla', () => {
  const start = '2026-12-24'
  const ok = { ...defaultRepeatState(start), end: '2027-03-01' }

  it('una regla completa no tiene motivo de bloqueo', () => {
    expect(repeatStateError(ok, start)).toBeNull()
    expect(
      repeatStateError({ ...ok, end: '', openEnded: true }, start),
    ).toBeNull()
  })

  it('pide al menos un día de la semana', () => {
    expect(repeatStateError({ ...ok, weekdays: [] }, start)).toBe(
      'Elegí al menos un día de la semana.',
    )
  })

  it('con «solo algunas semanas» pide elegir alguna', () => {
    expect(
      repeatStateError({ ...ok, weeksMode: 'some', weeksOfMonth: [] }, start),
    ).toBe('Elegí al menos una semana del mes.')
    expect(
      repeatStateError(
        { ...ok, weeksMode: 'some', weeksOfMonth: ['1', '5'] },
        start,
      ),
    ).toBeNull()
  })

  it('pide «Hasta» o «Sin fecha de fin»', () => {
    expect(repeatStateError({ ...ok, end: '' }, start)).toMatch(
      /Sin fecha de fin/,
    )
  })

  it('«Hasta» no puede ser anterior ni pasar de 24 meses', () => {
    expect(repeatStateError({ ...ok, end: '2026-12-01' }, start)).toMatch(
      /no puede ser anterior/,
    )
    expect(maxSeriesEndDate(start)).toBe('2028-12-24')
    expect(repeatStateError({ ...ok, end: '2028-12-24' }, start)).toBeNull()
    expect(repeatStateError({ ...ok, end: '2028-12-25' }, start)).toMatch(
      /24 meses/,
    )
  })

  it('sin fecha del evento no se puede repetir por semana', () => {
    expect(repeatStateError(ok, '')).toBe('Elegí la fecha del evento.')
  })

  it('días sueltos: al menos uno y hasta 100', () => {
    const days = { ...ok, mode: 'days' as const }
    expect(repeatStateError(days, start)).toBe(
      'Marcá al menos un día en el calendario.',
    )
    expect(
      repeatStateError({ ...days, dates: ['2026-12-30'] }, start),
    ).toBeNull()
    const many = Array.from(
      { length: 101 },
      (_, index) =>
        `2027-01-${String((index % 28) + 1).padStart(2, '0')}-${index}`,
    )
    expect(repeatStateError({ ...days, dates: many }, start)).toBe(
      'Podés marcar hasta 100 días sueltos.',
    )
  })
})

describe('de estado a regla', () => {
  it('por semana: días como números, todas las semanas = null, sin fin = null', () => {
    const rule = repeatStateToRule(
      {
        ...defaultRepeatState('2026-12-24'),
        weekdays: ['1', '4'],
        openEnded: true,
      },
      '2026-12-24',
    )
    expect(rule).toMatchObject({
      mode: 'weekly',
      start: '2026-12-24',
      end: null,
      weekdays: [1, 4],
      weeksOfMonth: null,
      includeHolidays: true,
    })
  })

  it('por semana con algunas semanas y fin', () => {
    const rule = repeatStateToRule(
      {
        ...defaultRepeatState('2026-12-24'),
        weeksMode: 'some',
        weeksOfMonth: ['1', '5'],
        end: '2027-06-30',
      },
      '2026-12-24',
    )
    expect(rule.weeksOfMonth).toEqual([1, 5])
    expect(rule.end).toBe('2027-06-30')
  })

  it('días sueltos: ordena y no repite', () => {
    const rule = repeatStateToRule(
      {
        ...defaultRepeatState('2026-12-24'),
        mode: 'days',
        dates: ['2027-01-05', '2026-12-30', '2026-12-30'],
        includeHolidays: false,
      },
      '2026-12-24',
    )
    expect(rule).toMatchObject({
      mode: 'days',
      start: null,
      dates: ['2026-12-30', '2027-01-05'],
      includeHolidays: false,
    })
  })

  it('la clave de la regla no depende del orden', () => {
    const one = repeatStateToRule(
      {
        ...defaultRepeatState('2026-12-24'),
        weekdays: ['4', '1'],
        end: '2027-01-31',
      },
      '2026-12-24',
    )
    const two = repeatStateToRule(
      {
        ...defaultRepeatState('2026-12-24'),
        weekdays: ['1', '4'],
        end: '2027-01-31',
      },
      '2026-12-24',
    )
    expect(ruleKey(one)).toBe(ruleKey(two))
  })
})

describe('vista previa', () => {
  const dates = Array.from({ length: 11 }, (_, index) => ({
    date: `2026-12-${String(index + 1).padStart(2, '0')}`,
    weekday: 0,
    isHoliday: false,
    holidayName: null,
  }))

  it('muestra las primeras fechas y cuántas quedan', () => {
    const { shown, more } = previewDateList({ dates })
    expect(shown).toHaveLength(8)
    expect(more).toBe(3)
  })

  it('con pocas fechas no sobra nada', () => {
    expect(previewDateList({ dates: dates.slice(0, 3) }).more).toBe(0)
  })
})

describe('resumen de la serie', () => {
  it('por semana sin fin', () => {
    expect(
      seriesSummaryText({
        ...base,
        mode: 'weekly',
        weekdays: [4, 1],
        openEnded: true,
      }),
    ).toBe('Se repite los lunes y jueves, sin fecha de fin')
  })

  it('tres días y con fecha de fin', () => {
    expect(
      seriesSummaryText({
        ...base,
        mode: 'weekly',
        weekdays: [0, 3, 5],
        endsOn: '2027-03-31',
      }),
    ).toMatch(/^Se repite los miércoles, viernes y domingos, hasta el /)
  })

  it('solo algunas semanas del mes', () => {
    expect(
      seriesSummaryText({
        ...base,
        mode: 'weekly',
        weekdays: [1],
        weeksOfMonth: [5, 1],
        openEnded: true,
      }),
    ).toBe(
      'Se repite los lunes, solo las semanas 1.ª y última del mes, sin fecha de fin',
    )
  })

  it('días sueltos', () => {
    expect(
      seriesSummaryText({
        ...base,
        mode: 'days',
        customDates: ['2026-12-30', '2027-01-05', '2027-01-12'],
      }),
    ).toMatch(/^Se repite en 3 días sueltos, hasta el /)
    expect(
      seriesSummaryText({ ...base, mode: 'days', customDates: ['2026-12-30'] }),
    ).toBe('Se repite en 1 día suelto')
  })
})

describe('quién puede repetir y qué se oculta', () => {
  it('solo el autor repite un evento que todavía no se repite', () => {
    expect(canRepeatItem(makeAgendaItem(), 'u1')).toBe(true)
    expect(canRepeatItem(makeAgendaItem({ ownerId: 'u2' }), 'u1')).toBe(false)
  })

  it('no se repite lo que ya tiene serie ni lo que no es un evento', () => {
    expect(canRepeatItem(makeAgendaItem({ seriesId: 's1' }), 'u1')).toBe(false)
    expect(canRepeatItem(makeAgendaItem({ kind: 'nota' }), 'u1')).toBe(false)
  })

  it('isInSeries', () => {
    expect(isInSeries(makeAgendaItem({ seriesId: 's1' }))).toBe(true)
    expect(isInSeries(makeAgendaItem())).toBe(false)
  })
})

describe('avisos', () => {
  it('al crear', () => {
    expect(createdSeriesToast({ count: 1, openEnded: false }, false)).toBe(
      'Agregamos 1 evento.',
    )
    expect(createdSeriesToast({ count: 12, openEnded: true }, true)).toBe(
      'Listo: sumamos 12 repeticiones. Los siguientes se agregan solos.',
    )
  })

  it('al editar y al eliminar aclaran lo que no se tocó', () => {
    expect(seriesUpdateToast(3, 0)).toBe('Cambiamos 3 eventos.')
    expect(seriesUpdateToast(1, 2)).toMatch(/\(2\) quedaron como estaban/)
    expect(seriesDeleteToast(4, 1)).toMatch(/Eliminamos 4 eventos\. .*\(1\)/)
  })
})
