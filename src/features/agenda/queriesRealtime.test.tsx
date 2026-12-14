import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { renderHook } from '@testing-library/react'
import type { ReactNode } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

const { channelMock, removeChannelMock, handlers } = vi.hoisted(() => {
  const handlers: Array<{ table: string; callback: () => void }> = []
  const channel = {
    on: vi.fn(
      (_type: string, filter: { table: string }, callback: () => void) => {
        handlers.push({ table: filter.table, callback })
        return channel
      },
    ),
    subscribe: vi.fn(() => channel),
  }
  return {
    channelMock: vi.fn(() => channel),
    removeChannelMock: vi.fn(),
    handlers,
  }
})

vi.mock('@/lib/supabase', () => ({
  supabase: { channel: channelMock, removeChannel: removeChannelMock },
}))
vi.mock('@/features/auth/AuthProvider', () => ({
  useAuth: () => ({ userId: 'u1' }),
}))

import { useAgendaRealtime } from './queries'

describe('useAgendaRealtime (P42.3, D-14)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    handlers.length = 0
    channelMock.mockClear()
    removeChannelMock.mockClear()
  })
  afterEach(() => vi.useRealTimers())

  it('escucha las dos tablas, agrupa los eventos y se desuscribe al desmontar', () => {
    const client = new QueryClient()
    const invalidate = vi.spyOn(client, 'invalidateQueries')
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    const { unmount } = renderHook(() => useAgendaRealtime(), { wrapper })

    expect(handlers.map((item) => item.table)).toEqual([
      'agenda_items',
      'agenda_item_shares',
    ])
    handlers[0]?.callback()
    handlers[1]?.callback()
    handlers[0]?.callback()
    expect(invalidate).not.toHaveBeenCalled()
    vi.advanceTimersByTime(300)
    expect(invalidate).toHaveBeenCalledTimes(1)
    expect(invalidate).toHaveBeenCalledWith({ queryKey: ['agenda', 'items'] })

    unmount()
    expect(removeChannelMock).toHaveBeenCalledTimes(1)
  })
})

describe('Realtime y notas con rango (P44, D-02)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    handlers.length = 0
  })
  afterEach(() => vi.useRealTimers())

  it('un cambio en agenda_items invalida todos los meses cargados, no solo el de la nota', () => {
    const client = new QueryClient()
    client.setQueryData(['agenda', 'items', 'u1', '2026-12-01'], [])
    client.setQueryData(['agenda', 'items', 'u1', '2027-01-01'], [])
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    )
    renderHook(() => useAgendaRealtime(), { wrapper })
    handlers[0]?.callback()
    vi.advanceTimersByTime(300)
    for (const month of ['2026-12-01', '2027-01-01']) {
      expect(
        client.getQueryState(['agenda', 'items', 'u1', month])?.isInvalidated,
      ).toBe(true)
    }
  })
})
