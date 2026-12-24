import { useState } from 'react'
import {
  CalendarPlus,
  MoreVertical,
  Palette,
  Pencil,
  Repeat,
  Share2,
  Trash2,
  UserMinus,
} from 'lucide-react'
import { toast } from 'sonner'
import { IconButton } from '@/components/IconButton'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { isApiError } from '@/api/errors'
import type { AgendaItem } from '@/api/agenda'
import { useAuth } from '@/features/auth/AuthProvider'
import { cn } from 'cn'
import { agendaBlockStyle } from '../agendaColors'
import { agendaStatusTextClass } from '../agendaStatus'
import { isAgendaAuthor } from '../agendaShare'
import { canRepeatItem } from '../agendaSeries'
import { useSaveAgendaItemMutation } from '../queries'
import { eventItemToValues, eventValuesToFields } from '../schemas'
import { AgendaColorDialog } from './AgendaColorPicker'
import {
  AgendaDeleteDialog,
  useAgendaItemActions,
  useAgendaRemoveLabel,
} from './AgendaItemActions'
import { AgendaStatusIcon, AgendaStatusSubmenu } from './AgendaStatus'
import { AgendaRepeatDialog } from './AgendaRepeatDialog'
import { AgendaSeriesColorDialog } from './AgendaSeriesColorDialog'
import { AgendaSeriesInfo } from './AgendaSeriesInfo'
import { AgendaShareDialog } from './AgendaShareDialog'
import { AgendaSharedIndicator } from './AgendaSharedIndicator'

/** Los datos de un evento en el orden del boceto, solo los que tienen valor. */
export function eventReadRows(item: AgendaItem): [string, string][] {
  const rows: [string, string | null][] = [
    ['Trabajo', item.workType],
    ['Hora', item.timeText],
    ['Lugar', item.place],
    ['Cliente/Persona', item.clientPerson],
    ['Personas', item.people],
    ['Observación', item.observation],
  ]
  return rows.filter((row): row is [string, string] => Boolean(row[1]?.trim()))
}

/**
 * Un evento del día en modo lectura (AG-30): bloque con su borde y relleno, los
 * datos como texto y un menú ⋮ con Editar, Estado, Colores, Repetir,
 * Duplicar y Eliminar. P45: «Repetir…» solo para el autor de un evento que no se
 * repite; en los que se repiten no hay «Duplicar al mes siguiente» y los
 * colores preguntan «Solo este» o «Este y los siguientes».
 */
function AgendaEventReadCard({
  item,
  onEdit,
}: {
  item: AgendaItem
  onEdit: () => void
}) {
  const [colorOpen, setColorOpen] = useState(false)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [shareOpen, setShareOpen] = useState(false)
  const [repeatOpen, setRepeatOpen] = useState(false)
  const { userId } = useAuth()
  const isAuthor = isAgendaAuthor(item, userId)
  const removeLabel = useAgendaRemoveLabel(item)
  const { duplicate } = useAgendaItemActions(item)
  const save = useSaveAgendaItemMutation()
  const rows = eventReadRows(item)

  function changeColor(next: { border: number | null; fill: number | null }) {
    const values = eventItemToValues(item)
    save.mutate(
      {
        id: item.id,
        kind: 'evento',
        month: item.month,
        day: item.day ?? undefined,
        fields: eventValuesToFields(values),
        borderColor: next.border,
        fillColor: next.fill,
      },
      {
        onError: (error) =>
          toast.error(
            isApiError(error)
              ? error.message
              : 'No pudimos guardar los colores.',
          ),
      },
    )
  }

  return (
    <article
      aria-label="Evento"
      data-testid="agenda-event-read"
      className="relative rounded-lg border border-border bg-surface py-2 pr-10 pl-3 text-[13px] leading-snug text-text"
      style={agendaBlockStyle(item.borderColor, item.fillColor)}
    >
      <div className="absolute top-1 right-1">
        <DropdownMenu>
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <DropdownMenuTrigger asChild>
                  <IconButton
                    icon={MoreVertical}
                    aria-label="Opciones del evento"
                    className="size-8"
                  />
                </DropdownMenuTrigger>
              </TooltipTrigger>
              <TooltipContent>Opciones del evento</TooltipContent>
            </Tooltip>
          </TooltipProvider>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onSelect={onEdit}>
              <Pencil />
              Editar
            </DropdownMenuItem>
            <AgendaStatusSubmenu item={item} />
            <DropdownMenuItem onSelect={() => setColorOpen(true)}>
              <Palette />
              Colores…
            </DropdownMenuItem>
            {canRepeatItem(item, userId) && (
              <DropdownMenuItem onSelect={() => setRepeatOpen(true)}>
                <Repeat />
                Repetir…
              </DropdownMenuItem>
            )}
            {!item.seriesId && (
              <DropdownMenuItem onSelect={duplicate}>
                <CalendarPlus />
                Duplicar al mes siguiente
              </DropdownMenuItem>
            )}
            <DropdownMenuItem onSelect={() => setShareOpen(true)}>
              <Share2 />
              Compartir con…
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              variant="destructive"
              onSelect={() => setDeleteOpen(true)}
            >
              {isAuthor ? <Trash2 /> : <UserMinus />}
              {removeLabel}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div className="flex items-start gap-1.5">
        <AgendaStatusIcon status={item.status} className="mt-0.5" />
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <div
            className={cn(
              'flex flex-col gap-0.5',
              agendaStatusTextClass(item.status),
            )}
          >
            {rows.length === 0 && (
              <p className="text-text-3">Evento sin datos.</p>
            )}
            {rows.map(([label, value]) => (
              <p key={label}>
                <span className="font-semibold">{label}:</span> {value}
              </p>
            ))}
          </div>
          <AgendaSeriesInfo item={item} />
          <AgendaSharedIndicator item={item} />
        </div>
      </div>
      {item.seriesId ? (
        <AgendaSeriesColorDialog
          item={item}
          open={colorOpen}
          onOpenChange={setColorOpen}
        />
      ) : (
        <AgendaColorDialog
          open={colorOpen}
          onOpenChange={setColorOpen}
          value={{ border: item.borderColor, fill: item.fillColor }}
          onChange={changeColor}
        />
      )}
      {canRepeatItem(item, userId) && (
        <AgendaRepeatDialog
          item={item}
          open={repeatOpen}
          onOpenChange={setRepeatOpen}
        />
      )}
      <AgendaDeleteDialog
        item={item}
        open={deleteOpen}
        onOpenChange={setDeleteOpen}
      />
      <AgendaShareDialog
        item={item}
        open={shareOpen}
        onOpenChange={setShareOpen}
      />
    </article>
  )
}

export { AgendaEventReadCard }
