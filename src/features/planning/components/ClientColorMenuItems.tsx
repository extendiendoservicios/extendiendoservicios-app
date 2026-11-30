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
      collisionPadding={8}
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
 * su nombre. Van en columnas CSS (`columns: 2 9rem`): dos columnas si el ancho
 * disponible alcanza (los 12 clásicos 6 y 6; en la Agenda, saturados a la
 * izquierda y pasteles a la derecha) y una sola si no (celulares), con el mismo
 * orden de lectura: clásicos, saturados y pasteles. El orden del DOM es
 * siempre ese, así que las flechas recorren cada columna de arriba abajo.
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
        className="break-inside-avoid whitespace-nowrap"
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
          <div className="[column-gap:0.5rem] [columns:2_9rem]">
            {group.colors.map(renderColor)}
          </div>
        </div>
      ))}
    </>
  )
}

export { ClientColorMenuItems, ClientColorSubContent }
