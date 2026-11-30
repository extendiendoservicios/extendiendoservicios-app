import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from '@/features/agenda/components/agendaTestUtils'
import AgendaPage from './AgendaPage'

const media = vi.hoisted(() => ({
  wide: true,
  narrow: false,
  mobile: false,
}))

vi.mock('@/hooks/useMediaQuery', () => ({
  useMediaQuery: (query: string) => {
    if (query.includes('max-width: 767px')) return media.mobile
    if (query.includes('max-width: 1279px')) return media.narrow
    return media.wide
  },
}))
vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ userId: 'u1' }),
}))
vi.mock('@/features/employees/employeeLeaveStatus', () => ({
  todayInBuenosAires: () => '2026-11-13',
}))
vi.mock('@/features/settings/queries', () => ({
  useHolidaysQuery: () => ({ data: [] }),
}))
vi.mock('@/features/agenda/useAgendaSuggestions', () => ({
  useAgendaSuggestions: () => ({ places: [], clients: [], employees: [] }),
}))
vi.mock('@/features/agenda/queries', () => {
  const mutation = () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  })
  return {
    useAgendaItemsQuery: () => ({
      data: [
        makeAgendaItem({ id: 'a', day: '2026-11-20', workType: 'Reunión' }),
      ],
      isLoading: false,
      isError: false,
      dataUpdatedAt: 0,
    }),
    useSaveAgendaItemMutation: mutation,
    useSetAgendaItemResolvedMutation: mutation,
    useDuplicateAgendaItemMutation: mutation,
    useDeleteAgendaItemMutation: mutation,
  }
})
vi.mock('@/features/shifts/components/UpdatedAgo', () => ({
  UpdatedAgo: () => null,
}))
vi.mock('@/features/agenda/components/AgendaPrintButton', () => ({
  AgendaPrintButton: () => null,
}))
vi.mock('@/features/agenda/components/AgendaNewSection', () => ({
  AgendaNewSection: () => <div>Nuevos</div>,
}))
vi.mock('@/features/agenda/components/AgendaNotes', () => ({
  AgendaNotes: () => <section aria-label="Notas">Notas</section>,
}))
vi.mock('@/features/agenda/components/AgendaEmployeeList', () => ({
  AgendaEmployeeList: () => <section aria-label="Lista">Lista</section>,
}))
vi.mock('@/features/agenda/components/AgendaCalculator', () => ({
  AgendaCalculator: () => <section aria-label="Calculadora">Calc</section>,
}))

/** El renglón «Trabajo: X» de la tarjeta (el rótulo va en otro span). */
function trabajo(name: string) {
  return (_: string, element: Element | null) =>
    element?.tagName === 'P' && element.textContent === `Trabajo: ${name}`
}

function renderPage() {
  render(
    <MemoryRouter initialEntries={['/admin/agenda?mes=2026-11']}>
      <AgendaPage />
    </MemoryRouter>,
  )
}

function dayCell(dayNumber: number) {
  return screen.getByRole('gridcell', { name: new RegExp(`^${dayNumber},`) })
}

describe('AgendaPage con paneles plegables', () => {
  beforeEach(() => {
    window.localStorage.clear()
    media.wide = true
    media.narrow = false
    media.mobile = false
  })

  it('el Detalle de jornada arranca en hoy y el clic en un día lo cambia y lo marca, sin popup', () => {
    renderPage()
    expect(screen.queryByText(trabajo('Reunión'))).not.toBeInTheDocument()

    fireEvent.click(dayCell(20))

    expect(screen.getByText(trabajo('Reunión'))).toBeInTheDocument()
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(dayCell(20)).toHaveAttribute('aria-selected', 'true')
    expect(dayCell(13)).toHaveAttribute('aria-selected', 'false')
  })

  it('con el panel plegado, el clic en un día abre el popup', () => {
    renderPage()
    fireEvent.click(
      screen.getByRole('button', { name: 'Plegar Detalle de jornada' }),
    )
    expect(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    ).toHaveAttribute('aria-expanded', 'false')

    fireEvent.click(dayCell(20))

    expect(screen.getByRole('dialog')).toBeInTheDocument()
    expect(window.localStorage.getItem('es.agenda.detail.u1')).toBe('collapsed')
  })

  it('entre 1024 y 1279 px arranca plegado si la persona no eligió otra cosa', () => {
    media.narrow = true
    renderPage()
    expect(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    ).toBeInTheDocument()
  })

  it('la preferencia guardada pisa el arranque por ancho', () => {
    media.narrow = true
    window.localStorage.setItem('es.agenda.detail.u1', 'expanded')
    renderPage()
    expect(
      screen.getByRole('button', { name: 'Plegar Detalle de jornada' }),
    ).toBeInTheDocument()
  })

  it('el panel derecho se pliega a una tira, conserva el foco y recuerda su estado', () => {
    renderPage()
    fireEvent.click(
      screen.getByRole('button', { name: 'Plegar Notas, lista y calculadora' }),
    )
    expect(
      screen.getByRole('button', {
        name: 'Desplegar Notas, lista y calculadora',
      }),
    ).toHaveFocus()
    expect(window.localStorage.getItem('es.agenda.side.u1')).toBe('collapsed')
  })

  it('el panel derecho ordena Notas, Lista y Calculadora', () => {
    renderPage()
    const side = screen.getByRole('complementary', {
      name: 'Notas, lista y calculadora',
    })
    const labels = Array.from(side.querySelectorAll('section')).map((el) =>
      el.getAttribute('aria-label'),
    )
    expect(labels).toEqual(['Notas', 'Lista', 'Calculadora'])
  })

  it('por debajo de 1024 px no hay paneles laterales y el clic abre el popup', () => {
    media.wide = false
    renderPage()
    expect(
      screen.queryByRole('button', { name: /Detalle de jornada/ }),
    ).not.toBeInTheDocument()
    fireEvent.click(dayCell(20))
    expect(screen.getByRole('dialog')).toBeInTheDocument()
  })
})
