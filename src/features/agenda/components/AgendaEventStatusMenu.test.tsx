import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaEventReadCard } from './AgendaEventReadCard'

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ roles: ['admin'], capabilities: [], userId: 'u1' }),
}))

vi.mock('../queries', () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useSetAgendaItemStatusMutation: mutation,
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

describe('menú ⋮ del evento (P44, D-07)', () => {
  it('el menú ⋮ del evento tiene el submenú de estado en vez del botón Resuelto', async () => {
    const item = makeAgendaItem({ workType: 'Turno' })
    render(<AgendaEventReadCard item={item} onEdit={vi.fn()} />)
    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Opciones del evento' }),
      { button: 0, ctrlKey: false },
    )
    expect(
      await screen.findByRole('menuitem', { name: /Estado: Pendiente/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('menuitem', { name: /Marcar como resuelto/ }),
    ).not.toBeInTheDocument()
  })
})
