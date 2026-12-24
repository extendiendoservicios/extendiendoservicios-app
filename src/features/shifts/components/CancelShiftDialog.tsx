import { toast } from 'sonner'
import { ConfirmDialog } from '@/components/ConfirmDialog'
import { isApiError } from '@/api/errors'
import { useAuth } from '@/features/auth/AuthProvider'
import { CancelShiftWithMovesDialog } from '@/features/planning/components/CancelShiftWithMovesDialog'
import { canCorrectAssignments } from '@/features/planning/permissions'
import { useCancelShiftMutation } from '@/features/shifts/queries'

/**
 * SHIFT-011: diálogo de cancelación de turno, motivo obligatorio
 * (`07_Design_System.md` sección 2.4, reutiliza `ConfirmDialog` de DS-010 --
 * pensado justo para esta acción). `06_API.md` sección 7: `cancel_shift`,
 * capacidad `cancel_shifts`. Mismo componente que va a reutilizar ADM-06
 * (F11) cuando exista: el motivo por el que vive en `src/features/shifts/`
 * y no en la página, tal como pide el encargo.
 *
 * P45.2 (D-06): quien puede corregir asignaciones (dueño y administradores con
 * «Gestionar asistencia») ve además a las personas asignadas y decide si
 * quedan libres o pasan a otro turno; el resto cancela como siempre. Las props
 * no cambian.
 */
interface CancelShiftDialogProps {
  shiftId: string
  /** Fecha del turno (`YYYY-MM-DD`), para invalidar la lista del día correcta. */
  shiftDate: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled?: () => void
  /**
   * Aviso extra arriba del texto fijo (la Agenda avisa que el turno tiene otras
   * personas asignadas y se cancela para todas).
   */
  warning?: string
}

function CancelShiftDialog(props: CancelShiftDialogProps) {
  const auth = useAuth()
  if (
    canCorrectAssignments({
      roles: auth.roles,
      capabilities: auth.capabilities,
    })
  ) {
    return <CancelShiftWithMovesDialog {...props} />
  }
  return <PlainCancelShiftDialog {...props} />
}

function PlainCancelShiftDialog({
  shiftId,
  shiftDate,
  open,
  onOpenChange,
  onCancelled,
  warning,
}: CancelShiftDialogProps) {
  const cancelShift = useCancelShiftMutation(shiftDate)

  async function handleConfirm(reason: string) {
    try {
      await cancelShift.mutateAsync({ shiftId, reason })
      toast.success('Cancelamos el turno.')
      onOpenChange(false)
      onCancelled?.()
    } catch (error) {
      toast.error(
        isApiError(error) ? error.message : 'No pudimos cancelar el turno.',
      )
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={onOpenChange}
      title="Cancelar turno"
      description={
        warning
          ? `${warning} Las asignaciones quedan registradas para el historial; solo cambia el estado del turno.`
          : 'Las asignaciones quedan registradas para el historial; solo cambia el estado del turno.'
      }
      reasonLabel="Motivo de la cancelación"
      reasonPlaceholder="Por ejemplo: el cliente suspendió el servicio ese día"
      confirmLabel="Cancelar turno"
      cancelLabel="Volver"
      variant="destructive"
      isLoading={cancelShift.isPending}
      onConfirm={(reason) => void handleConfirm(reason)}
    />
  )
}

export { CancelShiftDialog }
