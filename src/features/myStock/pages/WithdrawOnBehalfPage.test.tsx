import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import WithdrawPage from './WithdrawPage'
import { ApiError } from '@/api/errors'
import {
  makeOpenShortage,
  makePerson,
  makeShiftOption,
  makeSiteOption,
  makeSupply,
  mockStockQueries,
  renderStockRoute,
} from '../testUtils'

/**
 * Retiro del coordinador en nombre de otra persona y «Entregar» desde un aviso
 * de faltante (P44.4, OS-06, D-21): «¿Para quién?», prellenado desde el aviso,
 * llamada con `personId` y `shortageReportId`, y errores claros.
 */
const CATALOG = [
  makeSupply({
    id: 's1',
    code: 'QUI-001',
    name: 'Lavandina',
    presentation: '1 L',
  }),
  makeSupply({
    id: 's2',
    code: 'DES-001',
    name: 'Guantes',
    presentation: null,
  }),
]
const PEOPLE = [
  makePerson({ profileId: 'p1', name: 'Ana Pérez' }),
  makePerson({ profileId: 'p2', name: 'Beto Ruiz' }),
]
const RESULT = {
  movementId: 'm9',
  recordedAt: '2026-12-14T15:07:00Z',
  shiftId: 'sh1',
  siteId: null,
  note: null,
  lines: [
    {
      supplyId: 's1',
      code: 'QUI-001',
      name: 'Lavandina',
      presentation: '1 L',
      qty: 1,
    },
  ],
  shortageResolutionNote: null as string | null,
}

function setup({
  entry = '/sup/insumos/retirar',
  register = vi.fn().mockResolvedValue(RESULT),
  openShortages = [] as ReturnType<typeof makeOpenShortage>[],
  siteOptions = [makeSiteOption()],
}: {
  entry?: string
  register?: ReturnType<typeof vi.fn>
  openShortages?: ReturnType<typeof makeOpenShortage>[]
  siteOptions?: ReturnType<typeof makeSiteOption>[]
} = {}) {
  mockStockQueries({
    catalog: CATALOG,
    shiftOptions: [makeShiftOption()],
    siteOptions,
    people: PEOPLE,
    openShortages,
    register,
  })
  renderStockRoute(<WithdrawPage />, {
    path: '/sup/insumos/retirar',
    entry,
  })
  return register
}

afterEach(() => vi.restoreAllMocks())

describe('WithdrawPage del coordinador: en nombre de otra persona', () => {
  it('«¿Para quién?» arranca en «Para mí» y no pide persona', () => {
    setup()
    expect(screen.getByRole('radio', { name: 'Para mí' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Persona que retira')).toBeNull()
  })

  it('el empleado no ve «¿Para quién?»', () => {
    mockStockQueries({ catalog: CATALOG, shiftOptions: [makeShiftOption()] })
    renderStockRoute(<WithdrawPage />, {
      path: '/app/insumos/retirar',
      entry: '/app/insumos/retirar',
    })
    expect(screen.queryByText('¿Para quién?')).toBeNull()
  })

  it('con «Otra persona» exige elegirla y manda su id en la llamada', async () => {
    const register = setup()

    fireEvent.click(screen.getByRole('radio', { name: 'Otra persona' }))
    fireEvent.click(
      screen.getByRole('radio', { name: /Limpiadora SRL · Sede Centro/ }),
    )
    // Falta elegir a la persona.
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()

    fireEvent.click(screen.getByRole('radio', { name: 'Beto Ruiz' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar Lavandina · 1 L' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Revisar retiro (1 u.)' }),
    )
    expect(screen.getByText('Retira: Beto Ruiz')).toBeInTheDocument()
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }))
      await Promise.resolve()
    })

    expect(register).toHaveBeenCalledWith({
      lines: [{ supplyId: 's1', qty: 1 }],
      shiftId: 'sh1',
      siteId: null,
      note: '',
      personId: 'p2',
    })
    expect(await screen.findByText('Retiró: Beto Ruiz')).toBeInTheDocument()
  })

  it('INSUFFICIENT_STOCK se muestra tal cual llega, sin cantidades', async () => {
    const register = vi
      .fn()
      .mockRejectedValue(
        new ApiError(
          'No alcanza el stock de Lavandina. Consultá en la oficina.',
          'INSUFFICIENT_STOCK',
        ),
      )
    setup({ register })

    fireEvent.click(screen.getByRole('radio', { name: 'Otra persona' }))
    fireEvent.click(
      screen.getByRole('radio', { name: /Limpiadora SRL · Sede Centro/ }),
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Ana Pérez' }))
    fireEvent.click(screen.getByRole('button', { name: 'Continuar' }))
    fireEvent.click(
      screen.getByRole('button', { name: 'Agregar Lavandina · 1 L' }),
    )
    fireEvent.click(
      screen.getByRole('button', { name: 'Revisar retiro (1 u.)' }),
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }))
      await Promise.resolve()
    })

    expect(
      screen.getByText(
        'No alcanza el stock de Lavandina. Consultá en la oficina.',
      ),
    ).toBeInTheDocument()
  })
})

