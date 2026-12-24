import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { ShiftDetail } from './ShiftDetail'

/**
 * P45.2 (D-01, D-08): «Corregir asignación» en turnos en curso, finalizados o
 * cancelados; en los que no empezaron siguen «Franja propia» y «Quitar».
 */
const { auth, shiftState } = vi.hoisted(() => ({
  auth: { roles: ['owner'] as string[], capabilities: [] as string[] },
  shiftState: { data: undefined as object | undefined },
}))

vi.mock('@/features/auth/AuthProvider', () => ({ useAuth: () => auth }))
vi.mock('@/features/planning/queries', () => ({
  useShiftDetailQuery: () => ({
    isLoading: false,
    isError: false,
    data: shiftState.data,
  }),
}))
vi.mock('@/features/attendance/queries', () => ({
  useAssignmentsAttendanceQuery: () => ({ data: [] }),
  useAttendanceTimelineQuery: () => ({ data: new Map() }),
  usePeopleNamesQuery: () => ({ data: new Map() }),
}))
vi.mock('@/features/media/queries', () => ({
  useShiftMediaByShiftQuery: () => ({ data: [], isLoading: false }),
}))
vi.mock('@/features/media/components/ShiftMediaSection', () => ({
  ShiftMediaSection: () => null,
}))
vi.mock('./AssignEmployeeSheet', () => ({ AssignEmployeeSheet: () => null }))
vi.mock('./AssignmentTimeDialog', () => ({ AssignmentTimeDialog: () => null }))
vi.mock('./ReloadTasksDialog', () => ({ ReloadTasksDialog: () => null }))
vi.mock('./RemoveAssignmentDialog', () => ({
  RemoveAssignmentDialog: () => null,
}))
vi.mock('./ShiftDetailsDialog', () => ({ ShiftDetailsDialog: () => null }))
vi.mock('./ShiftRequiresPhotosControl', () => ({
  ShiftRequiresPhotosControl: () => null,
}))
vi.mock('./ShiftObservationSection', () => ({
  ShiftObservationSection: () => null,
}))
vi.mock('./AdminTaskList', () => ({ AdminTaskList: () => null }))
vi.mock('@/features/shifts/components/CancelShiftAction', () => ({
  CancelShiftAction: () => null,
}))
vi.mock('@/features/attendance/components/AssignmentAttendanceDetail', () => ({
  AssignmentAttendanceDetail: () => null,
}))
vi.mock('./CorrectAssignmentDialog', () => ({
  CorrectAssignmentDialog: (props: {
    assignmentId: string
    shiftId: string
  }) => (
    <div role="dialog" aria-label="Corregir asignación">
      {props.assignmentId}/{props.shiftId}
    </div>
  ),
}))

function makeShift(status: string, startsAt = '2020-10-19T11:00:00Z') {
  return {
    id: 'shift-1',
    clientId: 'c1',
    clientName: 'Cliente',
    siteId: 's1',
    siteName: 'Sede',
    siteCity: null,
    shiftDate: '2026-10-19',
    startTime: '08:00:00',
    endTime: '12:00:00',
    openEnded: false,
    startsAt,
    requiredStaff: 2,
    status,
    fromService: false,
    notes: null,
    showInPrint: null,
    generated: false,
    requiresPhotos: false,
    assignments: [
      {
        id: 'as-1',
        employeeId: 'e1',
        employeeFirstName: 'Ana',
        employeeLastName: 'Pérez',
        startTime: null,
        endTime: null,
        status: 'finished',
        notes: null,
      },
    ],
    tasks: [],
    supervisions: [],
  }
}

function renderDetail() {
  return render(
    <MemoryRouter>
      <ShiftDetail shiftId="shift-1" />
    </MemoryRouter>,
  )
}

beforeEach(() => {
  auth.roles = ['owner']
  auth.capabilities = []
})

