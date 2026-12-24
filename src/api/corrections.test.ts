import { beforeEach, describe, expect, it, vi } from 'vitest'

const { rpcMock } = vi.hoisted(() => ({ rpcMock: vi.fn() }))
vi.mock('@/lib/supabase', () => ({ supabase: { rpc: rpcMock } }))

import {
  cancelShiftWithMoves,
  correctAssignment,
  fetchCorrectionPreview,
  mapCorrectionPreview,
  movesToJson,
  newShiftToJson,
} from './corrections'

beforeEach(() => {
  rpcMock.mockReset()
})

describe('newShiftToJson', () => {
  it('usa las claves del servidor (client_id, site_id, date, start, end)', () => {
    expect(
      newShiftToJson({
        clientId: 'c1',
        siteId: 's1',
        date: '2026-12-28',
        start: '08:00',
        end: '12:00',
      }),
    ).toEqual({
      client_id: 'c1',
      site_id: 's1',
      date: '2026-12-28',
      start: '08:00',
      end: '12:00',
      open_ended: false,
    })
  })

  it('un turno «A terminar» manda 23:59', () => {
    expect(
      newShiftToJson({
        clientId: 'c1',
        siteId: 's1',
        date: '2026-12-28',
        start: '08:00',
        end: '',
        openEnded: true,
      }),
    ).toMatchObject({ end: '23:59', open_ended: true })
  })
})

describe('movesToJson', () => {
  it('manda el turno existente o el nuevo, con la dotación y las horas si hay', () => {
    expect(
      movesToJson([
        {
          assignmentId: 'a1',
          target: { kind: 'existing', shiftId: 't1' },
          raiseStaff: true,
          checkInAt: '2026-12-20T08:00:00-03:00',
        },
        {
          assignmentId: 'a2',
          target: {
            kind: 'new',
            shift: {
              clientId: 'c1',
              siteId: 's1',
              date: '2026-12-28',
              start: '08:00',
              end: '12:00',
            },
          },
        },
      ]),
    ).toEqual([
      {
        assignment_id: 'a1',
        target_shift_id: 't1',
        raise_staff: true,
        check_in_at: '2026-12-20T08:00:00-03:00',
      },
      {
        assignment_id: 'a2',
        new_shift: expect.objectContaining({
          client_id: 'c1',
          end: '12:00',
        }) as unknown,
      },
    ])
  })
})

describe('fetchCorrectionPreview', () => {
  it('pide la vista previa de un turno nuevo y traduce la respuesta', async () => {
    rpcMock.mockResolvedValue({
      data: {
        assignment: {
          id: 'a1',
          employee_id: 'e1',
          employee_name: 'Ana Pérez',
          released: false,
        },
        shift: { id: 's1', status: 'completed', client_id: 'c1', site_id: 'x' },
        punches: { check_in_at: '2026-12-20T11:05:00Z', check_out_at: null },
        has_attendance: true,
        remaining: 0,
        others: [],
        will_be_empty: true,
        history_kept: { media: 2, tasks_done: 0 },
        has_history_kept: true,
        can_cancel_original: true,
        target: {
          shift_id: null,
          exists: false,
          kind: 'past',
          shift_date: '2026-12-20',
          start_time: '08:00:00',
          end_time: '12:00:00',
          is_full: false,
          overlap: {
            message: 'Ya está en otro turno.',
            conflict_shift_id: 'z9',
          },
          on_leave: null,
          leave_blocks: false,
          registers_attendance: true,
          proposed_check_in_at: '2026-12-20T11:05:00Z',
          proposed_check_out_at: '2026-12-20T15:00:00Z',
          proposed_from_punches: true,
        },
      },
      error: null,
    })
    const result = await fetchCorrectionPreview({
      assignmentId: 'a1',
      target: {
        kind: 'new',
        shift: {
          clientId: 'c1',
          siteId: 's1',
          date: '2026-12-20',
          start: '08:00',
          end: '12:00',
        },
      },
    })
    expect(rpcMock).toHaveBeenCalledWith('correct_assignment_preview', {
      p_assignment_id: 'a1',
      p_target_shift_id: undefined,
      p_new_date: '2026-12-20',
      p_new_start: '08:00',
      p_new_end: '12:00',
      p_new_open_ended: false,
    })
    expect(result.willBeEmpty).toBe(true)
    expect(result.historyKept.media).toBe(2)
    expect(result.target).toMatchObject({
      exists: false,
      kind: 'past',
      overlapMessage: 'Ya está en otro turno.',
      overlapShiftId: 'z9',
      proposedFromPunches: true,
    })
  })

  it('sin destino devuelve target null', () => {
    expect(
      mapCorrectionPreview({ assignment: {}, shift: {}, target: null }).target,
    ).toBeNull()
  })
})

