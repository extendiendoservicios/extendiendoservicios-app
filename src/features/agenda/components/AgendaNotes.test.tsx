import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaNotes } from './AgendaNotes'

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ roles: ['admin'], capabilities: [], userId: 'u1' }),
}))

vi.mock('../queries', () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useSaveAgendaItemMutation: mutation,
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

describe('AgendaNotes', () => {
  beforeEach(() => window.localStorage.clear())

  it('arranca desplegado y la flechita pliega y recuerda la preferencia', () => {
    const note = makeAgendaItem({ kind: 'nota', body: 'Llamar a Pérez' })
    render(<AgendaNotes items={[note]} month="2026-11-01" />)
    const toggle = screen.getByRole('button', { name: 'Plegar las notas' })
    expect(toggle).toHaveAttribute('aria-expanded', 'true')
    fireEvent.click(toggle)
    const folded = screen.getByRole('button', { name: 'Desplegar las notas' })
    expect(folded).toHaveAttribute('aria-expanded', 'false')
    expect(
      document.getElementById(folded.getAttribute('aria-controls')!),
    ).toHaveAttribute('hidden')
    expect(screen.getByRole('heading', { name: 'Notas' })).toBeVisible()
    expect(screen.getByRole('button', { name: 'Agregar' })).toBeVisible()
    expect(window.localStorage.getItem('es.agenda.notes.u1')).toBe('collapsed')
  })

  it('respeta la preferencia guardada al montar', () => {
    window.localStorage.setItem('es.agenda.notes.u1', 'collapsed')
    render(<AgendaNotes items={[]} month="2026-11-01" />)
    expect(
      screen.getByRole('button', { name: 'Desplegar las notas' }),
    ).toHaveAttribute('aria-expanded', 'false')
  })

  it('AH-15: Agregar con el bloque plegado lo despliega y enfoca el renglón nuevo', () => {
    window.localStorage.setItem('es.agenda.notes.u1', 'collapsed')
    render(<AgendaNotes items={[]} month="2026-11-01" />)
    fireEvent.click(screen.getByRole('button', { name: 'Agregar' }))
    const input = screen.getByRole('textbox', { name: 'Nota nueva' })
    expect(input).toBeVisible()
    expect(input).toHaveFocus()
    expect(
      screen.getByRole('button', { name: 'Plegar las notas' }),
    ).toHaveAttribute('aria-expanded', 'true')
    expect(window.localStorage.getItem('es.agenda.notes.u1')).toBe('expanded')
  })

  it('cada nota tiene cinco acciones, con un solo texto, en una sola línea', () => {
    const note = makeAgendaItem({ kind: 'nota', body: 'Llamar a Pérez' })
    render(<AgendaNotes items={[note]} month="2026-11-01" />)
    const row = screen.getByTestId('agenda-note')
    const buttons = within(row).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Marcar como resuelto',
      'Colores',
      'Duplicar al mes siguiente',
      'Compartir con…',
      'Eliminar',
    ])
    expect(buttons[0]).toHaveTextContent('Resuelto')
    expect(buttons.slice(1).every((b) => b.textContent === '')).toBe(true)
    expect(buttons[0]).toHaveAttribute('aria-pressed', 'false')
  })

  it('la nota resuelta muestra el check activo', () => {
    const note = makeAgendaItem({
      kind: 'nota',
      body: 'Listo',
      resolved: true,
    })
    render(<AgendaNotes items={[note]} month="2026-11-01" />)
    expect(
      screen.getByRole('button', { name: 'Quitar resuelto' }),
    ).toHaveAttribute('aria-pressed', 'true')
  })

  it('al resolver, la nota conserva su relleno y el verde va al botón', () => {
    const note = makeAgendaItem({
      kind: 'nota',
      body: 'Listo',
      resolved: true,
      fillColor: 20,
      fillBeforeResolved: null,
    })
    render(<AgendaNotes items={[note]} month="2026-11-01" />)
    expect(screen.getByTestId('agenda-note').style.background).toBe('')
    expect(screen.getByRole('button', { name: 'Quitar resuelto' })).toHaveClass(
      'bg-success',
    )
  })

  it('el texto de la nota es un textarea multilínea', () => {
    const note = makeAgendaItem({ kind: 'nota', body: 'uno\ndos' })
    render(<AgendaNotes items={[note]} month="2026-11-01" />)
    const field = screen.getByLabelText('Texto de la nota')
    expect(field.tagName).toBe('TEXTAREA')
    expect(field).toHaveValue('uno\ndos')
  })
})

describe('AgendaNotes — alto de las notas (P44, OS-05)', () => {
  beforeEach(() => window.localStorage.clear())

  it('D-17: plegado al cargar, al desplegar la nota se mide y no queda aplastada', () => {
    const callbacks: ResizeObserverCallback[] = []
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(cb: ResizeObserverCallback) {
          callbacks.push(cb)
        }
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    )
    let width = 0
    const widthSpy = vi
      .spyOn(HTMLElement.prototype, 'clientWidth', 'get')
      .mockImplementation(() => width)
    const heightSpy = vi
      .spyOn(HTMLElement.prototype, 'scrollHeight', 'get')
      .mockImplementation(() => (width === 0 ? 0 : 42))
    try {
      window.localStorage.setItem('es.agenda.notes.u1', 'collapsed')
      const note = makeAgendaItem({ kind: 'nota', body: 'NAVIDAD' })
      render(<AgendaNotes items={[note]} month="2026-12-01" />)
      const field = screen.getByRole('textbox', {
        name: 'Texto de la nota',
        hidden: true,
      })
      // Oculto: no se fija un alto de 0 px.
      expect(field.style.height).not.toBe('0px')

      fireEvent.click(
        screen.getByRole('button', { name: 'Desplegar las notas' }),
      )
      width = 220
      callbacks.forEach((cb) => cb([], {} as ResizeObserver))
      expect(field.style.height).toBe('42px')
    } finally {
      widthSpy.mockRestore()
      heightSpy.mockRestore()
      vi.unstubAllGlobals()
    }
  })
})
