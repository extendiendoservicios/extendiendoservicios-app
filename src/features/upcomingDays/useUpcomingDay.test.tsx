import type { ReactNode } from 'react'
import { act, renderHook } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useUpcomingDay } from './useUpcomingDay'

/** P45.4 (D-19): el día elegido vive en la dirección (`?dia=`). Hoy simulado: 24/12/2026. */
function setup(entry: string) {
  const wrapper = ({ children }: { children: ReactNode }) => (
    <MemoryRouter initialEntries={[entry]}>{children}</MemoryRouter>
  )
  return renderHook(
    () => ({ day: useUpcomingDay(), location: useLocation() }),
    { wrapper },
  )
}

describe('useUpcomingDay', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] })
    vi.setSystemTime(new Date('2026-12-24T15:00:00Z'))
  })
  afterEach(() => vi.useRealTimers())

  it('sin parámetro abre en mañana', () => {
    const { result } = setup('/sup/proximos')
    expect(result.current.day.selected).toBe('2026-12-25')
  })

  it('toma el día de la dirección y lo escribe al elegir otro', () => {
    const { result } = setup('/sup/proximos?dia=2026-12-30')
    expect(result.current.day.selected).toBe('2026-12-30')
    expect(result.current.day.month).toBe('2026-12')

    act(() => result.current.day.setSelected('2026-12-28'))
    expect(result.current.location.search).toBe('?dia=2026-12-28')
  })

  it('ignora una fecha inválida o fuera de rango', () => {
    expect(setup('/sup/proximos?dia=basura').result.current.day.selected).toBe(
      '2026-12-25',
    )
    expect(
      setup('/sup/proximos?dia=2026-12-24').result.current.day.selected,
    ).toBe('2026-12-25')
  })
})
