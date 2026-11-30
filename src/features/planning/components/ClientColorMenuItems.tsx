import type { ComponentProps } from 'react'
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuSubContent,
} from '@/components/ui/dropdown-menu'
import { cn } from 'cn'
import {
  CLIENT_COLOR_GROUPS,
  type ClientColor,
} from '@/features/planning/clientColors'

/**
 * Contenido del submenú de colores: nunca pasa del alto disponible en pantalla
 * y se desplaza si no entra (ventanas bajas y celulares), así que ningún color
 * queda fuera de alcance. El ancho también se limita al disponible.
 */
function ClientColorSubContent({
  className,
  ...props
}: ComponentProps<typeof DropdownMenuSubContent>) {
  return (
    <DropdownMenuSubContent
      className={cn(
        'max-h-(--radix-dropdown-menu-content-available-height) max-w-(--radix-dropdown-menu-content-available-width) overflow-x-hidden overflow-y-auto',
        className,
      )}
      {...props}
    />
  )
}

/**
 * Las 32 opciones de color de cliente para los menús «Cambiar color», en los
 * dos grupos del selector («Clásicos» y «Agenda»), cada una con su muestra y
 * su nombre. Van en dos columnas: los 12 clásicos (6 y 6) y, debajo, la Agenda
 * con los 10 saturados a la izquierda y los 10 pasteles a la derecha. El orden
 * del DOM es columna por columna, así que las flechas del menú recorren cada
 * columna de arriba abajo.
 */
function ClientColorMenuItems({
  currentIndex,
  onPick,
}: {
  /** Índice actual: esa opción queda deshabilitada. */
  currentIndex: number | null
  onPick: (index: number) => void
}) {
  function renderColor(color: ClientColor) {
    return (
      <DropdownMenuItem
        key={color.index}
        disabled={color.index === currentIndex}
        onSelect={() => onPick(color.index)}
        className="whitespace-nowrap"
      >
        <span
          aria-hidden
          className="inline-block size-3 shrink-0 rounded-full border border-black/20"
          style={{ backgroundColor: color.hex }}
        />
        {color.name}
      </DropdownMenuItem>
    )
  }

  return (
    <>
      {CLIENT_COLOR_GROUPS.map((group, position) => (
        <div key={group.id} role="group" aria-label={group.title}>
          {position > 0 && <DropdownMenuSeparator />}
          <DropdownMenuLabel>{group.title}</DropdownMenuLabel>
          <div
            className={cn(
              'grid grid-flow-col gap-x-2',
              group.id === 'classic' ? 'grid-rows-6' : 'grid-rows-10',
            )}
          >
            {group.colors.map(renderColor)}
          </div>
        </div>
      ))}
    </>
  )
}

export { ClientColorMenuItems, ClientColorSubContent }
