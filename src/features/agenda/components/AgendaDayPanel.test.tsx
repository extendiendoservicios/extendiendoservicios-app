import { useState } from 'react'
import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaDayPanel } from './AgendaDayPanel'

const itemsQuery = vi.hoisted(() => vi.fn())
const holidaysQuery = vi.hoisted(() => vi.fn())

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ userId: 'u1' }),
}))

vi.mock('../queries', () => {
  const mutation = () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  })
  return {
    useAgendaItemsQuery: itemsQuery,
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
vi.mock('@/features/settings/queries', () => ({
  useHolidaysQuery: holidaysQuery,
}))

/** El renglón «Trabajo: X» de la tarjeta (el rótulo va en otro span). */
function trabajo(name: string) {
  return (_: string, element: Element | null) =>
    element?.tagName === 'P' && element.textContent === `Trabajo: ${name}`
}

const suggestions = { places: [], clients: [], employees: [] }
const TODAY = '2026-11-13'

function Harness({ start = TODAY }: { start?: string }) {
  const [date, setDate] = useState(start)
  return (
    <AgendaDayPanel
      date={date}
      today={TODAY}
      onDateChange={setDate}
      suggestions={suggestions}
    />
  )
}

describe('AgendaDayPanel', () => {
  beforeEach(() => {
    itemsQuery.mockReset()
    holidaysQuery.mockReset()
    itemsQuery.mockReturnValue({
      data: [
        makeAgendaItem({ id: 'a', day: '2026-11-13', workType: 'Turno' }),
        makeAgendaItem({ id: 'b', day: '2026-11-14', workType: 'Reunión' }),
      ],
      isLoading: false,
      isError: false,
    })
    holidaysQuery.mockReturnValue({
      data: [
        {
          holidayDate: '2026-11-23',
          name: 'Día de la Soberanía',
          deletedAt: null,
        },
      ],
    })
  })

  it('muestra los eventos del día elegido y cambia con ‹ y ›', () => {
    render(<Harness />)
    expect(screen.getByText(trabajo('Turno'))).toBeInTheDocument()
    expect(screen.queryByText(trabajo('Reunión'))).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(screen.getByText(trabajo('Reunión'))).toBeInTheDocument()
    expect(screen.queryByText(trabajo('Turno'))).not.toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Día anterior' }))
    expect(screen.getByText(trabajo('Turno'))).toBeInTheDocument()
  })

  it('«Hoy» aparece solo en otro día y vuelve a hoy', () => {
    render(<Harness />)
    expect(
      screen.queryByRole('button', { name: 'Hoy' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Día siguiente' }))
    fireEvent.click(screen.getByRole('button', { name: 'Hoy' }))
    expect(screen.getByText(trabajo('Turno'))).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Hoy' }),
    ).not.toBeInTheDocument()
  })

  it('si el día cae en otro mes, carga los eventos de ese mes', () => {
    render(<Harness start="2026-11-30" />)
    expect(itemsQuery).toHaveBeenLastCalledWith('2026-11-01')
    fireEvent.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(itemsQuery).toHaveBeenLastCalledWith('2026-12-01')
  })

  it('los feriados salen del año del día mostrado', () => {
    render(<Harness start="2026-12-31" />)
    expect(holidaysQuery).toHaveBeenLastCalledWith(2026)
    fireEvent.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(holidaysQuery).toHaveBeenLastCalledWith(2027)
  })

  it('el aviso de feriado aparece en el día que corresponde', () => {
    render(<Harness start="2026-11-23" />)
    expect(screen.getByText(/Feriado: Día de la Soberanía/)).toBeInTheDocument()
  })

  it('un día sin eventos muestra el aviso y «Agregar evento» sin abrir el formulario', () => {
    render(<Harness start="2026-11-20" />)
    expect(screen.getByText('No hay eventos este día.')).toBeInTheDocument()
    expect(
      screen.queryByRole('form', { name: 'Evento nuevo' }),
    ).not.toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Agregar evento' }))
    expect(
      screen.getByRole('form', { name: 'Evento nuevo' }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Día siguiente' }))
    expect(
      screen.queryByRole('form', { name: 'Evento nuevo' }),
    ).not.toBeInTheDocument()
  })
})
