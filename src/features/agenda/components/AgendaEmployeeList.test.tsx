import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AgendaEmployeeList } from './AgendaEmployeeList'

const writeText = vi.fn().mockResolvedValue(undefined)

vi.mock('@tanstack/react-query', () => ({
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}))
vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ roles: ['admin'], capabilities: [], userId: 'u1' }),
}))
vi.mock('@/features/planning/queries', () => ({
  planningKeys: { all: ['planning'] },
  useAssignmentsBoardRangeQuery: () => ({ data: [], isLoading: false }),
}))
vi.mock('@/features/workdays/queries', () => ({
  useWorkdaysByDateQuery: () => ({ data: [] }),
}))
vi.mock('../queries', () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  const list = (data: unknown[]) => () => ({ data, isLoading: false })
  return {
    useAgendaStaffQuery: list([
      {
        profileId: 'p1',
        employeeNumber: 7,
        firstName: 'Ana',
        lastName: 'Pérez',
        isCoordinator: false,
      },
    ]),
    useAgendaEmployeeColorsQuery: list([]),
    useAgendaStaffLinesQuery: list([]),
    useAgendaLeavesQuery: list([]),
    useAgendaShiftObservationsQuery: () => ({ data: {} }),
    useSetAgendaEmployeeColorMutation: mutation,
    useSaveAgendaStaffLineMutation: mutation,
    useDeleteAgendaStaffLineMutation: mutation,
    useSetAgendaEmployeeFixedLineMutation: mutation,
  }
})

function renderList() {
  render(
    <MemoryRouter>
      <AgendaEmployeeList />
    </MemoryRouter>,
  )
}

describe('AgendaEmployeeList plegable', () => {
  beforeEach(() => {
    window.localStorage.clear()
    writeText.mockClear()
    // jsdom no implementa el scroll de los elementos.
    Element.prototype.scrollTo = vi.fn()
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })
  })

  it('arranca desplegada y la flechita la pliega: quedan título, flechita y WhatsApp', () => {
    renderList()
    const toggle = screen.getByRole('button', { name: 'Plegar la lista' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    expect(screen.getByRole('button', { name: 'Día anterior' })).toBeVisible()

    fireEvent.click(toggle)

    const plegada = screen.getByRole('button', { name: 'Desplegar la lista' })
    expect(plegada).toHaveAttribute('aria-expanded', 'false')
    expect(
      screen.queryByRole('button', { name: 'Día anterior' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('Lista de empleados')).toBeVisible()
    expect(
      screen.getByRole('button', { name: /Copiar el parte del día/ }),
    ).toBeVisible()
  })

  it('plegada, WhatsApp sigue habilitado y copia el parte', async () => {
    renderList()
    fireEvent.click(screen.getByRole('button', { name: 'Plegar la lista' }))
    const whatsapp = screen.getByRole('button', {
      name: /Copiar el parte del día/,
    })
    expect(whatsapp).toBeEnabled()
    fireEvent.click(whatsapp)
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1))
    expect(writeText.mock.calls[0]?.[0]).toContain('ANA PÉREZ')
  })

  it('recuerda que quedó plegada, por usuario', () => {
    renderList()
    fireEvent.click(screen.getByRole('button', { name: 'Plegar la lista' }))
    expect(window.localStorage.getItem('es.agenda.list.u1')).toBe('collapsed')
  })

  it('con la preferencia guardada arranca plegada', () => {
    window.localStorage.setItem('es.agenda.list.u1', 'collapsed')
    renderList()
    expect(
      screen.getByRole('button', { name: 'Desplegar la lista' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })
})
