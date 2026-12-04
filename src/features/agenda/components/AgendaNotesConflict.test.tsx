import { fireEvent, render, screen } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaNotes } from './AgendaNotes'

const { saveMock } = vi.hoisted(() => ({ saveMock: vi.fn() }))

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ roles: ['admin'], capabilities: [], userId: 'u1' }),
}))

vi.mock('../queries', () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useSaveAgendaItemMutation: () => ({ mutate: saveMock, isPending: false }),
    useSetAgendaItemResolvedMutation: mutation,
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

const textbox = () => screen.getByRole('textbox', { name: 'Texto de la nota' })

function renderWith(body: string) {
  const view = render(
    <AgendaNotes
      items={[makeAgendaItem({ kind: 'nota', body })]}
      month="2026-11-01"
    />,
  )
  return (next: string) =>
    view.rerender(
      <AgendaNotes
        items={[makeAgendaItem({ kind: 'nota', body: next })]}
        month="2026-11-01"
      />,
    )
}

describe('AgendaNotes: cambios de otra persona (P42.3, D-13)', () => {
  beforeEach(() => {
    window.localStorage.clear()
    saveMock.mockReset()
  })

  it('sin edición local, el cambio remoto se aplica directo', () => {
    const rerender = renderWith('Llamar a Pérez')
    rerender('Llamar a Gómez')
    expect(textbox()).toHaveValue('Llamar a Gómez')
  })

  it('mientras se escribe, el cambio remoto no pisa el texto', () => {
    const rerender = renderWith('Llamar a Pérez')
    fireEvent.change(textbox(), { target: { value: 'Llamar a Pérez hoy' } })
    rerender('Llamar a Gómez')
    expect(textbox()).toHaveValue('Llamar a Pérez hoy')
  })

  it('al salir del campo con cambio remoto avisa y no guarda; «Guardar la mía» guarda lo local', () => {
    const rerender = renderWith('Llamar a Pérez')
    fireEvent.change(textbox(), { target: { value: 'Llamar a Pérez hoy' } })
    rerender('Llamar a Gómez')
    fireEvent.blur(textbox())
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Otra persona cambió esta nota.',
    )
    expect(saveMock).not.toHaveBeenCalled()

    fireEvent.click(screen.getByRole('button', { name: 'Guardar la mía' }))
    expect(saveMock).toHaveBeenCalledTimes(1)
    expect(saveMock.mock.calls[0]?.[0]).toMatchObject({
      id: 'item-1',
      kind: 'nota',
      fields: { body: 'Llamar a Pérez hoy' },
    })
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('«Ver su versión» descarta lo local y muestra la del servidor', () => {
    const rerender = renderWith('Llamar a Pérez')
    fireEvent.change(textbox(), { target: { value: 'Llamar a Pérez hoy' } })
    rerender('Llamar a Gómez')
    fireEvent.blur(textbox())
    fireEvent.click(screen.getByRole('button', { name: 'Ver su versión' }))
    expect(textbox()).toHaveValue('Llamar a Gómez')
    expect(saveMock).not.toHaveBeenCalled()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('sin cambio remoto, salir del campo guarda como siempre', () => {
    renderWith('Llamar a Pérez')
    fireEvent.change(textbox(), { target: { value: 'Llamar a Pérez hoy' } })
    fireEvent.blur(textbox())
    expect(saveMock).toHaveBeenCalledTimes(1)
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })
})
