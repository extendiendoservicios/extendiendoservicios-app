import { useEffect, useRef, type ReactNode } from 'react'
import {
  PanelLeftClose,
  PanelLeftOpen,
  PanelRightClose,
  PanelRightOpen,
} from 'lucide-react'
import { IconButton } from '@/components/IconButton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface AgendaSidePanelProps {
  /** Lado de la pantalla donde está: define los íconos de plegar. */
  side: 'left' | 'right'
  /** Nombre del panel, para las etiquetas del botón y de la tira. */
  title: string
  /** Si se muestra en el ancho completo (20rem) o plegado a la tira. */
  expanded: boolean
  onToggle: () => void
  /** Texto del encabezado del panel desplegado; sin él solo va el botón. */
  heading?: string
  children: ReactNode
}

/**
 * Panel lateral plegable de la Agenda (P38, AH-08, AH-09): desplegado muestra
 * su contenido; plegado queda una tira angosta con el botón para volver a
 * abrirlo. El botón tiene `aria-expanded`, `aria-controls` y tooltip, y el
 * foco se queda en el botón de plegar o desplegar después de la acción.
 */
function AgendaSidePanel({
  side,
  title,
  expanded,
  onToggle,
  heading,
  children,
}: AgendaSidePanelProps) {
  const contentId = `agenda-panel-${side}`
  const buttonRef = useRef<HTMLButtonElement>(null)
  const toggled = useRef(false)

  useEffect(() => {
    // Al plegar o desplegar el botón cambia de lugar: se le devuelve el foco.
    if (toggled.current) {
      toggled.current = false
      buttonRef.current?.focus()
    }
  }, [expanded])

  const actionLabel = expanded ? `Plegar ${title}` : `Desplegar ${title}`
  const Icon =
    side === 'left'
      ? expanded
        ? PanelLeftClose
        : PanelLeftOpen
      : expanded
        ? PanelRightClose
        : PanelRightOpen

  const button = (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <IconButton
            ref={buttonRef}
            icon={Icon}
            aria-label={actionLabel}
            aria-expanded={expanded}
            aria-controls={contentId}
            onClick={() => {
              toggled.current = true
              onToggle()
            }}
          />
        </TooltipTrigger>
        <TooltipContent side={side === 'left' ? 'right' : 'left'}>
          {actionLabel}
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )

  return (
    <aside
      aria-label={title}
      className={
        expanded
          ? 'flex min-w-0 flex-col gap-3'
          : 'flex flex-col items-center gap-3 rounded-lg border border-border bg-surface py-2'
      }
    >
      <div
        className={
          expanded
            ? `flex items-center gap-2 ${side === 'left' ? 'flex-row' : 'flex-row-reverse'} justify-between`
            : undefined
        }
      >
        {button}
        {expanded && heading && (
          <h2 className="text-[14px] font-semibold text-text">{heading}</h2>
        )}
      </div>
      {!expanded && (
        <span className="text-[12px] font-semibold text-text-2 [writing-mode:vertical-rl]">
          {title}
        </span>
      )}
      <div
        id={contentId}
        hidden={!expanded}
        className="flex min-w-0 flex-col gap-4"
      >
        {children}
      </div>
    </aside>
  )
}

export { AgendaSidePanel }
