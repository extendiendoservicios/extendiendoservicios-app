import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaShareDialog } from './AgendaShareDialog'
import { AgendaSharedIndicator } from './AgendaSharedIndicator'
import { AgendaEventReadCard } from './AgendaEventReadCard'
import { AgendaDeleteDialog } from './AgendaItemActions'

const auth = vi.hoisted(() => ({ userId: 'u1' }))
const share = vi.hoisted(() => vi.fn())
const unshare = vi.hoisted(() => vi.fn())
const remove = vi.hoisted(() => vi.fn())

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ userId: auth.userId }),
}))
vi.mock('../queries', () => {
  const mutation = () => ({
    mutate: vi.fn(),
    mutateAsync: vi.fn(),
    isPending: false,
  })
  return {
    useAgendaRecipientsQuery: () => ({
      data: [
        { id: 'u1', name: 'Yo Mismo' },
        { id: 'u2', name: 'María Gómez' },
        { id: 'u3', name: 'Ana Pérez' },
        { id: 'u4', name: 'Juan Díaz' },
      ],
      isLoading: false,
      isError: false,
    }),
    useShareAgendaItemMutation: () => ({
      mutateAsync: share,
      isPending: false,
    }),
    useUnshareAgendaItemMutation: () => ({
      mutateAsync: unshare,
      mutate: unshare,
      isPending: false,
    }),
    useDeleteAgendaItemMutation: () => ({ mutate: remove, isPending: false }),
    useSaveAgendaItemMutation: mutation,
    useSetAgendaItemResolvedMutation: mutation,
    useDuplicateAgendaItemMutation: mutation,
  }
})

beforeEach(() => {
  share.mockReset().mockResolvedValue(undefined)
  unshare.mockReset().mockResolvedValue(undefined)
  remove.mockReset()
  auth.userId = 'u1'
  document.body.style.pointerEvents = ''
  document.body.removeAttribute('data-scroll-locked')
})

describe('menú del destinatario', () => {
  it('ofrece «Quitar de mi agenda» y no «Eliminar», y avisa que los demás lo siguen viendo', async () => {
    auth.userId = 'u2'
    const item = makeAgendaItem({
      ownerId: 'u1',
      ownerName: 'María',
      workType: 'Turno',
      sharedWith: [{ id: 'u2', name: 'Yo' }],
    })
    const { baseElement } = render(
      <AgendaEventReadCard item={item} onEdit={vi.fn()} />,
    )
    fireEvent.pointerDown(
      screen.getByRole('button', { name: 'Opciones del evento' }),
      { button: 0, ctrlKey: false },
    )
    const quitar = await screen.findByRole('menuitem', {
      name: 'Quitar de mi agenda',
    })
    expect(screen.queryByRole('menuitem', { name: 'Eliminar' })).toBeNull()
    expect(
      screen.getByRole('menuitem', { name: 'Compartir con…' }),
    ).toBeTruthy()
    fireEvent.click(quitar)
    expect(await screen.findByText(/los demás lo siguen viendo/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Quitar de mi agenda' }))
    expect(unshare).toHaveBeenCalledWith(
      { id: 'item-1', profileId: 'u2' },
      expect.anything(),
    )
    expect(remove).not.toHaveBeenCalled()
    expect(baseElement.textContent?.toLowerCase()).not.toContain('pizarra')
  })

  it('el autor conserva «Eliminar» y se le avisa que se borra para todos', () => {
    const item = makeAgendaItem({
      sharedWith: [{ id: 'u2', name: 'María' }],
    })
    render(<AgendaDeleteDialog item={item} open onOpenChange={vi.fn()} />)
    expect(screen.getByText(/se borra para todos/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Eliminar' })).toBeTruthy()
    expect(screen.queryByText(/Quitar de mi agenda/)).toBeNull()
  })
})

describe('indicador', () => {
  it('autor: «Compartido con Ana, Juan»', () => {
    const item = makeAgendaItem({
      sharedWith: [
        { id: 'a', name: 'Ana' },
        { id: 'j', name: 'Juan' },
      ],
    })
    render(<AgendaSharedIndicator item={item} />)
    expect(screen.getByLabelText('Compartido con Ana, Juan')).toBeTruthy()
  })
  it('destinatario: «De María»', () => {
    auth.userId = 'u2'
    const item = makeAgendaItem({
      ownerId: 'u1',
      ownerName: 'María',
      sharedWith: [{ id: 'u2', name: 'Yo' }],
    })
    render(<AgendaSharedIndicator item={item} />)
    expect(screen.getByLabelText('De María')).toBeTruthy()
  })
  it('sin compartir no dibuja nada', () => {
    const { container } = render(
      <AgendaSharedIndicator item={makeAgendaItem()} />,
    )
    expect(container.firstChild).toBeNull()
  })
})

describe('Compartir con la agenda de…', () => {
  it('como autor: ofrece a los demás, tilda los actuales y guarda altas y bajas', async () => {
    const item = makeAgendaItem({
      ownerId: 'u1',
      sharedWith: [{ id: 'u3', name: 'Ana Pérez' }],
    })
    render(<AgendaShareDialog item={item} open onOpenChange={vi.fn()} />)
    expect(screen.getByText('Compartir con la agenda de…')).toBeTruthy()
    expect(screen.queryByLabelText('Yo Mismo')).toBeNull()
    const ana = screen.getByRole('checkbox', { name: 'Ana Pérez' })
    expect(ana.getAttribute('aria-checked')).toBe('true')
    expect((ana as HTMLButtonElement).disabled).toBe(false)
    fireEvent.click(screen.getByRole('checkbox', { name: 'María Gómez' }))
    fireEvent.click(ana)
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(unshare).toHaveBeenCalled())
    expect(share).toHaveBeenCalledWith({ id: 'item-1', profileIds: ['u2'] })
    expect(unshare).toHaveBeenCalledWith({ id: 'item-1', profileId: 'u3' })
  })

  it('como destinatario: los ya compartidos van deshabilitados y no hay bajas', async () => {
    auth.userId = 'u2'
    const item = makeAgendaItem({
      ownerId: 'u1',
      ownerName: 'Yo Mismo',
      sharedWith: [
        { id: 'u2', name: 'María Gómez' },
        { id: 'u3', name: 'Ana Pérez' },
      ],
    })
    render(<AgendaShareDialog item={item} open onOpenChange={vi.fn()} />)
    const ana = screen.getByRole('checkbox', { name: 'Ana Pérez' })
    expect((ana as HTMLButtonElement).disabled).toBe(true)
    fireEvent.click(screen.getByRole('checkbox', { name: 'Juan Díaz' }))
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(share).toHaveBeenCalled())
    expect(share).toHaveBeenCalledWith({ id: 'item-1', profileIds: ['u4'] })
    expect(unshare).not.toHaveBeenCalled()
  })
})
