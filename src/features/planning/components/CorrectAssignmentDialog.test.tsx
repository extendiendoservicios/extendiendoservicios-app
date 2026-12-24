import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { CorrectionPreview } from '@/api/corrections'
import { CorrectAssignmentDialog } from './CorrectAssignmentDialog'

/**
 * P45.2: el diálogo de «Corregir asignación». Se mockean la vista previa, la
 * mutación y el selector de destino (que tiene su propia carga de datos).
 */
const { state, mutateAsyncMock, toastMock } = vi.hoisted(() => ({
  state: {
    preview: undefined as object | undefined,
    error: null as string | null,
  },
  mutateAsyncMock: vi.fn(),
  toastMock: { success: vi.fn(), error: vi.fn() },
}))

vi.mock('sonner', () => ({ toast: toastMock }))
vi.mock('../correctionQueries', () => ({
  useCorrectionPreviewQuery: () => ({
    data: state.preview,
    isLoading: false,
    isFetching: false,
    isPlaceholderData: false,
    isError: state.error != null,
    error: state.error ? new Error(state.error) : null,
  }),
  useCorrectAssignmentMutation: () => ({
    mutateAsync: mutateAsyncMock,
    isPending: false,
  }),
}))
vi.mock('./CorrectionTargetPicker', () => ({
  CorrectionTargetPicker: (props: {
    draft: { shiftId: string | null; searchDate: string; date: string }
    onChange: (draft: object) => void
  }) => (
    <>
      <p data-testid="fechas">
        {props.draft.searchDate}|{props.draft.date}
      </p>
      <button
        type="button"
        onClick={() => props.onChange({ ...props.draft, shiftId: 't1' })}
      >
        Elegir turno de prueba
      </button>
    </>
  ),
}))
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useInRouterContext: () => false,
}))

function makePreview(
  changes: Partial<CorrectionPreview> = {},
): CorrectionPreview {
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
      siteId: 'x1',
    },
    punches: null,
    hasAttendance: false,
    remaining: 1,
    others: [],
    willBeEmpty: false,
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

const futureTarget = {
  shiftId: 't1',
  exists: true,
  status: 'scheduled',
  kind: 'future' as const,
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
}

function renderDialog(onOpenChange = vi.fn()) {
  render(
    <CorrectAssignmentDialog
      assignmentId="a1"
      employeeName="Ana Pérez"
      shiftId="s1"
      shiftDate="2026-10-19"
      open
      onOpenChange={onOpenChange}
    />,
  )
  return onOpenChange
}

function writeReason(text: string) {
  fireEvent.change(screen.getByLabelText('Motivo'), { target: { value: text } })
}

beforeEach(() => {
  state.preview = makePreview()
  state.error = null
  mutateAsyncMock.mockReset()
  mutateAsyncMock.mockResolvedValue({
    action: 'remove',
    originalCancelled: false,
  })
  toastMock.success.mockClear()
  toastMock.error.mockClear()
})

