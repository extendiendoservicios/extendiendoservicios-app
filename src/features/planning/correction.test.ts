import { describe, expect, it } from 'vitest'
import type {
  CorrectionPreview,
  CorrectionPreviewTarget,
} from '@/api/corrections'
import type { ShiftListRow } from '@/api/shifts'
import {
  argentinaToIso,
  confirmLabelFor,
  defaultOriginalChoice,
  draftToTarget,
  emptyTargetDraft,
  filterShiftOptions,
  historyKeptText,
  isTargetComplete,
  isoToTimeInput,
  shouldAskAboutOriginal,
  targetIssues,
  timesAreValid,
  timesToSend,
} from './correction'

function previewTarget(
  changes: Partial<CorrectionPreviewTarget> = {},
): CorrectionPreviewTarget {
  return {
    shiftId: 't1',
    exists: true,
    status: 'scheduled',
    kind: 'future',
    shiftDate: '2026-12-28',
    startTime: '08:00:00',
    endTime: '12:00:00',
    requiredStaff: 2,
    assignedCount: 1,
    isFull: false,
    alreadyAssigned: false,
    overlapMessage: null,
    overlapShiftId: null,
    leaveMessage: null,
    leaveBlocks: false,
    registersAttendance: false,
    proposedCheckInAt: null,
    proposedCheckOutAt: null,
    proposedFromPunches: false,
    ...changes,
  }
}

function preview(changes: Partial<CorrectionPreview> = {}): CorrectionPreview {
  return {
    assignment: {
      id: 'a1',
      employeeId: 'e1',
      employeeName: 'Ana Pérez',
      released: false,
    },
    shift: {
      id: 's1',
      status: 'completed',
      shiftDate: '2026-12-20',
      startTime: '08:00:00',
      endTime: '12:00:00',
      openEnded: false,
      clientId: 'c1',
      siteId: 'si1',
    },
    punches: null,
    hasAttendance: false,
    remaining: 0,
    others: [],
    willBeEmpty: true,
    historyKept: {
      media: 0,
      tasksDone: 0,
      stock: 0,
      shortages: 0,
      supervisions: 0,
      ratings: 0,
    },
    hasHistoryKept: false,
    canCancelOriginal: true,
    target: null,
    ...changes,
  }
}

describe('destino', () => {
  it('un turno existente se completa al elegirlo', () => {
    const draft = emptyTargetDraft('2026-12-23')
    expect(isTargetComplete(draft)).toBe(false)
    expect(draftToTarget(draft)).toBeNull()
    expect(draftToTarget({ ...draft, shiftId: 't1' })).toEqual({
      kind: 'existing',
      shiftId: 't1',
    })
  })

  it('un turno nuevo pide cliente, sede, fecha y horario; «A terminar» no pide fin', () => {
    const draft = {
      ...emptyTargetDraft('2026-12-23'),
      mode: 'new' as const,
      clientId: 'c1',
      siteId: 's1',
      start: '08:00',
    }
    expect(isTargetComplete(draft)).toBe(false)
    expect(draftToTarget({ ...draft, end: '12:00' })).toEqual({
      kind: 'new',
      shift: {
        clientId: 'c1',
        siteId: 's1',
        date: '2026-12-23',
        start: '08:00',
        end: '12:00',
        openEnded: false,
      },
    })
    expect(draftToTarget({ ...draft, openEnded: true })).toMatchObject({
      shift: { end: '23:59', openEnded: true },
    })
  })

  it('busca por cliente o sede y no ofrece el turno de origen ni los cancelados', () => {
    const row = (id: string, clientName: string, status = 'scheduled') =>
      ({
        id,
        clientName,
        siteName: 'Sede Norte',
        status,
      }) as ShiftListRow
    const shifts = [
      row('a', 'Acme'),
      row('b', 'Beta'),
      row('c', 'Acme', 'cancelled'),
    ]
    expect(filterShiftOptions(shifts, '', 'a').map((s) => s.id)).toEqual(['b'])
    expect(filterShiftOptions(shifts, 'acme', 'zz').map((s) => s.id)).toEqual([
      'a',
    ])
    expect(filterShiftOptions(shifts, 'norte', 'zz')).toHaveLength(2)
  })
})

