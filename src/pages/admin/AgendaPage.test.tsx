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
    if (query.includes('max-width: 1439px')) return media.narrow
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
    useAgendaRealtime: () => undefined,
    useAgendaItemsQuery: () => ({
      data: [
        makeAgendaItem({ id: 'a', day: '2026-11-20', workType: 'Reunión' }),
      ],
      isLoading: false,
      isError: false,
      dataUpdatedAt: 0,
    }),
    useSaveAgendaItemMutation: mutation,
    useCreateAgendaSeriesMutation: mutation,
    useAgendaSeriesPreviewQuery: () => ({
      data: undefined,
      isPending: true,
      isFetching: false,
      isError: false,
    }),
    useSetAgendaItemStatusMutation: mutation,
    useDuplicateAgendaItemMutation: mutation,
    useDeleteAgendaItemMutation: mutation,
    useUnshareAgendaItemMutation: mutation,
    useShareAgendaItemMutation: mutation,
    useAgendaRecipientsQuery: () => ({
      data: [],
      isLoading: false,
      isError: false,
    }),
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

  it('por debajo de 1440 px arranca desplegado el derecho y plegado el Detalle', () => {
    media.narrow = true
    renderPage()
    expect(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Plegar Notas, lista y calculadora' }),
    ).toBeInTheDocument()
  })

  it('por debajo de 1440 px, desplegar un panel pliega el otro y guarda ambos', () => {
    media.narrow = true
    renderPage()
    fireEvent.click(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    )
    expect(
      screen.getByRole('button', { name: 'Plegar Detalle de jornada' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', {
        name: 'Desplegar Notas, lista y calculadora',
      }),
    ).toBeInTheDocument()
    expect(window.localStorage.getItem('es.agenda.detail.u1')).toBe('expanded')
    expect(window.localStorage.getItem('es.agenda.side.u1')).toBe('collapsed')

    fireEvent.click(
      screen.getByRole('button', {
        name: 'Desplegar Notas, lista y calculadora',
      }),
    )
    expect(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Plegar Notas, lista y calculadora' }),
    ).toBeInTheDocument()
  })

  it('por debajo de 1440 px, con los dos guardados desplegados gana el derecho sin pisar lo guardado', () => {
    media.narrow = true
    window.localStorage.setItem('es.agenda.detail.u1', 'expanded')
    window.localStorage.setItem('es.agenda.side.u1', 'expanded')
    renderPage()
    expect(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Plegar Notas, lista y calculadora' }),
    ).toBeInTheDocument()
    expect(window.localStorage.getItem('es.agenda.detail.u1')).toBe('expanded')
  })

  it('desde 1440 px los dos paneles pueden estar desplegados a la vez', () => {
    window.localStorage.setItem('es.agenda.detail.u1', 'expanded')
    window.localStorage.setItem('es.agenda.side.u1', 'expanded')
    renderPage()
    expect(
      screen.getByRole('button', { name: 'Plegar Detalle de jornada' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Plegar Notas, lista y calculadora' }),
    ).toBeInTheDocument()
  })

  it('desde 1440 px, desplegar un panel no pliega el otro', () => {
    renderPage()
    fireEvent.click(
      screen.getByRole('button', { name: 'Plegar Detalle de jornada' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Desplegar Detalle de jornada' }),
    )
    expect(
      screen.getByRole('button', { name: 'Plegar Notas, lista y calculadora' }),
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

  it('un día sin eventos en el Detalle muestra el aviso y «Agregar evento» sin abrir el formulario, y al cambiar de día se cierra', () => {
    renderPage()
    expect(screen.getByText('No hay eventos este día.')).toBeInTheDocument()
    expect(
      screen.queryByRole('form', { name: 'Evento nuevo' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Agregar evento' }))
    expect(
      screen.getByRole('form', { name: 'Evento nuevo' }),
    ).toBeInTheDocument()
    fireEvent.click(dayCell(14))
    expect(
      screen.queryByRole('form', { name: 'Evento nuevo' }),
    ).not.toBeInTheDocument()
    expect(screen.getByText('No hay eventos este día.')).toBeInTheDocument()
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