describe('CorrectAssignmentDialog', () => {
  it('la fecha del turno existente y la del turno nuevo arrancan en la del turno original', () => {
    renderDialog()
    expect(screen.getByTestId('fechas')).toHaveTextContent(
      '2026-10-19|2026-10-19',
    )
  })

  it('ofrece pasar a otro turno o quitar, con el motivo obligatorio', () => {
    renderDialog()
    expect(
      screen.getByRole('radio', { name: 'Pasar a otro turno' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('radio', { name: 'Quitar del turno' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('radio', { name: 'Quitar del turno' }))
    const confirm = screen.getByRole('button', {
      name: 'Quitar a Ana Pérez del turno',
    })
    expect(confirm).toBeDisabled()
    writeReason('Se cargó por error')
    expect(confirm).toBeEnabled()
  })

  it('quitar: manda solo el motivo, sin destino', async () => {
    const onOpenChange = renderDialog()
    fireEvent.click(screen.getByRole('radio', { name: 'Quitar del turno' }))
    writeReason('Se cargó por error')
    fireEvent.click(
      screen.getByRole('button', { name: 'Quitar a Ana Pérez del turno' }),
    )
    await waitFor(() => expect(mutateAsyncMock).toHaveBeenCalled())
    expect(mutateAsyncMock).toHaveBeenCalledWith({
      assignmentId: 'a1',
      reason: 'Se cargó por error',
      target: null,
      raiseStaff: false,
      checkInAt: null,
      checkOutAt: null,
      cancelOriginalIfEmpty: false,
    })
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false))
  })

  it('pasar a un turno futuro: el botón dice lo que va a pasar y manda el destino', async () => {
    state.preview = makePreview({ target: futureTarget })
    renderDialog()
    fireEvent.click(screen.getByText('Elegir turno de prueba'))
    writeReason('Era otro cliente')
    const confirm = screen.getByRole('button', {
      name: /Pasar a Ana Pérez a otro turno del/,
    })
    expect(confirm).toBeEnabled()
    fireEvent.click(confirm)
    await waitFor(() => expect(mutateAsyncMock).toHaveBeenCalled())
    expect(mutateAsyncMock.mock.calls[0]?.[0]).toMatchObject({
      target: { kind: 'existing', shiftId: 't1' },
      reason: 'Era otro cliente',
      cancelOriginalIfEmpty: false,
    })
  })

  it('dotación completa: no deja confirmar hasta aumentarla en uno', async () => {
    state.preview = makePreview({
      target: { ...futureTarget, isFull: true, assignedCount: 2 },
    })
    renderDialog()
    fireEvent.click(screen.getByText('Elegir turno de prueba'))
    writeReason('Motivo')
    const confirm = screen.getByRole('button', { name: /Pasar a Ana Pérez/ })
    expect(confirm).toBeDisabled()
    expect(screen.getByRole('alert')).toHaveTextContent('dotación')
    fireEvent.click(
      screen.getByLabelText(/Aumentar la dotación de ese turno en uno/),
    )
    expect(confirm).toBeEnabled()
    fireEvent.click(confirm)
    await waitFor(() => expect(mutateAsyncMock).toHaveBeenCalled())
    expect(mutateAsyncMock.mock.calls[0]?.[0]).toMatchObject({
      raiseStaff: true,
    })
  })

  it('un choque de horario se dice antes de confirmar y bloquea', () => {
    state.preview = makePreview({
      target: { ...futureTarget, overlapMessage: 'Ana ya está en Sede Sur.' },
    })
    renderDialog()
    fireEvent.click(screen.getByText('Elegir turno de prueba'))
    writeReason('Motivo')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Choque de horario: Ana ya está en Sede Sur.',
    )
    expect(
      screen.getByRole('button', { name: /Pasar a Ana Pérez/ }),
    ).toBeDisabled()
  })

  it('destino pasado: muestra las horas propuestas en hora de Argentina, editables, y las manda si se cambian', async () => {
    state.preview = makePreview({
      target: {
        ...futureTarget,
        kind: 'past',
        shiftDate: '2026-12-20',
        registersAttendance: true,
        proposedCheckInAt: '2026-12-20T11:05:00Z',
        proposedCheckOutAt: '2026-12-20T15:00:00Z',
        proposedFromPunches: true,
      },
    })
    renderDialog()
    fireEvent.click(screen.getByText('Elegir turno de prueba'))
    writeReason('Motivo')
    expect(screen.getByLabelText('Entrada')).toHaveValue('08:05')
    expect(screen.getByLabelText('Salida')).toHaveValue('12:00')
    expect(screen.getByText(/lo que la persona fichó/)).toBeInTheDocument()
    fireEvent.change(screen.getByLabelText('Entrada'), {
      target: { value: '08:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Pasar a Ana Pérez/ }))
    await waitFor(() => expect(mutateAsyncMock).toHaveBeenCalled())
    expect(mutateAsyncMock.mock.calls[0]?.[0]).toMatchObject({
      checkInAt: '2026-12-20T08:00:00-03:00',
      checkOutAt: '2026-12-20T12:00:00-03:00',
    })
  })

  it('si el turno original queda sin nadie, sugiere cancelarlo y el botón lo dice', async () => {
    state.preview = makePreview({ willBeEmpty: true, remaining: 0 })
    renderDialog()
    fireEvent.click(screen.getByRole('radio', { name: 'Quitar del turno' }))
    writeReason('Motivo')
    expect(
      screen.getByText('El turno original queda sin nadie'),
    ).toBeInTheDocument()
    const confirm = screen.getByRole('button', {
      name: 'Quitar a Ana Pérez del turno y cancelar el turno',
    })
    fireEvent.click(confirm)
    await waitFor(() => expect(mutateAsyncMock).toHaveBeenCalled())
    expect(mutateAsyncMock.mock.calls[0]?.[0]).toMatchObject({
      cancelOriginalIfEmpty: true,
    })
  })

  it('sin permiso para cancelar turnos, el turno queda sin cubrir', () => {
    state.preview = makePreview({
      willBeEmpty: true,
      remaining: 0,
      canCancelOriginal: false,
    })
    renderDialog()
    fireEvent.click(screen.getByRole('radio', { name: 'Quitar del turno' }))
    expect(
      screen.getByRole('button', { name: 'Quitar a Ana Pérez del turno' }),
    ).toBeInTheDocument()
    expect(
      screen.getByText(/Hace falta el permiso «Cancelar turnos»/),
    ).toBeInTheDocument()
  })

  it('avisa lo que se queda en el turno original', () => {
    state.preview = makePreview({
      hasHistoryKept: true,
      historyKept: {
        media: 3,
        tasksDone: 0,
        stock: 0,
        shortages: 0,
        supervisions: 0,
        ratings: 0,
      },
    })
    renderDialog()
    expect(
      screen.getByText(/Se quedan en el turno original: 3 fotos o videos/),
    ).toBeInTheDocument()
  })

  it('si el servidor rechaza, muestra su mensaje y no cierra', async () => {
    const { ApiError } = await import('@/api/errors')
    mutateAsyncMock.mockRejectedValue(
      new ApiError('Ese turno ya está completo.', 'SHIFT_FULL'),
    )
    const onOpenChange = renderDialog()
    fireEvent.click(screen.getByRole('radio', { name: 'Quitar del turno' }))
    writeReason('Motivo')
    fireEvent.click(
      screen.getByRole('button', { name: 'Quitar a Ana Pérez del turno' }),
    )
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Ese turno ya está completo.',
      ),
    )
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    expect(toastMock.error).toHaveBeenCalledWith('Ese turno ya está completo.')
  })
})
