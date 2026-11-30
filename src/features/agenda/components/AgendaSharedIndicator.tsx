import { Users } from 'lucide-react'
import type { AgendaItem } from '@/api/agenda'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useAuth } from '@/features/auth/AuthProvider'
import { sharedIndicatorText } from '../agendaShare'

/**
 * Ícono chico con tooltip de un elemento compartido (AP-14): «Compartido con
 * Ana, Juan» para el autor y «De María» para quien lo recibió. No dibuja nada
 * si el elemento no se compartió.
 */
function AgendaSharedIndicator({ item }: { item: AgendaItem }) {
  const { userId } = useAuth()
  const text = sharedIndicatorText(item, userId)
  if (!text) {
    return null
  }
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <span
            role="img"
            aria-label={text}
            data-testid="agenda-shared-indicator"
            className="inline-flex size-4 shrink-0 items-center justify-center text-text-2"
          >
            <Users aria-hidden="true" className="size-3.5" />
          </span>
        </TooltipTrigger>
        <TooltipContent>{text}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

export { AgendaSharedIndicator }
