import { describe, expect, it } from 'vitest'
import { AGENDA_COLORS } from '@/features/agenda/agendaColors'
import {
  CLIENT_COLORS,
  CLIENT_COLOR_COUNT,
  CLIENT_COLOR_GROUPS,
  MIN_DOT_CONTRAST,
  MIN_TEXT_CONTRAST,
  chipContrast,
  clientChipColors,
  getClientColor,
} from './clientColors'

describe('paleta de colores por cliente', () => {
  it('tiene 32 colores con índices 0 a 31, nombres y tonos únicos', () => {
    expect(CLIENT_COLOR_COUNT).toBe(32)
    expect(CLIENT_COLORS).toHaveLength(32)
    expect(CLIENT_COLORS.map((c) => c.index)).toEqual(
      Array.from({ length: 32 }, (_, i) => i),
    )
    expect(new Set(CLIENT_COLORS.map((c) => c.hex)).size).toBe(32)
    expect(new Set(CLIENT_COLORS.map((c) => c.name)).size).toBe(32)
  })

  it('los 12 clásicos no cambiaron', () => {
    expect(CLIENT_COLORS.slice(0, 12).map((c) => c.hex)).toEqual([
      '#3f6fd8',
      '#8a56c4',
      '#e07b22',
      '#d2477f',
      '#6f9a1f',
      '#1f9bc9',
      '#b8921a',
      '#9a6b3f',
      '#4a4fb8',
      '#5f7388',
      '#1d9a8f',
      '#e0679a',
    ])
    expect(clientChipColors(0)).toEqual({
      background: '#e0e8f9',
      color: '#274586',
      dot: '#3f6fd8',
    })
  })

  it('los índices 12 a 31 son los 20 de la Agenda, en su orden', () => {
    expect(CLIENT_COLORS.slice(12).map((c) => c.hex)).toEqual(
      AGENDA_COLORS.map((c) => c.hex),
    )
  })

  it('los nombres repetidos con los clásicos llevan «vivo» o «pastel»', () => {
    const names = CLIENT_COLORS.slice(12).map((c) => c.name)
    expect(names).toEqual([
      'Rojo',
      'Azul vivo',
      'Amarillo',
      'Verde',
      'Naranja vivo',
      'Lila',
      'Rosa vivo',
      'Celeste vivo',
      'Violeta vivo',
      'Turquesa vivo',
      'Rojo pastel',
      'Azul pastel',
      'Amarillo pastel',
      'Verde pastel',
      'Naranja pastel',
      'Lila pastel',
      'Rosa pastel',
      'Celeste pastel',
      'Violeta pastel',
      'Turquesa pastel',
    ])
  })

  it('los grupos son «Clásicos» (12) y «Agenda» (20)', () => {
    expect(CLIENT_COLOR_GROUPS.map((g) => [g.title, g.colors.length])).toEqual([
      ['Clásicos', 12],
      ['Agenda', 20],
    ])
  })

  it('texto y puntito del chip cumplen AA con los 32 colores', () => {
    for (const color of CLIENT_COLORS) {
      const chip = clientChipColors(color.index)
      expect(chip, color.name).not.toBeNull()
      expect(
        chipContrast(chip!.color, chip!.background),
        `texto de ${color.name}`,
      ).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST)
      // Los clásicos no se tocan: su puntito es el tono base de siempre.
      if (color.index >= 12) {
        expect(
          chipContrast(chip!.dot, chip!.background),
          `puntito de ${color.name}`,
        ).toBeGreaterThanOrEqual(MIN_DOT_CONTRAST)
      }
    }
  })

  it('devuelve null para un índice inválido o ausente', () => {
    expect(getClientColor(32)).toBeNull()
    expect(clientChipColors(null)).toBeNull()
    expect(clientChipColors(undefined)).toBeNull()
  })
})
