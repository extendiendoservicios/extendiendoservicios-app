import { describe, expect, it } from 'vitest'
import { at, makeAssignment, NOW } from '@/features/dashboard/fixtures'
import {
  makeWorkday,
  makeWorkdaySupervision,
} from '@/features/geo/coordinatorFixtures'
import {
  ATTENDANCE_AND_WORKDAYS_TITLE,
  buildAttendanceEntries,
  buildAttendanceSheet,
  buildWorkdaysSection,
  sumWorkdayMinutes,
  SUPERVISIONS_SHEET_NOTE,
  workdaySupervisionsSummary,
  WORKDAYS_CONSENT_TEXT,
  WORKDAYS_SHEET_TITLE,
} from './detailSheet'

const coordinator = {
  name: 'Sofía Ruiz',
  dni: '28111222',
  employeeNumber: 7,
  roleLabels: ['Coordinador'],
  signerLabel: 'Coordinador',
}

describe('hoja de jornadas del coordinador (CJ-13, CJ-14, CJ-19)', () => {
  it('una fila sombreada por día y, debajo, sus supervisiones en sus columnas (P42.1)', () => {
    const section = buildWorkdaysSection(
      [makeWorkday()],
      'Total del período',
      undefined,
      undefined,
      { s1: ['Ana Pérez', 'Luz Gómez'] },
    )

    expect(section.columns.map((column) => column.header)).toEqual([
      'Fecha',
      'Detalle',
      'Personal supervisado',
      'Inicio',
      'Fin',
      'Pausas',
      'Duración',
      'Horas netas',
    ])
    expect(section.rows).toEqual([
      {
        key: 'workday-w1',
        date: '21 oct 2026',
        detail: 'Jornada\n1 supervisión, 45 min',
        supervised: '—',
        start: '08:00',
        end: '17:00',
        pauses: '12:00 a 12:30 (30 min) — Almuerzo',
        duration: '9 h',
        hours: '8 h 30 min',
      },
      {
        key: 'supervision-sup1',
        date: 'Supervisión',
        detail: 'Logística Central · Munro',
        supervised: 'Ana Pérez, Luz Gómez',
        start: '10:00',
        end: '10:45',
        pauses: '',
        duration: '45 min',
        hours: '',
      },
    ])
    expect(section.spans).toEqual({})
    expect(section.shadedRows).toEqual({ 'workday-w1': true })
    expect(section.cellTones?.['supervision-sup1']?.date).toBe('muted')
    expect(section.hasSupervisions).toBe(true)
    expect(section.footer).toEqual({
      label: 'Total del período',
      value: '8 h 30 min',
    })
  })

  it('el resumen de la jornada suma las duraciones, usa singular y plural y se omite sin supervisiones', () => {
    expect(
      workdaySupervisionsSummary([
        makeWorkdaySupervision({ supervisionId: 'a', durationMinutes: 90 }),
        makeWorkdaySupervision({ supervisionId: 'b', durationMinutes: 70 }),
      ]),
    ).toBe('2 supervisiones, 2 h 40 min')
    const section = buildWorkdaysSection(
      [makeWorkday({ supervisions: [] })],
      'Total',
    )
    expect(section.rows[0]?.detail).toBe('Jornada')
    expect(section.hasSupervisions).toBe(false)
  })

  it('ordena las supervisiones por hora de inicio y marca «—» sin personal, sin fin o sin inicio', () => {
    const section = buildWorkdaysSection(
      [
        makeWorkday({
          supervisions: [
            makeWorkdaySupervision({
              supervisionId: 'tarde',
              checkInAt: '2026-10-21T16:00:00Z',
              checkOutAt: null,
              durationMinutes: null,
            }),
            makeWorkdaySupervision({
              supervisionId: 'temprano',
              checkInAt: '2026-10-21T12:00:00Z',
            }),
          ],
        }),
      ],
      'Total',
    )
    expect(section.rows.map((row) => row.key)).toEqual([
      'workday-w1',
      'supervision-temprano',
      'supervision-tarde',
    ])
    expect(section.rows[2]).toMatchObject({
      supervised: '—',
      start: '13:00',
      end: '—',
      duration: '—',
    })
  })

  it('las horas son las de la jornada: el tiempo de las supervisiones no suma (CJ-14)', () => {
    const workdays = [
      makeWorkday({
        id: 'w1',
        workedMinutes: 480,
        supervisions: [
          makeWorkdaySupervision({ supervisionId: 'a', durationMinutes: 90 }),
          makeWorkdaySupervision({ supervisionId: 'b', durationMinutes: 60 }),
        ],
      }),
      makeWorkday({ id: 'w2', workDate: '2026-10-22', workedMinutes: 120 }),
    ]
    expect(sumWorkdayMinutes(workdays)).toBe(600)
    const sheet = buildAttendanceSheet({
      person: coordinator,
      from: '2026-10-01',
      to: '2026-10-31',
      entries: [],
      includeServices: false,
      workdays,
    })
    expect(sheet.totalMinutes).toBe(600)
    expect(sheet.sections).toHaveLength(1)
    expect(sheet.grandTotal).toBeUndefined()
    expect(sheet.title).toBe(WORKDAYS_SHEET_TITLE)
    expect(sheet.consentText).toBe(WORKDAYS_CONSENT_TEXT)
    expect(sheet.signers).toEqual([
      'Responsable (administración)',
      'Coordinador',
    ])
    expect(sheet.facts).toContainEqual({ label: 'Jornadas', value: '2' })
  })

  it('marca las jornadas cerradas automáticamente y las corregidas, y la que sigue en curso', () => {
    const section = buildWorkdaysSection(
      [
        makeWorkday({
          id: 'w1',
          autoClosed: true,
          autoCloseWarning: true,
          supervisions: [],
        }),
        makeWorkday({
          id: 'w2',
          workDate: '2026-10-22',
          autoClosed: true,
          corrected: true,
          supervisions: [],
        }),
        makeWorkday({
          id: 'w3',
          workDate: '2026-10-23',
          corrected: true,
          endedAt: null,
          state: 'running',
          pauses: [],
          supervisions: [],
        }),
      ],
      'Total del período',
    )
    expect(section.rows.map((row) => row.detail)).toEqual([
      'Jornada · Cerrada automáticamente',
      'Jornada · Cerrada automáticamente · Corregida',
      'Jornada · Corregida',
    ])
    expect(section.rows[2]).toMatchObject({
      end: 'En curso',
      pauses: '—',
      duration: '—',
    })
  })

  it('una supervisión sin cerrar o todavía abierta lo dice', () => {
    const section = buildWorkdaysSection(
      [
        makeWorkday({
          supervisions: [
            makeWorkdaySupervision({ supervisionId: 'a', unclosed: true }),
            makeWorkdaySupervision({
              supervisionId: 'b',
              checkOutAt: null,
              durationMinutes: 12,
            }),
          ],
        }),
      ],
      'Total del período',
    )
    expect(section.rows[1]?.detail).toBe(
      'Logística Central · Munro\nSin cerrar',
    )
    expect(section.cellTones?.['supervision-a']?.detail).toBe('warning')
    expect(section.rows[2]).toMatchObject({
      start: '10:00',
      end: '—',
      duration: '12 min',
    })
  })

  it('una pausa abierta y una reapertura se muestran con su motivo', () => {
    const section = buildWorkdaysSection(
      [
        makeWorkday({
          supervisions: [],
          pauses: [
            {
              type: 'reopened',
              pauseEventId: 'p1',
              resumeEventId: 'r1',
              startsAt: '2026-10-21T15:00:00Z',
              endsAt: '2026-10-21T16:00:00Z',
              minutes: 60,
              reason: 'Jornada reabierta',
              corrected: false,
            },
            {
              type: 'pause',
              pauseEventId: 'p2',
              resumeEventId: null,
              startsAt: '2026-10-21T18:00:00Z',
              endsAt: null,
              minutes: 5,
              reason: null,
              corrected: false,
            },
          ],
        }),
      ],
      'Total del período',
    )
    expect(section.rows[0]?.pauses).toBe(
      '12:00 a 13:00 (1 h) — Jornada reabierta; desde 15:00',
    )
  })
})