describe('correctAssignment', () => {
  it('quitar manda solo el motivo; pasar manda el destino y las horas', async () => {
    rpcMock.mockResolvedValue({
      data: { action: 'remove', employee_id: 'e1', warnings: [] },
      error: null,
    })
    await correctAssignment({ assignmentId: 'a1', reason: 'Error de carga' })
    expect(rpcMock).toHaveBeenLastCalledWith(
      'correct_assignment',
      expect.objectContaining({
        p_assignment_id: 'a1',
        p_reason: 'Error de carga',
        p_target_shift_id: undefined,
        p_new_shift: undefined,
        p_cancel_original_if_empty: false,
      }),
    )

    rpcMock.mockResolvedValue({
      data: {
        action: 'move',
        employee_id: 'e1',
        warnings: ['ON_LEAVE'],
        original_cancelled: true,
        target_shift: { id: 't1' },
      },
      error: null,
    })
    const result = await correctAssignment({
      assignmentId: 'a1',
      reason: 'Error',
      target: { kind: 'existing', shiftId: 't1' },
      raiseStaff: true,
      checkInAt: '2026-12-20T08:00:00-03:00',
      checkOutAt: '2026-12-20T12:00:00-03:00',
      cancelOriginalIfEmpty: true,
    })
    expect(rpcMock).toHaveBeenLastCalledWith(
      'correct_assignment',
      expect.objectContaining({
        p_target_shift_id: 't1',
        p_raise_staff: true,
        p_check_in_at: '2026-12-20T08:00:00-03:00',
        p_check_out_at: '2026-12-20T12:00:00-03:00',
        p_cancel_original_if_empty: true,
      }),
    )
    expect(result).toMatchObject({
      action: 'move',
      originalCancelled: true,
      targetShiftId: 't1',
      warnings: ['ON_LEAVE'],
    })
  })

  it('el error del servidor llega con su mensaje y su hint', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        code: 'P0001',
        message: 'Ana ya está asignada a ese turno.',
        hint: 'ALREADY_ASSIGNED',
      },
    })
    await expect(
      correctAssignment({ assignmentId: 'a1', reason: 'x' }),
    ).rejects.toMatchObject({
      message: 'Ana ya está asignada a ese turno.',
      hint: 'ALREADY_ASSIGNED',
    })
  })
})

describe('cancelShiftWithMoves', () => {
  it('manda los pases y devuelve los conteos', async () => {
    rpcMock.mockResolvedValue({
      data: {
        moved_count: 1,
        released_count: 2,
        kept_with_attendance_count: 0,
      },
      error: null,
    })
    const result = await cancelShiftWithMoves({
      shiftId: 's1',
      reason: 'Se suspendió',
      moves: [
        { assignmentId: 'a1', target: { kind: 'existing', shiftId: 't1' } },
      ],
    })
    expect(rpcMock).toHaveBeenCalledWith('cancel_shift_with_moves', {
      p_shift_id: 's1',
      p_reason: 'Se suspendió',
      p_moves: [{ assignment_id: 'a1', target_shift_id: 't1' }],
    })
    expect(result).toEqual({
      movedCount: 1,
      releasedCount: 2,
      keptWithAttendanceCount: 0,
    })
  })

  it('si un pase falla, el mensaje del servidor llega tal cual', async () => {
    rpcMock.mockResolvedValue({
      data: null,
      error: {
        code: 'P0001',
        message: 'Pérez: ese turno está completo.',
        hint: 'SHIFT_FULL',
      },
    })
    await expect(
      cancelShiftWithMoves({ shiftId: 's1', reason: 'x', moves: [] }),
    ).rejects.toMatchObject({ message: 'Pérez: ese turno está completo.' })
  })
})