describe('horas en hora de Argentina', () => {
  it('muestra la hora de Argentina sin importar la del dispositivo', () => {
    expect(isoToTimeInput('2026-12-20T11:05:00Z')).toBe('08:05')
    expect(isoToTimeInput(null)).toBe('')
  })

  it('arma instantes con -03:00', () => {
    expect(argentinaToIso('2026-12-20', '08:30')).toBe(
      '2026-12-20T08:30:00-03:00',
    )
  })

  it('no manda nada si no se cambió lo que propuso el servidor', () => {
    expect(
      timesToSend({
        targetDate: '2026-12-20',
        proposedIn: '2026-12-20T11:05:00Z',
        proposedOut: '2026-12-20T15:00:00Z',
        inTime: '08:05',
        outTime: '12:00',
        needsOut: true,
      }),
    ).toEqual({ checkInAt: null, checkOutAt: null })
  })

  it('manda las dos horas si se cambió alguna', () => {
    expect(
      timesToSend({
        targetDate: '2026-12-20',
        proposedIn: '2026-12-20T11:05:00Z',
        proposedOut: '2026-12-20T15:00:00Z',
        inTime: '08:00',
        outTime: '12:00',
        needsOut: true,
      }),
    ).toEqual({
      checkInAt: '2026-12-20T08:00:00-03:00',
      checkOutAt: '2026-12-20T12:00:00-03:00',
    })
  })

  it('la salida cae al día siguiente si su hora no es posterior a la entrada', () => {
    expect(
      timesToSend({
        targetDate: '2026-12-20',
        proposedIn: null,
        proposedOut: null,
        inTime: '22:00',
        outTime: '06:00',
        needsOut: true,
      }).checkOutAt,
    ).toBe('2026-12-21T06:00:00-03:00')
  })

  it('en un destino en curso solo se manda la entrada', () => {
    expect(
      timesToSend({
        targetDate: '2026-12-23',
        proposedIn: '2026-12-23T11:00:00Z',
        proposedOut: null,
        inTime: '09:00',
        outTime: '',
        needsOut: false,
      }),
    ).toEqual({ checkInAt: '2026-12-23T09:00:00-03:00', checkOutAt: null })
  })

  it('valida las horas editadas', () => {
    expect(timesAreValid('08:00', '12:00', true)).toBe(true)
    expect(timesAreValid('', '12:00', true)).toBe(false)
    expect(timesAreValid('08:00', '', true)).toBe(false)
    expect(timesAreValid('08:00', '08:00', true)).toBe(false)
    expect(timesAreValid('08:00', '', false)).toBe(true)
  })
})

describe('avisos de la vista previa', () => {
  it('un destino libre no tiene avisos', () => {
    expect(targetIssues(previewTarget(), false)).toEqual({
      blockers: [],
      warnings: [],
      offerRaise: false,
    })
  })

  it('dotación completa: ofrece aumentarla y no deja confirmar hasta que se acepte', () => {
    const full = previewTarget({ isFull: true, assignedCount: 2 })
    const sinAumentar = targetIssues(full, false)
    expect(sinAumentar.offerRaise).toBe(true)
    expect(sinAumentar.blockers[0]).toContain('dotación')
    expect(targetIssues(full, true).blockers).toEqual([])
  })

  it('el choque de horario bloquea y usa el mensaje del servidor', () => {
    const issues = targetIssues(
      previewTarget({ overlapMessage: 'Ana ya está en Sede.' }),
      false,
    )
    expect(issues.blockers).toEqual(['Choque de horario: Ana ya está en Sede.'])
  })

  it('la licencia bloquea en destinos futuros y solo avisa en los pasados', () => {
    const future = targetIssues(
      previewTarget({ leaveMessage: 'Ana tiene licencia.', leaveBlocks: true }),
      false,
    )
    expect(future.blockers[0]).toContain('Ana tiene licencia.')
    const past = targetIssues(
      previewTarget({
        kind: 'past',
        leaveMessage: 'Ana tiene licencia.',
        leaveBlocks: false,
      }),
      false,
    )
    expect(past.blockers).toEqual([])
    expect(past.warnings[0]).toContain('Ana tiene licencia.')
  })

  it('bloquea si ya está asignada o el turno está cancelado', () => {
    expect(
      targetIssues(previewTarget({ alreadyAssigned: true }), false).blockers,
    ).toHaveLength(1)
    expect(
      targetIssues(previewTarget({ status: 'cancelled' }), false).blockers,
    ).toHaveLength(1)
  })
})

describe('turno original', () => {
  it('avisa lo que se queda en el turno original', () => {
    expect(historyKeptText(preview())).toBeNull()
    expect(
      historyKeptText(
        preview({
          hasHistoryKept: true,
          historyKept: {
            media: 2,
            tasksDone: 1,
            stock: 0,
            shortages: 0,
            supervisions: 1,
            ratings: 0,
          },
        }),
      ),
    ).toBe(
      'Se quedan en el turno original: 2 fotos o videos, 1 tarea hecha, 1 supervisión. No se mueven con la persona.',
    )
  })

  it('pregunta qué hacer solo si el turno queda sin nadie y no está cancelado', () => {
    expect(shouldAskAboutOriginal(preview())).toBe(true)
    expect(shouldAskAboutOriginal(preview({ willBeEmpty: false }))).toBe(false)
    expect(
      shouldAskAboutOriginal(
        preview({ shift: { ...preview().shift, status: 'cancelled' } }),
      ),
    ).toBe(false)
  })

  it('sugiere cancelar solo si puede cancelar turnos', () => {
    expect(defaultOriginalChoice(preview())).toBe('cancel')
    expect(defaultOriginalChoice(preview({ canCancelOriginal: false }))).toBe(
      'keep',
    )
  })
})

describe('botón de confirmar', () => {
  it('dice lo que va a pasar', () => {
    expect(
      confirmLabelFor({
        action: 'remove',
        employeeName: 'Ana',
        cancelOriginal: false,
        targetText: null,
      }),
    ).toBe('Quitar a Ana del turno')
    expect(
      confirmLabelFor({
        action: 'move',
        employeeName: 'Ana',
        cancelOriginal: true,
        targetText: 'otro turno del lun 28 dic',
      }),
    ).toBe('Pasar a Ana a otro turno del lun 28 dic y cancelar el turno')
  })
})
