import { ChevronDown, ChevronUp } from 'lucide-react'
import { IconButton } from '@/components/IconButton'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'

interface AgendaCollapseButtonProps {
  expanded: boolean
  onToggle: () => void
  /** Id del cuerpo que se pliega (`aria-controls`). */
  controlsId: string
  /** Texto cuando está desplegado, por ejemplo «Plegar la lista». */
  collapseLabel: string
  /** Texto cuando está plegado, por ejemplo «Desplegar la lista». */
  expandLabel: string
}

/** Flechita de plegado de los bloques de la Agenda (P38, AH-02, AH-14). */
function AgendaCollapseButton({
  expanded,
  onToggle,
  controlsId,
  collapseLabel,
  expandLabel,
}: AgendaCollapseButtonProps) {
  const label = expanded ? collapseLabel : expandLabel
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <IconButton
            icon={expanded ? ChevronUp : ChevronDown}
            aria-label={label}
            aria-expanded={expanded}
            aria-controls={controlsId}
            onClick={onToggle}
          />
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export { AgendaCollapseButton }
