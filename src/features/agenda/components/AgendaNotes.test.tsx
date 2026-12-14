import { fireEvent, render, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaNotes } from './AgendaNotes'

vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ roles: ['admin'], capabilities: [], userId: 'u1' }),
}))

const { saveMutate, statusMutate } = vi.hoisted(() => ({
  saveMutate: vi.fn(),
  statusMutate: vi.fn(),
}))

vi.mock('../queries', () => {
  const mutation = () => ({ mutate: vi.fn(), isPending: false })
  return {
    useSaveAgendaItemMutation: () => ({ mutate: saveMutate, isPending: false }),
    useSetAgendaItemStatusMutation: () => ({
      mutate: statusMutate,
      isPending: false,
    }),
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
  beforeEach(() => {
    window.localStorage.clear()
    saveMutate.mockReset()
    statusMutate.mockReset()
  })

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

  it('cada nota tiene seis acciones: estado, fechas, colores, duplicar, compartir y eliminar', () => {
    const note = makeAgendaItem({ kind: 'nota', body: 'Llamar a Pérez' })
    render(<AgendaNotes items={[note]} month="2026-11-01" />)
    const row = screen.getByTestId('agenda-note')
    const buttons = within(row).getAllByRole('button')
    expect(buttons.map((b) => b.getAttribute('aria-label'))).toEqual([
      'Estado: Pendiente',
      'Fechas y horario',
      'Colores',
      'Duplicar al mes siguiente',
      'Compartir con…',
      'Eliminar',
    ])
    expect(buttons.slice(1).every((b) => b.textContent === '')).toBe(true)
  })

  it('D-08: resuelta lleva tilde verde y conserva sus colores; cancelada, cruz roja y texto tachado', () => {
    const done = makeAgendaItem({
      id: 'a',
      kind: 'nota',
      body: 'Listo',
      status: 'done',
      resolved: true,
      fillColor: 12,
    })
    const cancelled = makeAgendaItem({
      id: 'b',
      kind: 'nota',
      body: 'Ya no',
      status: 'cancelled',
      resolved: true,
    })
    render(<AgendaNotes items={[done, cancelled]} month="2026-11-01" />)
    const [doneRow, cancelledRow] = screen.getAllByTestId('agenda-note')
    expect(within(doneRow!).getByRole('img', { name: 'Resuelto' })).toHaveClass(
      'text-success',
    )
    expect(doneRow!.style.background).not.toBe('')
    expect(within(doneRow!).getByLabelText('Texto de la nota')).not.toHaveClass(
      'line-through',
    )
    expect(
      within(cancelledRow!).getByRole('img', { name: 'Cancelado' }),
    ).toHaveClass('text-danger')
    expect(
      within(cancelledRow!).getByLabelText('Texto de la nota'),
    ).toHaveClass('line-through')
  })

  it('D-03: primero las notas con fecha, por desde y hora; después las sin fecha; lo cerrado al final de cada grupo', () => {
    const notes = [
      makeAgendaItem({
        id: '1',
        kind: 'nota',
        body: 'sin fecha B',
        position: 2,
      }),
      makeAgendaItem({
        id: '2',
        kind: 'nota',
        body: 'sin fecha A',
        position: 1,
      }),
      makeAgendaItem({
        id: '3',
        kind: 'nota',
        body: 'con hora',
        remindFrom: '2026-12-15',
        timeFrom: '09:00',
      }),
      makeAgendaItem({
        id: '4',
        kind: 'nota',
        body: 'sin hora',
        remindFrom: '2026-12-15',
      }),
      makeAgendaItem({
        id: '5',
        kind: 'nota',
        body: 'cerrada con fecha',
        remindFrom: '2026-12-01',
        status: 'done',
        resolved: true,
      }),
      makeAgendaItem({
        id: '6',
        kind: 'nota',
        body: 'cerrada sin fecha',
        status: 'cancelled',
        resolved: true,
        position: 0,
      }),
    ]
    render(<AgendaNotes items={notes} month="2026-12-01" />)
    expect(
      screen
        .getAllByLabelText('Texto de la nota')
        .map((field) => (field as HTMLTextAreaElement).value),
    ).toEqual([
      'sin hora',
      'con hora',
      'cerrada con fecha',
      'sin fecha A',
      'sin fecha B',
      'cerrada sin fecha',
    ])
  })

  it('D-04: la nota con fechas muestra la línea chica arriba del texto', () => {
    const note = makeAgendaItem({
      kind: 'nota',
      body: 'Reunión',
      remindFrom: '2026-12-15',
      remindTo: '2026-12-15',
      timeFrom: '09:00',
      timeTo: '11:00',
    })
    render(<AgendaNotes items={[note]} month="2026-12-01" />)
    expect(screen.getByTestId('agenda-note-when')).toHaveTextContent(
      'Mar 15 dic · 9:00–11:00',
    )
  })

  it('D-06: una nota con fechas no ofrece «Duplicar al mes siguiente»', () => {
    const note = makeAgendaItem({
      kind: 'nota',
      body: 'Con fechas',
      remindFrom: '2026-12-15',
    })
    render(<AgendaNotes items={[note]} month="2026-12-01" />)
    expect(
      screen.queryByRole('button', { name: 'Duplicar al mes siguiente' }),
    ).not.toBeInTheDocument()
  })

  it('D-04: el panel de fechas valida antes de guardar y manda los campos a save_agenda_item', async () => {
    const note = makeAgendaItem({
      id: 'n1',
      month: '2026-11-01',
      kind: 'nota',
      body: 'Llamar',
      borderColor: 2,
    })
    render(<AgendaNotes items={[note]} month="2026-12-01" />)
    fireEvent.click(screen.getByRole('button', { name: 'Fechas y horario' }))
    const from = await screen.findByLabelText('Recordar desde')
    fireEvent.change(from, { target: { value: '2026-12-20' } })
    fireEvent.change(screen.getByLabelText('Hasta'), {
      target: { value: '2026-12-10' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('alert')).toHaveTextContent(
      'no puede ser anterior a «desde»',
    )
    expect(saveMutate).not.toHaveBeenCalled()

    fireEvent.change(screen.getByLabelText('Hasta'), {
      target: { value: '2026-12-24' },
    })
    fireEvent.change(screen.getByLabelText('Horario de'), {
      target: { value: '09:00' },
    })
    fireEvent.change(screen.getByLabelText('Horario a'), {
      target: { value: '08:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(screen.getByRole('alert')).toHaveTextContent('posterior')
    fireEvent.change(screen.getByLabelText('Horario a'), {
      target: { value: '11:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(saveMutate).toHaveBeenCalledTimes(1)
    expect(saveMutate.mock.calls[0]?.[0]).toMatchObject({
      id: 'n1',
      kind: 'nota',
      // La nota conserva su mes: con «desde» el servidor lo deriva.
      month: '2026-11-01',
      borderColor: 2,
      fields: {
        body: 'Llamar',
        remindFrom: '2026-12-20',
        remindTo: '2026-12-24',
        timeFrom: '09:00',
        timeTo: '11:00',
      },
    })
  })

  it('editar el texto de una nota con fechas no pierde las fechas', () => {
    const note = makeAgendaItem({
      id: 'n1',
      kind: 'nota',
      body: 'Llamar',
      remindFrom: '2026-12-15',
      timeFrom: '09:30',
    })
    render(<AgendaNotes items={[note]} month="2026-12-01" />)
    const field = screen.getByLabelText('Texto de la nota')
    fireEvent.change(field, { target: { value: 'Llamar a Pérez' } })
    fireEvent.blur(field)
    expect(saveMutate.mock.calls[0]?.[0]).toMatchObject({
      fields: {
        body: 'Llamar a Pérez',
        remindFrom: '2026-12-15',
        timeFrom: '09:30',
      },
    })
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