describe('persona con dos roles (CJ-34)', () => {
  it('lleva una sección por rol, cada una con su total, y la suma al final', () => {
    const entries = buildAttendanceEntries([
      makeAssignment({
        id: 'a1',
        shiftDate: '2026-10-20',
        checkInAt: at('08:00'),
        checkOutAt: at('12:00'),
        workedMinutes: 240,
      }),
    ])
    const sheet = buildAttendanceSheet({
      person: {
        ...coordinator,
        roleLabels: ['Empleado', 'Coordinador'],
        signerLabel: 'Empleado y coordinador',
      },
      from: '2026-10-01',
      to: '2026-10-31',
      entries,
      workdays: [makeWorkday({ workedMinutes: 480 })],
      now: NOW,
    })

    expect(sheet.title).toBe(ATTENDANCE_AND_WORKDAYS_TITLE)
    expect(sheet.sections.map((section) => section.key)).toEqual([
      'services',
      'workdays',
    ])
    expect(sheet.sections.map((section) => section.heading)).toEqual([
      'Turnos como empleado',
      'Jornadas como coordinador',
    ])
    expect(sheet.sections.map((section) => section.footer)).toEqual([
      { label: 'Total como empleado', value: '4 h' },
      { label: 'Total como coordinador', value: '8 h' },
    ])
    expect(sheet.grandTotal).toEqual({
      label: 'Total general (empleado y coordinador)',
      value: '12 h',
    })
    expect(sheet.totalMinutes).toBe(720)
  })

  it('con supervisiones, la hoja suma la nota de que no se suman al total; sin ellas, no (D-07)', () => {
    const base = {
      person: coordinator,
      from: '2026-10-01',
      to: '2026-10-31',
      entries: [],
      includeServices: false,
    }
    const con = buildAttendanceSheet({ ...base, workdays: [makeWorkday()] })
    expect(con.notes).toContain(SUPERVISIONS_SHEET_NOTE)
    expect(JSON.stringify(con.sections)).not.toContain('informativo')
    const sin = buildAttendanceSheet({
      ...base,
      workdays: [makeWorkday({ supervisions: [] })],
    })
    expect(sin.notes).not.toContain(SUPERVISIONS_SHEET_NOTE)
  })

  it('un período sin jornadas deja la sección vacía con su total en 0 min', () => {
    const sheet = buildAttendanceSheet({
      person: coordinator,
      from: '2026-10-01',
      to: '2026-10-31',
      entries: [],
      includeServices: false,
      workdays: [],
    })
    expect(sheet.sections[0]?.rows).toEqual([])
    expect(sheet.sections[0]?.footer.value).toBe('0 min')
  })
})
