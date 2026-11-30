import { Fragment } from 'react'
import {
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu'
import { CLIENT_COLOR_GROUPS } from '@/features/planning/clientColors'

/**
 * Las 32 opciones de color de cliente para los menús «Cambiar color», en los
 * dos grupos del selector («Clásicos» y «Agenda»), cada una con su muestra y
 * su nombre.
 */
function ClientColorMenuItems({
  currentIndex,
  onPick,
}: {
  /** Índice actual: esa opción queda deshabilitada. */
  currentIndex: number | null
  onPick: (index: number) => void
}) {
  return (
    <>
      {CLIENT_COLOR_GROUPS.map((group, position) => (
        <Fragment key={group.id}>
          {position > 0 && <DropdownMenuSeparator />}
          <DropdownMenuLabel>{group.title}</DropdownMenuLabel>
          {group.colors.map((color) => (
            <DropdownMenuItem
              key={color.index}
              disabled={color.index === currentIndex}
              onSelect={() => onPick(color.index)}
            >
              <span
                aria-hidden
                className="inline-block size-3 rounded-full border border-black/20"
                style={{ backgroundColor: color.hex }}
              />
              {color.name}
            </DropdownMenuItem>
          ))}
        </Fragment>
      ))}
    </>
  )
}

export { ClientColorMenuItems }