describe('ShiftDetail: Corregir asignación (P45.2)', () => {
  it.each(['in_progress', 'completed', 'cancelled'])(
    'en un turno %s cada persona tiene «Corregir asignación»',
    (status) => {
      shiftState.data = makeShift(status)
      renderDetail()
      expect(
        screen.getByRole('button', { name: 'Corregir asignación' }),
      ).toBeInTheDocument()
    },
  )

  it('un turno cancelado muestra a sus personas con la acción', () => {
    shiftState.data = makeShift('cancelled')
    renderDetail()
    expect(screen.getAllByText('Ana Pérez').length).toBeGreaterThan(0)
    expect(
      screen.getByRole('button', { name: 'Corregir asignación' }),
    ).toBeInTheDocument()
  })

  it('en un turno en curso reemplaza a «Quitar» (no quedan dos botones parecidos) y conserva «Franja propia»', () => {
    shiftState.data = makeShift('in_progress')
    renderDetail()
    expect(screen.queryByRole('button', { name: 'Quitar' })).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Franja propia' }),
    ).toBeInTheDocument()
  })

  it('en un turno sin empezar quedan «Franja propia» y «Quitar», sin corregir', () => {
    shiftState.data = makeShift('assigned', '2099-10-19T11:00:00Z')
    renderDetail()
    expect(screen.getByRole('button', { name: 'Quitar' })).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Franja propia' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Corregir asignación' }),
    ).toBeNull()
  })

  it.each(['scheduled', 'assigned'])(
    'un turno %s cuyo horario ya pasó sin que nadie fichara ofrece «Corregir asignación» en lugar de «Quitar»',
    (status) => {
      shiftState.data = makeShift(status, '2020-10-19T11:00:00Z')
      renderDetail()
      expect(
        screen.getByRole('button', { name: 'Corregir asignación' }),
      ).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Quitar' })).toBeNull()
      expect(
        screen.getByRole('button', { name: 'Franja propia' }),
      ).toBeInTheDocument()
    },
  )

  it('un turno ya pasado sin fichar no ofrece corregir a quien no tiene el permiso', () => {
    shiftState.data = makeShift('assigned', '2020-10-19T11:00:00Z')
    auth.roles = ['admin']
    renderDetail()
    expect(
      screen.queryByRole('button', { name: 'Corregir asignación' }),
    ).toBeNull()
  })

  it('un turno cancelado sin nadie no manda a «Asignar empleado», que ahí no existe', () => {
    const shift = makeShift('cancelled')
    shift.assignments = []
    shiftState.data = shift
    renderDetail()
    expect(
      screen.queryByRole('button', { name: 'Asignar empleado' }),
    ).toBeNull()
    expect(screen.queryByText(/Usá «Asignar empleado»/)).toBeNull()
    expect(screen.getByText('Nadie asignado')).toBeInTheDocument()
    expect(screen.queryByText('Todavía no hay nadie asignado')).toBeNull()
    expect(screen.getByText('El turno está cancelado.')).toBeInTheDocument()
  })

  it('un turno sin empezar y sin nadie sigue invitando a «Asignar empleado»', () => {
    const shift = makeShift('scheduled', '2099-10-19T11:00:00Z')
    shift.assignments = []
    shiftState.data = shift
    renderDetail()
    expect(
      screen.getByText('Usá «Asignar empleado» para cubrir este turno.'),
    ).toBeInTheDocument()
  })

  it('el administrador sin «Gestionar asistencia» no corrige; con la capacidad sí', () => {
    shiftState.data = makeShift('completed')
    auth.roles = ['admin']
    const { unmount } = renderDetail()
    expect(
      screen.queryByRole('button', { name: 'Corregir asignación' }),
    ).toBeNull()
    unmount()
    auth.capabilities = ['manage_attendance']
    renderDetail()
    expect(
      screen.getByRole('button', { name: 'Corregir asignación' }),
    ).toBeInTheDocument()
  })

  it('el coordinador no corrige', () => {
    shiftState.data = makeShift('completed')
    auth.roles = ['supervisor']
    renderDetail()
    expect(
      screen.queryByRole('button', { name: 'Corregir asignación' }),
    ).toBeNull()
  })

  it('«Corregir asignación» abre el diálogo con la asignación y el turno', () => {
    shiftState.data = makeShift('completed')
    renderDetail()
    fireEvent.click(screen.getByRole('button', { name: 'Corregir asignación' }))
    expect(
      screen.getByRole('dialog', { name: 'Corregir asignación' }),
    ).toHaveTextContent('as-1/shift-1')
  })
})
