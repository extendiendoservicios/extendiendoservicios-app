import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/api/errors'
import { CancelShiftWithMovesDialog } from './CancelShiftWithMovesDialog'

/**
 * P45.2 (D-06): cancelar un turno decidiendo qué pasa con cada persona. Se
 * mockean las consultas, las mutaciones y el selector de destino.
 */
const { state, plainMock, movesMock, toastMock, refetchMock } = vi.hoisted(
  () => ({
    state: {
      people: [] as object[],
      loading: false,
      isError: false,
      fetching: false,
    },
    plainMock: vi.fn(),
    movesMock: vi.fn(),
    refetchMock: vi.fn(),
    toastMock: { success: vi.fn(), error: vi.fn() },
  }),
)

vi.mock('sonner', () => ({ toast: toastMock }))
vi.mock('@tanstack/react-query', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@tanstack/react-query')>()),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))
vi.mock('@/features/shifts/queries', () => ({
  useCancelShiftMutation: () => ({ mutateAsync: plainMock, isPending: false }),
}))
vi.mock('../correctionQueries', () => ({
  invalidateAfterCorrection: vi.fn(),
  useShiftPeopleToCancelQuery: () => ({
    isLoading: state.loading,
    isError: state.isError,
    isFetching: state.fetching,
    isSuccess: !state.loading && !state.isError,
    refetch: refetchMock,
    data: { assignments: state.people },
  }),
  useCancelShiftWithMovesMutation: () => ({
    mutateAsync: movesMock,
    isPending: false,
  }),
  useCorrectionPreviewQuery: () => ({
    data: {
      assignment: {
        id: 'a1',
        employeeId: 'e1',
        employeeName: 'Ana',
        released: false,
      },
      shift: { id: 's1', status: 'scheduled' },
      willBeEmpty: false,
      historyKept: {},
      target: {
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
      },
    },
    isLoading: false,
    isFetching: false,
    isPlaceholderData: false,
    isError: false,
    error: null,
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
        Elegir destino
      </button>
    </>
  ),
}))
vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useInRouterContext: () => false,
}))

const person = (id: string, firstName: string, status = 'assigned') => ({
  id,
  employeeId: `e-${id}`,
  employeeFirstName: firstName,
  employeeLastName: 'Test',
  startTime: null,
  endTime: null,
  status,
  notes: null,
})

function renderDialog(onCancelled = vi.fn(), onOpenChange = vi.fn()) {
  render(
    <CancelShiftWithMovesDialog
      shiftId="s1"
      shiftDate="2026-10-19"
      open
      onOpenChange={onOpenChange}
      onCancelled={onCancelled}
    />,
  )
  return { onCancelled, onOpenChange }
}

function writeReason(text: string) {
  fireEvent.change(screen.getByLabelText('Motivo de la cancelación'), {
    target: { value: text },
  })
}

beforeEach(() => {
  state.people = []
  state.loading = false
  state.isError = false
  state.fetching = false
  refetchMock.mockReset()
  plainMock.mockReset().mockResolvedValue(undefined)
  movesMock.mockReset().mockResolvedValue({ movedCount: 1 })
  toastMock.success.mockClear()
  toastMock.error.mockClear()
})

