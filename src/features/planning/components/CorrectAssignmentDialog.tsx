import { useId, useState } from 'react'
import { toast } from 'sonner'
import { Info } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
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
import { Skeleton } from '@/components/ui/skeleton'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Textarea } from '@/components/ui/textarea'
import { isApiError } from '@/api/errors'
import {
  confirmLabelFor,
  defaultOriginalChoice,
  draftToTarget,
  emptyTargetDraft,
  historyKeptText,
  shouldAskAboutOriginal,
  type OriginalChoice,
  type TargetDraft,
} from '../correction'
import { useCorrectAssignmentMutation } from '../correctionQueries'
import { useTargetPlan } from '../useTargetPlan'
import { CorrectionTargetPicker } from './CorrectionTargetPicker'
import { TargetPlanView } from './TargetPlanView'

/**
 * P45.2 (OT-01, D-01 a D-11): «Corregir asignación». Para una persona de un
 * turno en curso, finalizado o cancelado: «Pasar a otro turno» (uno que ya
 * existe o uno nuevo) o «Quitar del turno». El motivo es obligatorio. Antes de
 * confirmar muestra la vista previa del servidor: choques, licencia, dotación
 * completa, las horas que se cargan si el destino ya pasó, lo que se queda en
 * el turno original y qué hacer si ese turno queda sin nadie. Nada se borra:
 * la asignación queda quitada, con su motivo, y conserva sus fichajes.
 */
interface CorrectAssignmentDialogProps {
  assignmentId: string
  employeeName: string
  /** Turno de donde sale la persona. */
  shiftId: string
  /** Fecha del turno de origen (`YYYY-MM-DD`): desde ahí arranca la fecha del destino. */
  shiftDate: string
  open: boolean
  onOpenChange: (open: boolean) => void
  /** Después de corregir; recibe a dónde se llevó la asignación, si se la pasó. */
  onCorrected?: () => void
}

type Action = 'move' | 'remove'

function CorrectAssignmentDialog(props: CorrectAssignmentDialogProps) {
  // El contenido se monta solo con el diálogo abierto: cada vez arranca en blanco.
  if (!props.open) {
    return null
  }
  return <CorrectAssignmentContent {...props} />
}

