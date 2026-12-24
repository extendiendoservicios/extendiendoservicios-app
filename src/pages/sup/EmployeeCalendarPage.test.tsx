import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SupervisorEmployeeCalendarPage from './EmployeeCalendarPage'
import * as api from '@/api/coordinatorEmployees'
import * as settings from '@/features/settings/queries'
import { renderRoute } from '@/features/coordinator/testUtils'

/** SUP-13 (P45.5, D-22 a D-24): mes de un empleado, solo lectura. */
const CALENDAR: api.CoordinatorEmployeeCalendar = {
  employee: {
    profileId: 'p1',
    firstName: 'José',
    lastName: 'Pérez',
    employeeNumber: 7,
    avatarPath: null,
  },
  assignments: [
    {
      id: 'a1',
      shiftId: 's1',
      shiftDate: '2027-01-05',
      shiftStatus: 'scheduled',
      employeeId: 'p1',
      employeeFirstName: '',
      employeeLastName: '',
      siteId: 'si1',
      siteName: 'Casa Central',
      clientName: 'Banco Sur',
      clientId: 'c1',
      clientCalendarColor: 3,
      startTime: '08:00:00',
      endTime: '12:30:00',
      openEnded: false,
      status: 'expected',
      notes: null,
    },
  ],
  leaves: [
    {
      id: 'l1',
      startsOn: '2027-01-10',
      endsOn: '2027-01-11',
      reason: 'Vacaciones',
      deletedAt: null,
    },
  ],
}

function mocks() {
  const calendar = vi
    .spyOn(api, 'useCoordinatorEmployeeCalendarQuery')
    .mockReturnValue({
      data: CALENDAR,
      isLoading: false,
      isError: false,
    } as never)
  vi.spyOn(settings, 'useHolidaysQuery').mockReturnValue({
    data: [
      {
        id: 'h1',
        holidayDate: '2027-01-01',
        name: 'Año Nuevo',
        deletedAt: null,
      },
    ],
    isLoading: false,
    isError: false,
  } as never)
  return calendar
}

const render = (entry: string) =>
  renderRoute(<SupervisorEmployeeCalendarPage />, {
    path: '/sup/empleados/:profileId',
    entry,
  })

describe('SupervisorEmployeeCalendarPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('entrando directo con el mes en la dirección muestra turnos, licencia con su motivo y feriado', () => {
    const calendar = mocks()
    render('/sup/empleados/p1?mes=2027-01')
    expect(calendar).toHaveBeenCalledWith('p1', '2027-01-01', '2027-01-31')
    expect(screen.getByTestId('mes-titulo')).toHaveTextContent('ENERO 2027')
    expect(screen.getByText('08:00 a 12:30')).toBeVisible()
    expect(screen.getByText('CASA CENTRAL')).toBeVisible()
    expect(screen.getAllByText('VACACIONES')).toHaveLength(2)
    expect(screen.getByText('FERIADO')).toBeVisible()
    expect(screen.getByText('Legajo 7')).toBeVisible()
  })

  it('es solo de lectura: sin imprimir ni editar', () => {
    mocks()
    render('/sup/empleados/p1?mes=2027-01')
    expect(screen.queryByText(/Imprimir/)).not.toBeInTheDocument()
    expect(screen.queryByText(/Editar|Agregar|Quitar/)).not.toBeInTheDocument()
  })

  it('las flechas cambian el mes y piden el nuevo período', () => {
    const calendar = mocks()
    render('/sup/empleados/p1?mes=2027-01')
    fireEvent.click(screen.getByLabelText('Mes siguiente'))
    expect(calendar).toHaveBeenLastCalledWith('p1', '2027-02-01', '2027-02-28')
    expect(screen.getByTestId('mes-titulo')).toHaveTextContent('FEBRERO 2027')
  })
})
