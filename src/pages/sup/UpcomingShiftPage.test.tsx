import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SupervisorUpcomingShiftPage from './UpcomingShiftPage'
import * as todayModule from '@/api/supervisorToday'
import { makeTodayShift } from '@/features/coordinator/fixtures'
import { renderRoute } from '@/features/coordinator/testUtils'

/** SUP-11 (P45.4, D-19): detalle de solo consulta de un turno de otro día. */
function mockMonth(data: ReturnType<typeof makeTodayShift>[] | undefined) {
  return vi
    .spyOn(todayModule, 'useSupervisorShiftsMonthQuery')
    .mockReturnValue({
      data,
      isLoading: false,
      isError: data === undefined,
    } as never)
}

const SHIFT = makeTodayShift({
  shiftId: 'sh7',
  shiftDate: '2026-12-26',
  clientName: 'Banco Sur',
  siteName: 'Casa Central',
  requiredStaff: 3,
  assignedEmployees: [
    {
      assignmentId: 'a1',
      employeeId: 'e1',
      firstName: 'Ana',
      lastName: 'Ruiz',
      status: 'expected',
      checkInAt: null,
      checkOutAt: null,
    },
  ],
})

function renderPage(entry = '/sup/proximos/sh7?dia=2026-12-26') {
  return renderRoute(<SupervisorUpcomingShiftPage />, {
    path: '/sup/proximos/:shiftId',
    entry,
  })
}

describe('SupervisorUpcomingShiftPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('muestra horario, sede, empleados y faltantes, sin «Supervisar» ni retiro de insumos', () => {
    const spy = mockMonth([SHIFT])
    renderPage()

    // Pide el mes de la fecha de la dirección (entrada directa o recarga).
    expect(spy).toHaveBeenCalledWith(
      '2026-12',
      '2026-12-01',
      '2026-12-31',
      true,
    )
    expect(screen.getByText('Banco Sur')).toBeVisible()
    expect(screen.getByText('Casa Central')).toBeVisible()
    // La fecha sale del turno, no de la dirección.
    expect(screen.getByText(/^Sábado 26 de diciembre · /)).toBeVisible()
    expect(screen.getAllByText('Ana Ruiz').length).toBeGreaterThan(0)
    expect(screen.getByText('Faltan cubrir 2 lugares')).toBeVisible()
    expect(screen.getByText('Quién más lo supervisa')).toBeVisible()
    expect(screen.queryByText(/Supervisar/)).not.toBeInTheDocument()
    expect(screen.queryByText(/insumos/i)).not.toBeInTheDocument()
  })

  it('si el turno no está entre los del mes, lo dice', () => {
    mockMonth([makeTodayShift({ shiftId: 'otro' })])
    renderPage()
    expect(screen.getByText(/No encontramos ese turno/)).toBeVisible()
  })

  it('sin fecha en la dirección no consulta nada y avisa', () => {
    const spy = mockMonth([SHIFT])
    renderPage('/sup/proximos/sh7')
    expect(spy).toHaveBeenCalledWith(
      expect.any(String),
      expect.any(String),
      expect.any(String),
      false,
    )
    expect(screen.getByText(/No encontramos ese turno/)).toBeVisible()
  })

  it('«Volver» sin historial va a Próximos días con el mismo día', () => {
    mockMonth([SHIFT])
    renderPage()
    fireEvent.click(
      screen.getByRole('button', { name: /Volver a Próximos días/ }),
    )
    expect(screen.getByText('otra pantalla')).toBeInTheDocument()
  })
})
