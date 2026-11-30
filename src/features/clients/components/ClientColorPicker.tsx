import { Check } from 'lucide-react'
import { cn } from 'cn'
import {
  CLIENT_COLORS,
  CLIENT_COLOR_GROUPS,
} from '@/features/planning/clientColors'

interface ClientColorPickerProps {
  id: string
  /** Índice elegido (0–31) o `null` si todavía no se eligió (alta: lo asigna la base). */
  value: number | null
  onChange: (value: number) => void
  /** Si viene, se agrega la opción «Sin color» (observaciones del calendario). */
  onClear?: () => void
  /** Nombre accesible del grupo; si no viene, se usa el elemento `${id}-label`. */
  ariaLabel?: string
}

/**
 * «Color en el calendario» (P24.8, P39): las 32 muestras de la paleta en dos
 * grupos, «Clásicos» (12) y «Agenda» (20: saturados arriba y pasteles abajo),
 * como un único grupo de opciones (`radiogroup`) con el nombre del color como
 * nombre accesible. Flechas mueven y eligen, como `SegmentedControl`, en el
 * orden en que se ven.
 */
function ClientColorPicker({
  id,
  value,
  onChange,
  onClear,
  ariaLabel,
}: ClientColorPickerProps) {
  function handleKeyDown(
    event: React.KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    const last = CLIENT_COLORS.length - 1
    let next: number
    switch (event.key) {
      case 'ArrowRight':
      case 'ArrowDown':
        next = index === last ? 0 : index + 1
        break
      case 'ArrowLeft':
      case 'ArrowUp':
        next = index === 0 ? last : index - 1
        break
      case 'Home':
        next = 0
        break
      case 'End':
        next = last
        break
      default:
        return
    }
    event.preventDefault()
    onChange(next)
    document.getElementById(`${id}-${next}`)?.focus()
  }

  const focusable = value ?? 0
  return (
    <div
      role="radiogroup"
      {...(ariaLabel
        ? { 'aria-label': ariaLabel }
        : { 'aria-labelledby': `${id}-label` })}
      className="flex flex-col gap-3"
    >
      {onClear && (
        <button
          type="button"
          role="radio"
          aria-checked={value == null}
          onClick={onClear}
          className={cn(
            'min-h-7 self-start rounded-md border px-2 py-1 text-[12px]',
            value == null ? 'border-primary ring-2 ring-ring' : 'border-border',
          )}
        >
          Sin color
        </button>
      )}
      {CLIENT_COLOR_GROUPS.map((group) => (
        <div
          key={group.id}
          role="group"
          aria-labelledby={`${id}-group-${group.id}`}
          className="flex flex-col gap-1.5"
        >
          <p
            id={`${id}-group-${group.id}`}
            className="text-[12px] font-semibold text-text-3"
          >
            {group.title}
          </p>
          <div
            className={cn(
              'flex flex-wrap gap-2',
              // Agenda: en escritorio, saturados en una fila y pasteles abajo.
              group.id === 'agenda' && 'md:grid md:grid-cols-10',
            )}
          >
            {group.colors.map((color) => {
              const selected = value === color.index
              return (
                <button
                  key={color.index}
                  id={`${id}-${color.index}`}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  aria-label={color.name}
                  title={color.name}
                  tabIndex={color.index === focusable ? 0 : -1}
                  onClick={() => onChange(color.index)}
                  onKeyDown={(event) => handleKeyDown(event, color.index)}
                  style={{
                    background: color.hex,
                    color: color.group === 'pastel' ? color.tone : '#ffffff',
                  }}
                  className={cn(
                    'flex size-9 items-center justify-center rounded-full border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,0.2)] outline-none focus-visible:ring-3 focus-visible:ring-ring max-md:size-11',
                    selected && 'shadow-[0_0_0_3px_var(--dark)]',
                  )}
                >
                  {selected && <Check aria-hidden="true" className="size-4" />}
                </button>
              )
            })}
          </div>
        </div>
      ))}
    </div>
  )
}

export { ClientColorPicker }
