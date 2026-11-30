import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuSub,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { CLIENT_COLORS } from '@/features/planning/clientColors'
import {
  ClientColorMenuItems,
  ClientColorSubContent,
} from './ClientColorMenuItems'

async function openSubmenu(onPick = vi.fn(), currentIndex: number | null = 0) {
  render(
    <DropdownMenu>
      <DropdownMenuTrigger>Abrir</DropdownMenuTrigger>
      <DropdownMenuContent>
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>Cambiar color</DropdownMenuSubTrigger>
          <ClientColorSubContent data-testid="submenu">
            <ClientColorMenuItems currentIndex={currentIndex} onPick={onPick} />
          </ClientColorSubContent>
        </DropdownMenuSub>
      </DropdownMenuContent>
    </DropdownMenu>,
  )
  const trigger = screen.getByRole('button', { name: 'Abrir' })
  trigger.focus()
  fireEvent.keyDown(trigger, { key: 'ArrowDown' })
  const parent = await screen.findByRole('menuitem', {
    name: 'Cambiar color',
  })
  parent.focus()
  fireEvent.keyDown(parent, { key: 'ArrowRight' })
  await waitFor(() => expect(screen.getAllByRole('menu')).toHaveLength(2))
  return { submenu: await screen.findByTestId('submenu') }
}

describe('ClientColorMenuItems', () => {
  it('muestra los 32 colores, agrupados en Clásicos (12) y Agenda (20)', async () => {
    const { submenu } = await openSubmenu()
    expect(within(submenu).getAllByRole('menuitem')).toHaveLength(32)
    const classic = within(submenu).getByRole('group', { name: 'Clásicos' })
    const agenda = within(submenu).getByRole('group', { name: 'Agenda' })
    expect(within(classic).getAllByRole('menuitem')).toHaveLength(12)
    expect(within(agenda).getAllByRole('menuitem')).toHaveLength(20)
    for (const color of CLIENT_COLORS) {
      expect(
        within(submenu).getByRole('menuitem', { name: color.name }),
      ).toBeInTheDocument()
    }
  })

  it('se puede elegir un color de abajo, como «Turquesa pastel»', async () => {
    const onPick = vi.fn()
    const { submenu } = await openSubmenu(onPick)
    fireEvent.click(
      within(submenu).getByRole('menuitem', { name: 'Turquesa pastel' }),
    )
    const expected = CLIENT_COLORS.find((c) => c.name === 'Turquesa pastel')
    expect(expected).toBeDefined()
    expect(onPick).toHaveBeenCalledWith(expected!.index)
  })

  it('el color actual queda deshabilitado', async () => {
    const { submenu } = await openSubmenu(vi.fn(), 0)
    expect(
      within(submenu).getByRole('menuitem', { name: 'Azul' }),
    ).toHaveAttribute('aria-disabled', 'true')
  })

  it('el contenido tiene alto máximo con desplazamiento', async () => {
    const { submenu } = await openSubmenu()
    expect(submenu.className).toContain(
      'max-h-(--radix-dropdown-menu-content-available-height)',
    )
    expect(submenu).toHaveClass('overflow-y-auto')
  })
})
