import { useState } from 'react'
import {
  CalendarPlus,
  CircleCheck,
  Share2,
  Trash2,
  UserMinus,
} from 'lucide-react'
import { toast } from 'sonner'
import { cn } from 'cn'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { isApiError } from '@/api/errors'
import type { AgendaItem } from '@/api/agenda'
import { useAuth } from '@/features/auth/AuthProvider'
import {
  AGENDA_FORBIDDEN_DELETE_TEXT,
  agendaForbiddenText,
  isAgendaAuthor,
} from '../agendaShare'
import {
  useDeleteAgendaItemMutation,
  useDuplicateAgendaItemMutation,
  useSetAgendaItemResolvedMutation,
  useUnshareAgendaItemMutation,
} from '../queries'
import { AgendaShareDialog } from './AgendaShareDialog'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { AgendaIconButton } from './AgendaIconButton'

function errorText(error: unknown, fallback: string): string {
  return isApiError(error) ? error.message : fallback
}

/** Check «Resuelto»: al tildar, el servidor pone el verde (AG-12). */
function AgendaResolvedCheck({ item }: { item: AgendaItem }) {
  const setResolved = useSetAgendaItemResolvedMutation()
  const id = `agenda-resolved-${item.id}`
  return (
    <div className="flex items-center gap-2">
      <Checkbox
        id={id}
        checked={item.resolved}
        disabled={setResolved.isPending}
        onCheckedChange={(checked) =>
          setResolved.mutate(
            { id: item.id, resolved: checked === true },
            {
              onError: (error) =>
                toast.error(errorText(error, 'No pudimos cambiar el estado.')),
            },
          )
        }
      />
      <label htmlFor={id} className="text-[12.5px] text-text">
        Resuelto
      </label>
    </div>
  )
}

/** «Duplicar al mes siguiente» (AG-13): la copia sale sin resolver. */
function AgendaDuplicateButton({ item }: { item: AgendaItem }) {
  const duplicate = useDuplicateAgendaItemMutation()
  return (
    <Button
      type="button"
      variant="ghost"
      size="sm"
      icon={CalendarPlus}
      loading={duplicate.isPending}
      onClick={() =>
        duplicate.mutate(item.id, {
          onSuccess: () => toast.success('Lo copiamos al mes siguiente.'),
          onError: (error) =>
            toast.error(errorText(error, 'No pudimos duplicarlo.')),
        })
      }
    >
      Duplicar al mes siguiente
    </Button>
  )
}

/** Texto de la acción de sacar un elemento: «Eliminar» o «Quitar de mi agenda». */
function useAgendaRemoveLabel(item: AgendaItem): string {
  const { userId } = useAuth()
  return isAgendaAuthor(item, userId) ? 'Eliminar' : 'Quitar de mi agenda'
}

/**
 * Diálogo de confirmación de «Eliminar» (AG-14), controlado desde afuera. El
 * autor borra para todos (y se avisa si está compartido); un destinatario solo
 * se lo saca de su pizarra y los demás lo siguen viendo (AP-12).
 */
