import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { makeAgendaItem } from './agendaTestUtils'
import { AgendaDayContent } from './AgendaDayContent'
import { AgendaEventReadCard } from './AgendaEventReadCard'
import { AgendaDeleteDialog } from './AgendaItemActions'

const auth = vi.hoisted(() => ({ userId: 'u1' }))
const state = vi.hoisted((): { preview: unknown; previewError: unknown } => ({
  preview: null,
  previewError: null,
}))
const createSeries = vi.hoisted(() => vi.fn())
const updateFrom = vi.hoisted(() => vi.fn())
const deleteFrom = vi.hoisted(() => vi.fn())
const deleteOne = vi.hoisted(() => vi.fn())
const saveOne = vi.hoisted(() => vi.fn())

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
    useSaveAgendaItemMutation: () => ({
      mutate: saveOne,
      mutateAsync: saveOne,
      isPending: false,
    }),
    useCreateAgendaSeriesMutation: () => ({
      mutate: createSeries,
      mutateAsync: createSeries,
      isPending: false,
    }),
    useUpdateAgendaSeriesFromMutation: () => ({
      mutate: updateFrom,
      isPending: false,
    }),
    useDeleteAgendaSeriesFromMutation: () => ({
      mutate: deleteFrom,
      isPending: false,
    }),
    useDeleteAgendaItemMutation: () => ({
      mutate: deleteOne,
      isPending: false,
    }),
    useAgendaSeriesPreviewQuery: (_rule: unknown, enabled: boolean) => ({
      data: enabled ? state.preview : undefined,
      error: state.previewError,
      isError: Boolean(state.previewError),
      isPending: !enabled || (!state.preview && !state.previewError),
      isFetching: false,
    }),
    useAgendaSeriesQuery: (id: string | null) => ({
      data: id
        ? {
            id,
            mode: 'weekly',
            startsOn: '2026-11-02',
            endsOn: null,
            openEnded: true,
            weekdays: [4, 1],
            weeksOfMonth: [],
            customDates: [],
            includeHolidays: true,
            ownerId: 'u1',
            itemsCount: 10,
            pendingCount: 10,
          }
        : undefined,
    }),
    useSetAgendaItemStatusMutation: mutation,
    useDuplicateAgendaItemMutation: mutation,
    useUnshareAgendaItemMutation: mutation,
    useShareAgendaItemMutation: mutation,
    useAgendaRecipientsQuery: () => ({
      data: [],
      isLoading: false,
      isError: false,
    }),
  }
})

const suggestions = { places: [], clients: [], employees: [] }

function previewOf(count: number) {
  return {
    openEnded: false,
    count,
    dates: Array.from({ length: count }, (_, index) => ({
      date: `2026-11-${String(13 + index).padStart(2, '0')}`,
      weekday: 5,
      isHoliday: false,
      holidayName: null,
    })),
    holidaysSkipped: [],
    generatedUntil: '2026-12-31',
    maxDates: 400,
  }
}

async function openMenu() {
  // Con el teclado: abrir varios menús por archivo con el puntero no es estable en jsdom.
  const trigger = screen.getByRole('button', { name: 'Opciones del evento' })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'Enter' })
  await screen.findByRole('menu')
}

beforeEach(() => {
  auth.userId = 'u1'
  state.preview = null
  state.previewError = null
  for (const fn of [createSeries, updateFrom, deleteFrom, deleteOne, saveOne]) {
    fn.mockReset()
  }
  createSeries.mockResolvedValue({
    seriesId: 's1',
    count: 3,
    firstDay: '2026-11-13',
    lastDay: '2026-11-27',
    openEnded: false,
  })
  document.body.style.pointerEvents = ''
  document.body.removeAttribute('data-scroll-locked')
})

afterEach(async () => {
  // Un menú abierto de una prueba no debe contaminar la siguiente.
  const menu = screen.queryByRole('menu')
  if (menu) {
    fireEvent.keyDown(menu, { key: 'Escape' })
    await waitFor(() => expect(screen.queryByRole('menu')).toBeNull())
  }
})