describe('CancelShiftWithMovesDialog', () => {
  it('al pasar a una persona, las fechas del destino arrancan en la del turno que se cancela', () => {
    state.people = [person('a1', 'Ana')]
    renderDialog()
    fireEvent.click(screen.getByRole('radio', { name: 'Pasar a otro turno' }))
    expect(screen.getByTestId('fechas')).toHaveTextContent(
      '2026-10-19|2026-10-19',
    )
  })

  it('si falla la carga de personas avisa, ofrece reintentar y no deja confirmar', () => {
    state.isError = true
    renderDialog()
    writeReason('Motivo')
    expect(screen.getByRole('alert')).toHaveTextContent(
      'No pudimos cargar las personas asignadas',
    )
    expect(
      screen.getByRole('button', { name: 'Cancelar turno' }),
    ).toBeDisabled()
    fireEvent.click(screen.getByRole('button', { name: 'Reintentar' }))
    expect(refetchMock).toHaveBeenCalled()
  })

  it('no deja confirmar mientras la lista se vuelve a pedir', () => {
    state.fetching = true
    renderDialog()
    writeReason('Motivo')
    expect(
      screen.getByRole('button', { name: 'Cancelar turno' }),
    ).toBeDisabled()
  })

  it('si no hubo respuesta del servidor pide revisar el turno antes de reintentar', async () => {
    state.people = [person('a1', 'Ana')]
    plainMock.mockRejectedValue(new Error('Failed to fetch'))
    renderDialog()
    writeReason('Motivo')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar turno' }))
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'revisá el turno antes de reintentar',
      ),
    )
    expect(screen.getByRole('alert')).not.toHaveTextContent(
      'No se canceló nada',
    )
  })

  it('sin asignados cancela como hoy, con cancel_shift', async () => {
    const { onCancelled } = renderDialog()
    writeReason('El cliente suspendió')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar turno' }))
    await waitFor(() => expect(plainMock).toHaveBeenCalled())
    expect(plainMock).toHaveBeenCalledWith({
      shiftId: 's1',
      reason: 'El cliente suspendió',
    })
    expect(movesMock).not.toHaveBeenCalled()
    await waitFor(() => expect(onCancelled).toHaveBeenCalled())
  })

  it('lista a los asignados con «Dejar libre» por omisión y, si nadie se pasa, cancela como hoy', async () => {
    state.people = [person('a1', 'Ana'), person('a2', 'Beto')]
    renderDialog()
    expect(screen.getAllByText('Ana Test').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Beto Test').length).toBeGreaterThan(0)
    const libres = screen.getAllByRole('radio', { name: 'Dejar libre' })
    expect(libres).toHaveLength(2)
    for (const radio of libres) {
      expect(radio).toHaveAttribute('aria-checked', 'true')
    }
    writeReason('Se suspendió')
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar turno' }))
    await waitFor(() => expect(plainMock).toHaveBeenCalled())
    expect(movesMock).not.toHaveBeenCalled()
  })

  it('pasar a una persona manda los pases con cancel_shift_with_moves', async () => {
    state.people = [person('a1', 'Ana'), person('a2', 'Beto')]
    renderDialog()
    fireEvent.click(
      screen.getAllByRole('radio', {
        name: 'Pasar a otro turno',
      })[0] as HTMLElement,
    )
    writeReason('Se suspendió')
    // Hasta elegir el destino no se puede confirmar.
    expect(
      screen.getByRole('button', {
        name: /Cancelar turno y pasar a 1 persona/,
      }),
    ).toBeDisabled()
    fireEvent.click(screen.getByText('Elegir destino'))
    const confirm = screen.getByRole('button', {
      name: 'Cancelar turno y pasar a 1 persona',
    })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    await waitFor(() => expect(movesMock).toHaveBeenCalled())
    expect(movesMock).toHaveBeenCalledWith({
      shiftId: 's1',
      reason: 'Se suspendió',
      moves: [
        {
          assignmentId: 'a1',
          target: { kind: 'existing', shiftId: 't1' },
          raiseStaff: false,
          checkInAt: null,
          checkOutAt: null,
        },
      ],
    })
    expect(plainMock).not.toHaveBeenCalled()
  })

  it('si un pase falla, muestra el mensaje del servidor, no cierra y conserva lo elegido', async () => {
    state.people = [person('a1', 'Ana')]
    movesMock.mockRejectedValue(
      new ApiError('Test: ese turno está completo.', 'SHIFT_FULL'),
    )
    const { onCancelled, onOpenChange } = renderDialog()
    fireEvent.click(screen.getByRole('radio', { name: 'Pasar a otro turno' }))
    fireEvent.click(screen.getByText('Elegir destino'))
    writeReason('Motivo')
    const confirm = screen.getByRole('button', {
      name: 'Cancelar turno y pasar a 1 persona',
    })
    await waitFor(() => expect(confirm).toBeEnabled())
    fireEvent.click(confirm)
    await waitFor(() =>
      expect(screen.getByRole('alert')).toHaveTextContent(
        'Test: ese turno está completo.',
      ),
    )
    expect(screen.getByRole('alert')).toHaveTextContent('No se canceló nada')
    expect(onCancelled).not.toHaveBeenCalled()
    expect(onOpenChange).not.toHaveBeenCalledWith(false)
    // Lo elegido sigue ahí.
    expect(screen.getByLabelText('Motivo de la cancelación')).toHaveValue(
      'Motivo',
    )
    expect(
      screen.getByRole('radio', { name: 'Pasar a otro turno' }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(toastMock.error).toHaveBeenCalledWith(
      'Test: ese turno está completo.',
    )
  })

  it('avisa si quien se deja libre ya fichó', () => {
    state.people = [person('a1', 'Ana', 'present')]
    renderDialog()
    expect(
      screen.getByText(/ya fichó en este turno: si queda libre/),
    ).toBeInTheDocument()
  })
})