function AgendaDeleteDialog({
  item,
  open,
  onOpenChange,
  onDeleted,
}: {
  item: AgendaItem
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}) {
  const { userId } = useAuth()
  const isAuthor = isAgendaAuthor(item, userId)
  const remove = useDeleteAgendaItemMutation()
  const unshare = useUnshareAgendaItemMutation()

  function done(message: string) {
    onOpenChange(false)
    toast.success(message)
    onDeleted?.()
  }

  function confirm() {
    if (!isAuthor) {
      unshare.mutate(
        { id: item.id, profileId: userId ?? '' },
        {
          onSuccess: () => done('Lo quitamos de tu agenda.'),
          onError: (error) =>
            toast.error(errorText(error, 'No pudimos quitarlo de tu agenda.')),
        },
      )
      return
    }
    remove.mutate(item.id, {
      onSuccess: () => done('Lo eliminamos.'),
      onError: (error) =>
        toast.error(
          agendaForbiddenText(error, AGENDA_FORBIDDEN_DELETE_TEXT) ??
            errorText(error, 'No pudimos eliminarlo.'),
        ),
    })
  }

  const shared = item.sharedWith.length > 0
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>
            {isAuthor ? '¿Eliminar de la agenda?' : '¿Quitar de tu agenda?'}
          </DialogTitle>
          <DialogDescription>
            {!isAuthor
              ? 'Deja de aparecer en tu agenda. No se borra: los demás lo siguen viendo en la agenda de ellos.'
              : shared
                ? 'Está compartido: se borra para todos, de forma definitiva y sin poder deshacerlo.'
                : 'Se borra de forma definitiva y no se puede deshacer.'}
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Volver
          </Button>
          <Button
            type="button"
            variant="destructive"
            loading={remove.isPending || unshare.isPending}
            onClick={confirm}
          >
            {isAuthor ? 'Eliminar' : 'Quitar de mi agenda'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** «Eliminar» con confirmación (AG-14), o «Quitar de mi agenda» para un destinatario. */
function AgendaDeleteButton({
  item,
  onDeleted,
}: {
  item: AgendaItem
  onDeleted?: () => void
}) {
  const [open, setOpen] = useState(false)
  const label = useAgendaRemoveLabel(item)
  const { userId } = useAuth()
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        icon={isAgendaAuthor(item, userId) ? Trash2 : UserMinus}
        className="text-danger"
        onClick={() => setOpen(true)}
      >
        {label}
      </Button>
      <AgendaDeleteDialog
        item={item}
        open={open}
        onOpenChange={setOpen}
        onDeleted={onDeleted}
      />
    </>
  )
}

/** Acciones de un ítem sin botón propio: las usa el menú ⋮ del popup del día. */
function useAgendaItemActions(item: AgendaItem) {
  const setResolved = useSetAgendaItemResolvedMutation()
  const duplicate = useDuplicateAgendaItemMutation()
  return {
    toggleResolved: () =>
      setResolved.mutate(
        { id: item.id, resolved: !item.resolved },
        {
          onError: (error) =>
            toast.error(errorText(error, 'No pudimos cambiar el estado.')),
        },
      ),
    duplicate: () =>
      duplicate.mutate(item.id, {
        onSuccess: () => toast.success('Lo copiamos al mes siguiente.'),
        onError: (error) =>
          toast.error(errorText(error, 'No pudimos duplicarlo.')),
      }),
  }
}

/**
 * «Resuelto» de las notas (AG-26): el único botón con texto. Activo, tiene el
 * fondo verde de la plataforma.
 */
function AgendaResolvedIconButton({ item }: { item: AgendaItem }) {
  const { toggleResolved } = useAgendaItemActions(item)
  const label = item.resolved ? 'Quitar resuelto' : 'Marcar como resuelto'
  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            aria-label={label}
            aria-pressed={item.resolved}
            onClick={toggleResolved}
            className={cn(
              'h-8 gap-1 px-2.5',
              item.resolved &&
                'border-success bg-success text-white hover:bg-success-800',
            )}
          >
            <CircleCheck aria-hidden="true" />
            Resuelto
          </Button>
        </TooltipTrigger>
        <TooltipContent>{label}</TooltipContent>
      </Tooltip>
    </TooltipProvider>
  )
}

/** Duplicar al mes siguiente como ícono (AG-26). */
function AgendaDuplicateIconButton({ item }: { item: AgendaItem }) {
  const { duplicate } = useAgendaItemActions(item)
  return (
    <AgendaIconButton
      icon={CalendarPlus}
      aria-label="Duplicar al mes siguiente"
      onClick={duplicate}
    />
  )
}

/** «Compartir con…» como botón con texto (formulario de Nuevos, AP-10). */
function AgendaShareButton({ item }: { item: AgendaItem }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        icon={Share2}
        onClick={() => setOpen(true)}
      >
        Compartir con…
      </Button>
      <AgendaShareDialog item={item} open={open} onOpenChange={setOpen} />
    </>
  )
}

/** «Compartir con…» como ícono (notas, AP-10). */
function AgendaShareIconButton({ item }: { item: AgendaItem }) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <AgendaIconButton
        icon={Share2}
        aria-label="Compartir con…"
        onClick={() => setOpen(true)}
      />
      <AgendaShareDialog item={item} open={open} onOpenChange={setOpen} />
    </>
  )
}

/** Eliminar como ícono, con confirmación (AG-26); «Quitar de mi agenda» si lo recibiste. */
function AgendaDeleteIconButton({ item }: { item: AgendaItem }) {
  const [open, setOpen] = useState(false)
  const label = useAgendaRemoveLabel(item)
  const { userId } = useAuth()
  return (
    <>
      <AgendaIconButton
        icon={isAgendaAuthor(item, userId) ? Trash2 : UserMinus}
        aria-label={label}
        className="size-8 text-danger"
        onClick={() => setOpen(true)}
      />
      <AgendaDeleteDialog item={item} open={open} onOpenChange={setOpen} />
    </>
  )
}

export {
  AgendaResolvedCheck,
  AgendaDuplicateButton,
  AgendaDeleteButton,
  AgendaDeleteDialog,
  AgendaResolvedIconButton,
  AgendaDuplicateIconButton,
  AgendaDeleteIconButton,
  AgendaShareButton,
  AgendaShareIconButton,
  useAgendaRemoveLabel,
  useAgendaItemActions,
}
