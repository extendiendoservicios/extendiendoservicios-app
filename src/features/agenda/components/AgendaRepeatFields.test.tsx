import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { AgendaSeriesPreview } from '@/api/agenda'
import { defaultRepeatState } from '../agendaSeries'
import { AgendaRepeatFields, type RepeatPlan } from './AgendaRepeatFields'

vi.mock('../queries', () => ({
  useAgendaSeriesPreviewQuery: () => ({ data: undefined }),
}))

const PREVIEW: AgendaSeriesPreview = {
  openEnded: true,
  count: 52,
  dates: [
    { date: '2026-12-24', weekday: 4, isHoliday: false, holidayName: null },
  ],
  holidaysSkipped: [],
  generatedUntil: '2027-12-24',
  maxDates: 100,
}

function renderFields(mode: 'weekly' | 'days', openEnded = true) {
  const plan: RepeatPlan = { reason: null, pending: false, preview: PREVIEW }
  render(
    <AgendaRepeatFields
      idPrefix="t"
      startDay="2026-12-24"
      value={{ ...defaultRepeatState('2026-12-24'), mode, openEnded }}
      onChange={vi.fn()}
      plan={plan}
    />,
  )
}

describe('AgendaRepeatFields (P45.2c)', () => {
  it('con «Sin fecha de fin» la aclaración sale una sola vez, debajo del interruptor', () => {
    renderFields('weekly')
    expect(
      screen.getAllByText(/va agregando los siguientes sola/),
    ).toHaveLength(1)
    // la vista previa sigue diciendo cuántas fechas crea
    expect(screen.getByText(/Vamos a crear/)).toBeInTheDocument()
  })

  it('«Días sueltos»: el calendario ocupa el ancho disponible y no lo supera', () => {
    renderFields('days')
    const calendar = document.querySelector('[data-slot="calendar"]')
    expect(calendar).not.toBeNull()
    expect(calendar?.className).toContain('max-md:w-full')
    expect(calendar?.className).toContain('max-md:p-1')
    expect(calendar?.parentElement?.className).toContain('min-w-0')
  })
})
