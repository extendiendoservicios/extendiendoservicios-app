import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import {
  agendaPanelPreferenceKey,
  readAgendaPanelPreference,
  useAgendaPanelState,
  writeAgendaPanelPreference,
} from './agendaPanelPreference'

describe('preferencia de plegado de la Agenda', () => {
  beforeEach(() => window.localStorage.clear())

  it('guarda por usuario y por bloque, con la misma forma que la barra lateral', () => {
    expect(agendaPanelPreferenceKey('list', 'u1')).toBe('es.agenda.list.u1')
    writeAgendaPanelPreference('list', 'u1', 'collapsed')
    expect(readAgendaPanelPreference('list', 'u1')).toBe('collapsed')
    expect(readAgendaPanelPreference('list', 'u2')).toBeNull()
    expect(readAgendaPanelPreference('detail', 'u1')).toBeNull()
  })

  it('ignora valores inválidos y la falta de usuario', () => {
    window.localStorage.setItem('es.agenda.side.u1', 'cualquiera')
    expect(readAgendaPanelPreference('side', 'u1')).toBeNull()
    writeAgendaPanelPreference('side', null, 'collapsed')
    expect(readAgendaPanelPreference('side', null)).toBeNull()
  })

  it('arranca con el valor por omisión y recuerda lo que elige la persona', () => {
    const { result } = renderHook(() => useAgendaPanelState('detail', 'u1'))
    expect(result.current.expanded).toBe(true)
    act(() => result.current.toggle())
    expect(result.current.expanded).toBe(false)
    expect(window.localStorage.getItem('es.agenda.detail.u1')).toBe('collapsed')
    const again = renderHook(() => useAgendaPanelState('detail', 'u1'))
    expect(again.result.current.expanded).toBe(false)
  })

  it('la preferencia guardada pisa el valor por omisión del ancho', () => {
    const plegadoPorAncho = renderHook(() =>
      useAgendaPanelState('detail', 'u1', false),
    )
    expect(plegadoPorAncho.result.current.expanded).toBe(false)
    writeAgendaPanelPreference('detail', 'u1', 'expanded')
    const elegido = renderHook(() => useAgendaPanelState('detail', 'u1', false))
    expect(elegido.result.current.expanded).toBe(true)
  })
})
