import { fireEvent, render, screen, within } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import { ClientColorPicker } from './ClientColorPicker'

function setup(value: number | null, onChange = vi.fn()) {
  render(
    <>
      <span id="cc-label">Color en el calendario</span>
      <ClientColorPicker id="cc" value={value} onChange={onChange} />
    </>,
  )
  return onChange
}

describe('ClientColorPicker', () => {
  it('muestra los dos grupos, «Clásicos» (12) y «Agenda» (20)', () => {
    setup(null)
    const classic = screen.getByRole('group', { name: 'Clásicos' })
    const agenda = screen.getByRole('group', { name: 'Agenda' })
    expect(within(classic).getAllByRole('radio')).toHaveLength(32)
    expect(within(agenda).getAllByRole('radio')).toHaveLength(20)
    expect(
      within(agenda).getByRole('radio', { name: 'Azul vivo' }),
    ).toBeInTheDocument()
    expect(
      within(agenda).getByRole('radio', { name: 'Turquesa pastel' }),
    ).toBeInTheDocument()
  })

  it('elegir una muestra de la Agenda avisa su índice (31) y las flechas pasan del 31 al 0', () => {
    const onChange = setup(31)
    expect(
      screen.getByRole('radio', { name: 'Turquesa pastel' }),
    ).toHaveAttribute('aria-checked', 'true')
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Turquesa pastel' }), {
      key: 'ArrowRight',
    })
    expect(onChange).toHaveBeenCalledWith(0)
    fireEvent.click(screen.getByRole('radio', { name: 'Rojo pastel' }))
    expect(onChange).toHaveBeenCalledWith(22)
  })

  it('con onClear ofrece «Sin color»', () => {
    const onClear = vi.fn()
    render(
      <ClientColorPicker
        id="n"
        value={null}
        onChange={vi.fn()}
        onClear={onClear}
        ariaLabel="Color de la observación"
      />,
    )
    expect(screen.getByRole('radio', { name: 'Sin color' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Sin color' }))
    expect(onClear).toHaveBeenCalled()
  })

  it('muestra las muestras como radios con el nombre del color', () => {
    setup(null)
    expect(
      screen.getByRole('radiogroup', { name: 'Color en el calendario' }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('radio')).toHaveLength(32)
    expect(screen.getByRole('radio', { name: 'Azul' })).toBeInTheDocument()
    expect(screen.getByRole('radio', { name: 'Violeta' })).toBeInTheDocument()
  })

  it('marca el elegido y avisa el índice al hacer clic', () => {
    const onChange = setup(1)
    expect(screen.getByRole('radio', { name: 'Violeta' })).toHaveAttribute(
      'aria-checked',
      'true',
    )
    fireEvent.click(screen.getByRole('radio', { name: 'Naranja' }))
    expect(onChange).toHaveBeenCalledWith(2)
  })

  it('las flechas mueven la elección', () => {
    const onChange = setup(0)
    fireEvent.keyDown(screen.getByRole('radio', { name: 'Azul' }), {
      key: 'ArrowRight',
    })
    expect(onChange).toHaveBeenCalledWith(1)
  })
})
