import { act, fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { OpenShortagesSection } from './OpenShortagesSection'
import { ApiError } from '@/api/errors'
import {
  makeOpenShortage,
  mockStockQueries,
  renderStockRoute,
} from '../testUtils'

/**
 * «Avisos de faltante» del coordinador (P44.4, D-19, D-20): lista con quién
 * avisó y dónde, contador, estado vacío, «Entregar» hacia el retiro y
 * «Resolver» con nota obligatoria.
 */
function setup(
  options: Parameters<typeof mockStockQueries>[0] = {},
  online = true,
) {
  const mocks = mockStockQueries({ ...options, online })
  renderStockRoute(<OpenShortagesSection base="/sup" online={online} />, {
    path: '/sup/insumos',
    entry: '/sup/insumos',
  })
  return mocks
}

afterEach(() => vi.restoreAllMocks())

describe('OpenShortagesSection', () => {
  it('lista los avisos abiertos con artículo o texto, quién avisó, dónde y el comentario, y cuenta', () => {
    setup({
      openShortages: [
        makeOpenShortage({
          id: 'r1',
          shiftId: 'sh1',
          shiftDate: '2030-01-02',
          startTime: '08:00:00',
          endTime: '12:00:00',
          siteName: 'Sede Centro',
          clientName: 'Limpiadora SRL',
          comment: 'queda poco',
        }),
        makeOpenShortage({
          id: 'r2',
          supplyId: null,
          supplyLabel: null,
          description: 'Guantes talle M',
          reportedByName: 'Beto Ruiz',
          siteId: 'si1',
          siteName: 'Sede Norte',
          clientName: 'Otra SA',
        }),
      ],
    })

    expect(screen.getByLabelText('2 abiertos')).toBeInTheDocument()
    expect(screen.getByText('Lavandina · 1 L')).toBeInTheDocument()
    expect(screen.getByText(/Avisó Ana Pérez/)).toBeInTheDocument()
    expect(
      screen.getByText(/Turno: Limpiadora SRL · Sede Centro · .*08:00–12:00/),
    ).toBeInTheDocument()
    expect(screen.getByText('“queda poco”')).toBeInTheDocument()
    expect(screen.getByText('Guantes talle M')).toBeInTheDocument()
    expect(screen.getByText(/Avisó Beto Ruiz/)).toBeInTheDocument()
    expect(screen.getByText('Sede: Otra SA · Sede Norte')).toBeInTheDocument()
  })

  it('sin avisos abiertos muestra el estado vacío y no hay contador', () => {
    setup({ openShortages: [] })
    expect(
      screen.getByText('No hay avisos de faltante abiertos'),
    ).toBeInTheDocument()
    expect(screen.queryByLabelText(/abiertos$/)).not.toBeInTheDocument()
  })

  it('«Entregar» lleva al retiro con el aviso', () => {
    setup({ openShortages: [makeOpenShortage({ id: 'r7' })] })
    expect(
      screen.getByRole('link', { name: 'Entregar Lavandina · 1 L' }),
    ).toHaveAttribute('href', '/sup/insumos/retirar?aviso=r7')
  })

  it('«Resolver» pide una nota: sin nota no deja, la sugerencia la completa y llama a la RPC', async () => {
    const { resolve } = setup({
      openShortages: [makeOpenShortage({ id: 'r1' })],
    })

    fireEvent.click(
      screen.getByRole('button', { name: 'Resolver Lavandina · 1 L' }),
    )
    const dialog = screen.getByRole('dialog')
    const confirm = within(dialog).getByRole('button', { name: 'Resolver' })
    expect(confirm).toBeDisabled()

    fireEvent.click(within(dialog).getByRole('button', { name: 'Se compró' }))
    expect(within(dialog).getByLabelText('Nota de resolución')).toHaveValue(
      'Se compró',
    )
    expect(confirm).toBeEnabled()

    await act(async () => {
      fireEvent.click(confirm)
      await Promise.resolve()
    })
    expect(resolve).toHaveBeenCalledWith({ reportId: 'r1', note: 'Se compró' })
  })

  it('si otra persona ya resolvió el aviso, el diálogo sigue abierto con el mensaje', async () => {
    const resolve = vi
      .fn()
      .mockRejectedValue(
        new ApiError(
          'Otra persona ya resolvió este aviso.',
          'SHORTAGE_ALREADY_RESOLVED',
        ),
      )
    setup({ openShortages: [makeOpenShortage()], resolve })

    fireEvent.click(
      screen.getByRole('button', { name: 'Resolver Lavandina · 1 L' }),
    )
    const dialog = screen.getByRole('dialog')
    fireEvent.change(within(dialog).getByLabelText('Nota de resolución'), {
      target: { value: 'Listo' },
    })
    await act(async () => {
      fireEvent.click(within(dialog).getByRole('button', { name: 'Resolver' }))
      await Promise.resolve()
    })

    expect(
      within(screen.getByRole('dialog')).getByText(
        'Otra persona ya resolvió este aviso.',
      ),
    ).toBeInTheDocument()
  })

  it('sin conexión no deja entregar ni resolver', () => {
    setup({ openShortages: [makeOpenShortage()] }, false)
    expect(screen.queryByRole('link', { name: /Entregar/ })).toBeNull()
    expect(screen.getByRole('button', { name: /Entregar/ })).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Resolver Lavandina · 1 L' }),
    ).toBeDisabled()
  })

  it('muestra los 5 más nuevos y «Ver todos (N)» despliega el resto; «Ver menos» vuelve', () => {
    setup({
      openShortages: Array.from({ length: 7 }, (_, i) =>
        makeOpenShortage({
          id: `r${i + 1}`,
          supplyLabel: `Artículo ${i + 1}`,
        }),
      ),
    })
    expect(screen.getByLabelText('7 abiertos')).toBeInTheDocument()
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
    expect(screen.queryByText('Artículo 6')).toBeNull()

    fireEvent.click(screen.getByRole('button', { name: 'Ver todos (7)' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(7)
    expect(screen.getByText('Artículo 7')).toBeInTheDocument()
    expect(screen.getByLabelText('7 abiertos')).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Ver menos' }))
    expect(screen.getAllByRole('listitem')).toHaveLength(5)
  })

  it('con 5 avisos o menos no hay «Ver todos»', () => {
    setup({
      openShortages: Array.from({ length: 5 }, (_, i) =>
        makeOpenShortage({ id: `r${i + 1}` }),
      ),
    })
    expect(screen.queryByRole('button', { name: /Ver todos/ })).toBeNull()
  })
})