describe('evento nuevo con «Repetir este evento»', () => {
  function openNew() {
    render(
      <AgendaDayContent
        date="2026-11-13"
        events={[]}
        suggestions={suggestions}
        variant="panel"
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Agregar evento' }))
    fireEvent.change(screen.getByLabelText('Trabajo'), {
      target: { value: 'Reunión' },
    })
  }

  it('apagado agrega un evento como siempre y no muestra la repetición', () => {
    openNew()
    expect(
      screen.queryByRole('group', { name: 'Días de la semana' }),
    ).toBeNull()
    expect(screen.getByRole('button', { name: 'Agregar' })).toBeEnabled()
  })

  it('sin «Hasta» ni «Sin fecha de fin» el botón queda deshabilitado con el motivo', () => {
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    expect(
      screen.getByRole('group', { name: 'Días de la semana' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Agregar y repetir' }),
    ).toBeDisabled()
    expect(
      screen.getByText(
        /Elegí hasta qué fecha se repite o tildá «Sin fecha de fin»/,
      ),
    ).toBeInTheDocument()
  })

  it('«Sin fecha de fin» aclara que la app agrega los siguientes sola', () => {
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Sin fecha de fin' }))
    expect(
      screen.getAllByText(
        /la app va agregando los siguientes sola|La app va agregando los siguientes sola/i,
      ).length,
    ).toBeGreaterThan(0)
  })

  it('«Incluir feriados» viene tildado y «Por semana» es el modo inicial', () => {
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    expect(
      screen.getByRole('checkbox', { name: 'Incluir feriados' }),
    ).toBeChecked()
    expect(screen.getByRole('radio', { name: 'Por semana' })).toBeChecked()
  })

  it('«Días sueltos» sin marcar bloquea con el motivo', () => {
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    fireEvent.click(screen.getByRole('radio', { name: 'Días sueltos' }))
    expect(
      screen.getByText('Marcá al menos un día en el calendario.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Agregar y repetir' }),
    ).toBeDisabled()
  }, 20_000)

  it('con la vista previa lista muestra cuántas fechas y habilita; al guardar crea la serie', async () => {
    state.preview = previewOf(3)
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Sin fecha de fin' }))
    expect(
      await screen.findByText('Vamos a crear 3 fechas'),
    ).toBeInTheDocument()
    const button = screen.getByRole('button', { name: 'Agregar y repetir' })
    expect(button).toBeEnabled()
    fireEvent.click(button)
    await waitFor(() => expect(createSeries).toHaveBeenCalledTimes(1))
    const input = createSeries.mock.calls[0]?.[0] as {
      rule: unknown
      fields: unknown
    }
    expect(input.rule).toMatchObject({
      mode: 'weekly',
      start: '2026-11-13',
      end: null,
      weekdays: [5],
      weeksOfMonth: null,
      includeHolidays: true,
    })
    expect(input.fields).toMatchObject({ workType: 'Reunión' })
  })

  it('con muchas fechas lista las primeras y «… y N más»', async () => {
    state.preview = previewOf(12)
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Sin fecha de fin' }))
    expect(await screen.findByText(/… y 4 más/)).toBeInTheDocument()
  })

  it('si ninguna fecha cumple, avisa y no deja guardar', async () => {
    state.preview = previewOf(0)
    openNew()
    fireEvent.click(screen.getByRole('switch', { name: 'Repetir este evento' }))
    fireEvent.click(screen.getByRole('switch', { name: 'Sin fecha de fin' }))
    expect(
      await screen.findByText('Ninguna fecha cumple con lo que elegiste.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: 'Agregar y repetir' }),
    ).toBeDisabled()
  })
})

describe('menú ⋮ del evento', () => {
  it('el autor de un evento suelto ve «Repetir…» y «Duplicar al mes siguiente»', async () => {
    render(
      <AgendaEventReadCard
        item={makeAgendaItem({ workType: 'Turno' })}
        onEdit={vi.fn()}
      />,
    )
    await openMenu()
    expect(
      screen.getByRole('menuitem', { name: 'Repetir…' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('menuitem', { name: 'Duplicar al mes siguiente' }),
    ).toBeInTheDocument()
  })

  it('un evento con serie no ofrece «Repetir…» ni «Duplicar» y muestra el resumen', async () => {
    render(
      <AgendaEventReadCard
        item={makeAgendaItem({ workType: 'Turno', seriesId: 's1' })}
        onEdit={vi.fn()}
      />,
    )
    expect(screen.getByTestId('agenda-series-info')).toHaveTextContent(
      'Se repite los lunes y jueves, sin fecha de fin',
    )
    await openMenu()
    expect(screen.queryByRole('menuitem', { name: 'Repetir…' })).toBeNull()
    expect(
      screen.queryByRole('menuitem', { name: 'Duplicar al mes siguiente' }),
    ).toBeNull()
  })

  it('un destinatario no ve «Repetir…» y su eliminar sigue siendo «Quitar de mi agenda»', async () => {
    auth.userId = 'u2'
    render(
      <AgendaEventReadCard
        item={makeAgendaItem({
          workType: 'Turno',
          ownerId: 'u1',
          sharedWith: [{ id: 'u2', name: 'Yo' }],
        })}
        onEdit={vi.fn()}
      />,
    )
    await openMenu()
    expect(screen.queryByRole('menuitem', { name: 'Repetir…' })).toBeNull()
    expect(
      screen.getByRole('menuitem', { name: 'Quitar de mi agenda' }),
    ).toBeInTheDocument()
  })

  it('«Repetir…» abre el diálogo y repite a partir del evento existente', async () => {
    state.preview = previewOf(2)
    render(
      <AgendaEventReadCard
        item={makeAgendaItem({ workType: 'Turno' })}
        onEdit={vi.fn()}
      />,
    )
    await openMenu()
    fireEvent.click(screen.getByRole('menuitem', { name: 'Repetir…' }))
    expect(await screen.findByText('Repetir este evento')).toBeInTheDocument()
    fireEvent.click(screen.getByRole('switch', { name: 'Sin fecha de fin' }))
    const button = await screen.findByRole('button', { name: 'Repetir' })
    await waitFor(() => expect(button).toBeEnabled())
    fireEvent.click(button)
    await waitFor(() => expect(createSeries).toHaveBeenCalledTimes(1))
    expect(createSeries.mock.calls[0]?.[0]).toMatchObject({
      fromItemId: 'item-1',
    })
  })
})

describe('eliminar un evento con serie', () => {
  it('el autor elige «Solo este» o «Este y los siguientes»', () => {
    render(
      <AgendaDeleteDialog
        item={makeAgendaItem({ seriesId: 's1' })}
        open
        onOpenChange={vi.fn()}
      />,
    )
    expect(
      screen.getByText(/no borra los que ya están resueltos o cancelados/),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'Solo este' }))
    expect(deleteOne).toHaveBeenCalledWith('item-1', expect.anything())
    expect(deleteFrom).not.toHaveBeenCalled()
    fireEvent.click(
      screen.getByRole('button', { name: 'Este y los siguientes' }),
    )
    expect(deleteFrom).toHaveBeenCalledWith('item-1', expect.anything())
  })

  it('un destinatario no puede eliminar para todos: solo «Quitar de mi agenda»', () => {
    auth.userId = 'u2'
    render(
      <AgendaDeleteDialog
        item={makeAgendaItem({ seriesId: 's1', ownerId: 'u1' })}
        open
        onOpenChange={vi.fn()}
      />,
    )
    expect(
      screen.queryByRole('button', { name: 'Este y los siguientes' }),
    ).toBeNull()
    expect(
      screen.getByRole('button', { name: 'Quitar de mi agenda' }),
    ).toBeInTheDocument()
  })
})

describe('editar un evento con serie', () => {
  async function startEdit(
    item = makeAgendaItem({ workType: 'Turno', seriesId: 's1' }),
  ) {
    render(
      <AgendaDayContent
        date="2026-11-13"
        events={[item]}
        suggestions={suggestions}
        variant="panel"
      />,
    )
    await openMenu()
    fireEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }))
  }

  it('el formulario no ofrece «Duplicar al mes siguiente»', async () => {
    await startEdit()
    expect(screen.getByRole('form', { name: 'Evento' })).toBeInTheDocument()
    expect(
      screen.queryByRole('button', { name: 'Duplicar al mes siguiente' }),
    ).toBeNull()
  })

  it('«Este y los siguientes» manda los seis campos completos y los colores', async () => {
    await startEdit(
      makeAgendaItem({
        workType: 'Turno',
        timeText: '8:30',
        place: 'Sede 1',
        seriesId: 's1',
        borderColor: 2,
        fillColor: 7,
      }),
    )
    fireEvent.change(screen.getByLabelText('Hora'), {
      target: { value: '9:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    expect(
      await screen.findByRole('button', { name: 'Este y los siguientes' }),
    ).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: 'Este y los siguientes' }),
    )
    expect(updateFrom).toHaveBeenCalledTimes(1)
    expect(updateFrom.mock.calls[0]?.[0]).toEqual({
      itemId: 'item-1',
      fields: {
        workType: 'Turno',
        timeText: '9:00',
        place: 'Sede 1',
        clientPerson: '',
        people: '',
        observation: '',
      },
      borderColor: 2,
      fillColor: 7,
    })
    expect(saveOne).not.toHaveBeenCalled()
  })

  it('«Solo este» guarda ese evento con save_agenda_item', async () => {
    await startEdit()
    fireEvent.change(screen.getByLabelText('Hora'), {
      target: { value: '10:00' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    fireEvent.click(await screen.findByRole('button', { name: 'Solo este' }))
    expect(saveOne).toHaveBeenCalledTimes(1)
    expect(saveOne.mock.calls[0]?.[0]).toMatchObject({
      id: 'item-1',
      kind: 'evento',
    })
    expect(updateFrom).not.toHaveBeenCalled()
  })

  it('mover de fecha es siempre «Solo este»: no pregunta', async () => {
    await startEdit()
    fireEvent.change(screen.getByLabelText('Fecha'), {
      target: { value: '2026-11-20' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }))
    await waitFor(() => expect(saveOne).toHaveBeenCalledTimes(1))
    expect(
      screen.queryByRole('button', { name: 'Este y los siguientes' }),
    ).toBeNull()
    expect(updateFrom).not.toHaveBeenCalled()
  })
})