function CorrectAssignmentContent({
  assignmentId,
  employeeName,
  shiftId,
  shiftDate,
  onOpenChange,
  onCorrected,
}: CorrectAssignmentDialogProps) {
  const reasonId = useId()
  const originalId = useId()
  const [action, setAction] = useState<Action>('move')
  const [draft, setDraft] = useState<TargetDraft>(() =>
    emptyTargetDraft(shiftDate),
  )
  const [reason, setReason] = useState('')
  const [originalChoice, setOriginalChoice] = useState<OriginalChoice | null>(
    null,
  )
  const [serverError, setServerError] = useState<string | null>(null)
  const mutation = useCorrectAssignmentMutation()

  const plan = useTargetPlan(assignmentId, draft, { mode: action })
  const preview = plan.preview
  const askOriginal = preview != null && shouldAskAboutOriginal(preview)
  const effectiveChoice: OriginalChoice =
    originalChoice ?? (preview ? defaultOriginalChoice(preview) : 'keep')
  const cancelOriginal = askOriginal && effectiveChoice === 'cancel'
  const keptText = preview ? historyKeptText(preview) : null
  const trimmedReason = reason.trim()

  const canConfirm =
    trimmedReason.length > 0 &&
    plan.ready &&
    !mutation.isPending &&
    (action === 'remove' || draftToTarget(draft) != null)

  async function handleConfirm() {
    if (!canConfirm) {
      return
    }
    setServerError(null)
    try {
      const result = await mutation.mutateAsync({
        assignmentId,
        reason: trimmedReason,
        target: action === 'move' ? draftToTarget(draft) : null,
        raiseStaff: action === 'move' ? plan.send.raiseStaff : false,
        checkInAt: action === 'move' ? plan.send.checkInAt : null,
        checkOutAt: action === 'move' ? plan.send.checkOutAt : null,
        cancelOriginalIfEmpty: cancelOriginal,
      })
      toast.success(
        result.action === 'move'
          ? `Pasamos a ${employeeName} a otro turno.`
          : `Quitamos a ${employeeName} del turno.`,
        {
          description: result.originalCancelled
            ? 'El turno original quedó cancelado.'
            : undefined,
        },
      )
      onOpenChange(false)
      onCorrected?.()
    } catch (error) {
      const message = isApiError(error)
        ? error.message
        : 'No pudimos corregir la asignación.'
      setServerError(message)
      toast.error(message)
    }
  }

  const confirmLabel = confirmLabelFor({
    action,
    employeeName,
    cancelOriginal,
    targetText: plan.targetText,
  })

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Corregir asignación de {employeeName}</DialogTitle>
          <DialogDescription>
            Nada se borra: la asignación queda quitada con su motivo y conserva
            sus fichajes como historia. Deja de sumar horas y de ocupar el
            horario de la persona.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-4">
          <SegmentedControl
            aria-label="Qué hacer con la asignación"
            mobile
            value={action}
            onValueChange={(value) => {
              setAction(value)
              setServerError(null)
            }}
            options={[
              { value: 'move', label: 'Pasar a otro turno' },
              { value: 'remove', label: 'Quitar del turno' },
            ]}
          />

          {action === 'move' && (
            <>
              <CorrectionTargetPicker
                draft={draft}
                onChange={setDraft}
                sourceShiftId={shiftId}
                disabled={mutation.isPending}
              />
              <TargetPlanView
                plan={plan}
                employeeName={employeeName}
                disabled={mutation.isPending}
              />
            </>
          )}

          {plan.loading && action === 'remove' && <Skeleton className="h-10" />}

          {plan.errorMessage && action === 'remove' && (
            <Alert variant="crit" role="alert">
              <AlertDescription>{plan.errorMessage}</AlertDescription>
            </Alert>
          )}

          {preview?.hasAttendance && (
            <p className="flex items-start gap-2 text-[12px] text-text-3">
              <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
              {employeeName} ya fichó en este turno: esos fichajes quedan como
              historia y no suman horas.
            </p>
          )}

          {keptText && (
            <Alert variant="info">
              <Info />
              <AlertDescription>{keptText}</AlertDescription>
            </Alert>
          )}

          {askOriginal && preview && (
            <div className="flex flex-col gap-2 rounded-md border border-border p-3">
              <p className="text-[12.5px] font-semibold text-text">
                El turno original queda sin nadie
              </p>
              <label
                htmlFor={originalId}
                className="flex items-start gap-2 text-[13px] text-text"
              >
                <Checkbox
                  id={originalId}
                  checked={effectiveChoice === 'cancel'}
                  disabled={!preview.canCancelOriginal || mutation.isPending}
                  onCheckedChange={(value) =>
                    setOriginalChoice(value === true ? 'cancel' : 'keep')
                  }
                />
                <span>
                  Cancelar el turno original con el mismo motivo
                  {!preview.canCancelOriginal && (
                    <span className="block text-[12px] text-text-3">
                      Hace falta el permiso «Cancelar turnos». El turno queda
                      sin cubrir.
                    </span>
                  )}
                </span>
              </label>
              {effectiveChoice === 'keep' && (
                <p className="text-[12px] text-text-3">
                  Si no lo cancelás, el turno queda sin cubrir.
                </p>
              )}
            </div>
          )}

          <div className="flex flex-col gap-[5px]">
            <label
              htmlFor={reasonId}
              className="text-[11px] font-semibold text-text-2"
            >
              Motivo
            </label>
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Por ejemplo: se cargó por error en este turno"
              rows={3}
              disabled={mutation.isPending}
            />
          </div>

          {serverError && (
            <Alert variant="crit" role="alert">
              <AlertDescription>{serverError}</AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="min-w-0 sm:flex-wrap">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={mutation.isPending}
          >
            Volver
          </Button>
          <Button
            type="button"
            className="h-auto min-h-9 max-w-full min-w-0 py-2 text-center whitespace-normal"
            variant={
              action === 'remove' || cancelOriginal ? 'destructive' : 'primary'
            }
            onClick={() => void handleConfirm()}
            disabled={!canConfirm}
            loading={mutation.isPending}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

export { CorrectAssignmentDialog }
