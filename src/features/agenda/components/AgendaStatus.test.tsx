import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaStatusMenu } from './AgendaStatus'
import { AgendaEventReadCard } from './AgendaEventReadCard'
import { AgendaCalendar } from './AgendaCalendar'
import { buildAgendaGrid } from '../agendaMonth'

const { statusMutate } = vi.hoisted(() => ({ statusMutate: vi.fn() }))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ roles: ['admin'], capabilities: [], userId: 'u1' }),
}))

vi.mock('../queries', () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useSetAgendaItemStatusMutation: () => ({
      mutate: statusMutate,
      isPending: false,
    }),
    useSaveAgendaItemMutation: mutation,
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

beforeEach(() => statusMutate.mockReset())

describe('menú de estado (P44, D-07)', () => {
  it('ofrece Pendiente, Resuelto y Cancelado y llama a set_agenda_item_status', async () => {
    const item = makeAgendaItem({ id: 'e1', kind: 'nota', body: 'Llamar' })
    render(<AgendaStatusMenu item={item} />)
    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Estado: Pendiente' }),
      { button: 0, ctrlKey: false },
    )
    const options = await screen.findAllByRole('menuitemradio')
    expect(options.map((o) => o.textContent)).toEqual([
      'Pendiente',
      'Resuelto',
      'Cancelado',
    ])
    expect(
      screen.getByRole('menuitemradio', { name: 'Pendiente' }),
    ).toBeChecked()
    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Cancelado' }))
    expect(statusMutate).toHaveBeenCalledWith(
      { id: 'e1', status: 'cancelled' },
      expect.any(Object),
    )
  })
})

describe('estado de los eventos (P44, D-08)', () => {
  it('la tarjeta de lectura pone la cruz roja y tacha el texto, sin tocar los colores', () => {
    const item = makeAgendaItem({
      workType: 'Reunión',
      status: 'cancelled',
      resolved: true,
      borderColor: 1,
      fillColor: 12,
    })
    render(<AgendaEventReadCard item={item} onEdit={vi.fn()} />)
    const card = screen.getByTestId('agenda-event-read')
    expect(within(card).getByRole('img', { name: 'Cancelado' })).toHaveClass(
      'text-danger',
    )
    expect(within(card).getByText('Reunión').closest('div')).toHaveClass(
      'line-through',
    )
    expect(card.style.background).not.toBe('')
    expect(within(card).queryByText('Resuelto')).not.toBeInTheDocument()
  })

  it('en el calendario el evento resuelto lleva tilde y el cancelado, cruz y tachado', () => {
    const items = [
      makeAgendaItem({
        id: 'a',
        workType: 'Hecho',
        day: '2026-11-13',
        status: 'done',
        resolved: true,
      }),
      makeAgendaItem({
        id: 'b',
        workType: 'Anulado',
        day: '2026-11-13',
        status: 'cancelled',
        resolved: true,
      }),
    ]
    render(
      <AgendaCalendar
        weeks={buildAgendaGrid(2026, 11, items)}
        today="2026-11-13"
        onOpenDay={vi.fn()}
      />,
    )
    expect(screen.getByRole('img', { name: 'Resuelto' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: 'Cancelado' })).toBeInTheDocument()
    expect(screen.getByText('Anulado').closest('span')).toHaveClass(
      'line-through',
    )
  })
})
