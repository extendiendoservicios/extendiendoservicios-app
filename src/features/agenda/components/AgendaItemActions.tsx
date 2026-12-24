import { useState } from 'react'
import { CalendarPlus, Share2, Trash2, UserMinus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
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
import { seriesDeleteToast } from '../agendaSeries'
import {
  useDeleteAgendaItemMutation,
  useDeleteAgendaSeriesFromMutation,
  useDuplicateAgendaItemMutation,
  useUnshareAgendaItemMutation,
} from '../queries'
import { AgendaShareDialog } from './AgendaShareDialog'
import { AgendaIconButton } from './AgendaIconButton'
import { AgendaSeriesScopeDialog } from './AgendaSeriesScopeDialog'

function errorText(error: unknown, fallback: string): string {
  return isApiError(error) ? error.message : fallback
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

interface DeleteDialogProps {
  item: AgendaItem
  open: boolean
  onOpenChange: (open: boolean) => void
  onDeleted?: () => void
}

/**
 * Diálogo de confirmación de «Eliminar» (AG-14), controlado desde afuera. El
 * autor borra para todos (y se avisa si está compartido); un destinatario solo
 * se lo saca de su pizarra y los demás lo siguen viendo (AP-12).
 */
function PlainDeleteDialog({
  item,
  open,
  onOpenChange,
  onDeleted,
}: DeleteDialogProps) {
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

/**
 * Eliminar un evento que se repite, para su autor (P45, D-15): «Solo este» o
 * «Este y los siguientes» (no borra los resueltos ni los cancelados).
 */
function SeriesDeleteDialog({
  item,
  open,
  onOpenChange,
  onDeleted,
}: DeleteDialogProps) {
  const removeOne = useDeleteAgendaItemMutation()
  const removeFollowing = useDeleteAgendaSeriesFromMutation()

  function done(message: string) {
    onOpenChange(false)
    toast.success(message)
    onDeleted?.()
  }

  function fail(error: unknown) {
    toast.error(
      agendaForbiddenText(error, AGENDA_FORBIDDEN_DELETE_TEXT) ??
        errorText(error, 'No pudimos eliminarlo.'),
    )
  }

  return (
    <AgendaSeriesScopeDialog
      open={open}
      onOpenChange={onOpenChange}
      title="¿Eliminar este evento que se repite?"
      description="Se borra de forma definitiva y no se puede deshacer. «Este y los siguientes» no borra los que ya están resueltos o cancelados."
      oneLabel="Solo este"
      followingLabel="Este y los siguientes"
      destructive
      pending={removeOne.isPending || removeFollowing.isPending}
      onChoose={(scope) => {
        if (scope === 'one') {
          removeOne.mutate(item.id, {
            onSuccess: () => done('Lo eliminamos.'),
            onError: fail,
          })
          return
        }
        removeFollowing.mutate(item.id, {
          onSuccess: (result) =>
            done(seriesDeleteToast(result.deleted, result.kept)),
          onError: fail,
        })
      }}
    />
  )
}

/**
 * «Eliminar» de un evento: con serie y siendo el autor pregunta «Solo este» o
 * «Este y los siguientes»; en el resto, la confirmación de siempre.
 */
function AgendaDeleteDialog(props: DeleteDialogProps) {
  const { userId } = useAuth()
  return props.item.seriesId && isAgendaAuthor(props.item, userId) ? (
    <SeriesDeleteDialog {...props} />
  ) : (
    <PlainDeleteDialog {...props} />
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
  const duplicate = useDuplicateAgendaItemMutation()
  return {
    duplicate: () =>
      duplicate.mutate(item.id, {
        onSuccess: () => toast.success('Lo copiamos al mes siguiente.'),
        onError: (error) =>
          toast.error(errorText(error, 'No pudimos duplicarlo.')),
      }),
  }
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
  AgendaDuplicateButton,
  AgendaDeleteButton,
  AgendaDeleteDialog,
  AgendaDuplicateIconButton,
  AgendaDeleteIconButton,
  AgendaShareButton,
  AgendaShareIconButton,
  useAgendaRemoveLabel,
  useAgendaItemActions,
}