describe('WithdrawPage del coordinador: «Entregar» un aviso', () => {
  it('entra con la persona, el artículo y el turno ya elegidos, y al guardar resuelve el aviso', async () => {
    const register = vi.fn().mockResolvedValue({
      ...RESULT,
      shortageResolutionNote: 'Entregado: 1 × Lavandina 1 L',
    })
    setup({
      entry: '/sup/insumos/retirar?aviso=r1',
      register,
      openShortages: [makeOpenShortage({ id: 'r1', shiftId: 'sh1' })],
    })

    // Directo a los artículos, con el artículo del aviso en el carrito.
    expect(
      screen.getByRole('button', { name: 'Revisar retiro (1 u.)' }),
    ).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: 'Revisar retiro (1 u.)' }),
    )
    expect(screen.getByText('Retira: Ana Pérez')).toBeInTheDocument()
    expect(
      screen.getByText(/Resuelve el aviso de faltante de Lavandina · 1 L/),
    ).toBeInTheDocument()

    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }))
      await Promise.resolve()
    })

    expect(register).toHaveBeenCalledWith({
      lines: [{ supplyId: 's1', qty: 1 }],
      shiftId: 'sh1',
      siteId: null,
      note: '',
      personId: 'p1',
      shortageReportId: 'r1',
    })
    expect(
      await screen.findByText(/Aviso resuelto: Entregado: 1 × Lavandina 1 L/),
    ).toBeInTheDocument()
  })

  it('con un aviso de sede, la sede va elegida y la observación prellenada', () => {
    const register = vi.fn().mockResolvedValue(RESULT)
    setup({
      entry: '/sup/insumos/retirar?aviso=r1',
      register,
      openShortages: [
        makeOpenShortage({ id: 'r1', siteId: 'si1', siteName: 'Sede Centro' }),
      ],
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Revisar retiro (1 u.)' }),
    )
    expect(
      screen.getByText('“Entrega por aviso de faltante: Lavandina · 1 L”'),
    ).toBeInTheDocument()
  })

  it('con un aviso de texto libre, elige los artículos', () => {
    setup({
      entry: '/sup/insumos/retirar?aviso=r1',
      openShortages: [
        makeOpenShortage({
          id: 'r1',
          supplyId: null,
          supplyLabel: null,
          description: 'Guantes talle M',
          shiftId: 'sh1',
        }),
      ],
    })
    expect(
      screen.getByRole('button', { name: 'Elegí al menos un artículo' }),
    ).toBeDisabled()
    expect(
      screen.getByRole('button', { name: 'Agregar Guantes' }),
    ).toBeInTheDocument()
  })

  it('si el aviso ya no está abierto, lo dice y no deja retirar', () => {
    setup({ entry: '/sup/insumos/retirar?aviso=r1', openShortages: [] })
    expect(
      screen.getByText(/Otra persona ya resolvió este aviso/),
    ).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continuar' })).toBeNull()
  })

  it('si la base responde SHORTAGE_ALREADY_RESOLVED, muestra el mensaje claro', async () => {
    const register = vi
      .fn()
      .mockRejectedValue(
        new ApiError(
          'Otra persona ya resolvió este aviso.',
          'SHORTAGE_ALREADY_RESOLVED',
        ),
      )
    setup({
      entry: '/sup/insumos/retirar?aviso=r1',
      register,
      openShortages: [makeOpenShortage({ id: 'r1', shiftId: 'sh1' })],
    })
    fireEvent.click(
      screen.getByRole('button', { name: 'Revisar retiro (1 u.)' }),
    )
    await act(async () => {
      fireEvent.click(screen.getByRole('button', { name: 'Confirmar retiro' }))
      await Promise.resolve()
    })
    expect(
      screen.getByText('Otra persona ya resolvió este aviso.'),
    ).toBeInTheDocument()
  })
})
