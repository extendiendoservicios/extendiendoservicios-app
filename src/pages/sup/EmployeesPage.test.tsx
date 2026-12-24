import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import SupervisorEmployeesPage from './EmployeesPage'
import * as api from '@/api/coordinatorEmployees'
import { renderRoute } from '@/features/coordinator/testUtils'

/** SUP-12 (P45.5, D-21): listado de empleados activos con buscador. */
const ROWS: api.CoordinatorEmployee[] = [
  {
    profileId: 'p2',
    firstName: 'María',
    lastName: 'Gómez',
    employeeNumber: 12,
    avatarPath: null,
    isCoordinator: true,
  },
  {
    profileId: 'p1',
    firstName: 'José',
    lastName: 'Pérez',
    employeeNumber: 7,
    avatarPath: null,
    isCoordinator: false,
  },
]

function mockList(data: api.CoordinatorEmployee[] | undefined) {
  vi.spyOn(api, 'useCoordinatorEmployeesQuery').mockReturnValue({
    data,
    isLoading: false,
    isError: data === undefined,
  } as never)
}

const render = (entry = '/sup/empleados') =>
  renderRoute(<SupervisorEmployeesPage />, { path: '/sup/empleados', entry })

describe('SupervisorEmployeesPage', () => {
  afterEach(() => vi.restoreAllMocks())

  it('el buscador dibuja la lupa dentro de su propio contenedor', () => {
    mockList(ROWS)
    render()
    const input = screen.getByLabelText('Buscar empleado')
    const box = input.parentElement as HTMLElement
    expect(box.querySelector('svg[aria-hidden="true"]')).not.toBeNull()
  })

  it('lista por legajo, con el legajo, la marca de coordinador y el enlace al calendario', () => {
    mockList(ROWS)
    render()
    const links = screen.getAllByRole('link')
    expect(links.map((l) => l.getAttribute('href'))).toEqual([
      '/sup/empleados/p1',
      '/sup/empleados/p2',
    ])
    expect(screen.getByText('Legajo 7')).toBeVisible()
    expect(screen.getByText('Legajo 12 · Coordinador')).toBeVisible()
  })

  it('busca sin distinguir acentos', () => {
    mockList(ROWS)
    render()
    fireEvent.change(screen.getByLabelText('Buscar empleado'), {
      target: { value: 'jose' },
    })
    expect(screen.getAllByRole('link')).toHaveLength(1)
    expect(screen.getAllByText('José Pérez').length).toBeGreaterThan(0)
  })

  it('toma la búsqueda de la dirección y avisa si no hay coincidencias', () => {
    mockList(ROWS)
    render('/sup/empleados?q=zzz')
    expect(screen.getByLabelText('Buscar empleado')).toHaveValue('zzz')
    expect(
      screen.getByText('No hay empleados que coincidan con la búsqueda.'),
    ).toBeVisible()
  })

  it('muestra el error de carga', () => {
    mockList(undefined)
    render()
    expect(screen.getByText(/No pudimos cargar los empleados/)).toBeVisible()
  })
})
