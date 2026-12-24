import { useCallback, useEffect, useId, useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Alert, AlertDescription } from '@/components/ui/alert'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { PersonCell } from '@/components/PersonCell'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { isApiError } from '@/api/errors'
import type { CancelMove } from '@/api/corrections'
import type { ShiftDetailAssignment } from '@/api/assignments'
import { useCancelShiftMutation } from '@/features/shifts/queries'
import {
  draftToTarget,
  emptyTargetDraft,
  type TargetDraft,
} from '../correction'
import {
  invalidateAfterCorrection,
  useCancelShiftWithMovesMutation,
  useShiftPeopleToCancelQuery,
} from '../correctionQueries'
import { useTargetPlan } from '../useTargetPlan'
import { CorrectionTargetPicker } from './CorrectionTargetPicker'
import { TargetPlanView } from './TargetPlanView'
import { useQueryClient } from '@tanstack/react-query'

/**
 * P45.2 (OT-01, D-06, D-07): cancelar un turno decidiendo qué pasa con cada
 * persona asignada. Cada una queda libre (lo de hoy, por omisión: el turno le
 * sigue apareciendo como cancelado) o pasa a otro turno, existente o nuevo.
 * Se confirma todo junto con `cancel_shift_with_moves`: si un pase falla no se
 * cancela nada, se muestra el mensaje del servidor y se conserva lo elegido.
 * Si nadie se pasa (o no hay asignados) se cancela como siempre, con `cancel_shift`.
 */
interface CancelShiftWithMovesDialogProps {
  shiftId: string
  shiftDate: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onCancelled?: () => void
  /** Aviso extra arriba del texto fijo. */
  warning?: string
}

type Choice = 'free' | 'move'

interface RowState {
  choice: Choice
  draft: TargetDraft
}

/** Lo que cada fila le informa al diálogo para armar el pedido. */
interface RowReport {
  ready: boolean
  move: Omit<CancelMove, 'assignmentId'> | null
}

function personName(assignment: ShiftDetailAssignment): string {
  return `${assignment.employeeFirstName} ${assignment.employeeLastName}`
}

function CancelShiftWithMovesDialog(props: CancelShiftWithMovesDialogProps) {
  if (!props.open) {
    return null
  }
  return <Content {...props} />
}

function Content({
  shiftId,
  shiftDate,
  onOpenChange,
  onCancelled,
  warning,
}: CancelShiftWithMovesDialogProps) {
  const reasonId = useId()
  const queryClient = useQueryClient()
  const peopleQuery = useShiftPeopleToCancelQuery(shiftId, true)
  const plainCancel = useCancelShiftMutation(shiftDate)
  const withMoves = useCancelShiftWithMovesMutation()
  const [rows, setRows] = useState<Record<string, RowState>>({})
  const [reports, setReports] = useState<Record<string, RowReport>>({})
  const [reason, setReason] = useState('')
  const [serverError, setServerError] = useState<{
    message: string
    uncertain: boolean
  } | null>(null)

  const people = peopleQuery.data?.assignments ?? []
  const rowOf = (id: string): RowState =>
    rows[id] ?? { choice: 'free', draft: emptyTargetDraft(shiftDate) }

  const reportRow = useCallback((id: string, report: RowReport) => {
    setReports((old) => {
      const previous = old[id]
      if (previous && JSON.stringify(previous) === JSON.stringify(report)) {
        return old
      }
      return { ...old, [id]: report }
    })
  }, [])

  const moving = people.filter((person) => rowOf(person.id).choice === 'move')
  const allReady = moving.every((person) => reports[person.id]?.ready)
  const isPending = plainCancel.isPending || withMoves.isPending
  const trimmedReason = reason.trim()
  // La lista tiene que haber cargado bien y no estar pidiéndose de nuevo: así no
  // se confirma sin saber quiénes están asignados ni con datos viejos.
  const listReady = peopleQuery.isSuccess && !peopleQuery.isFetching
  const canConfirm =
    trimmedReason.length > 0 && listReady && allReady && !isPending

  async function handleConfirm() {
    if (!canConfirm) {
      return
    }
    setServerError(null)
    try {
      if (moving.length === 0) {
        await plainCancel.mutateAsync({ shiftId, reason: trimmedReason })
        invalidateAfterCorrection(queryClient)
        toast.success('Cancelamos el turno.')
      } else {
        const moves: CancelMove[] = moving.flatMap((person) => {
          const move = reports[person.id]?.move
          return move ? [{ assignmentId: person.id, ...move }] : []
        })
        await withMoves.mutateAsync({ shiftId, reason: trimmedReason, moves })
        toast.success(
          moves.length === 1
            ? 'Cancelamos el turno y pasamos a 1 persona a otro turno.'
            : `Cancelamos el turno y pasamos a ${moves.length} personas a otro turno.`,
        )
      }
      onOpenChange(false)
      onCancelled?.()
    } catch (error) {
      // Con un código del servidor (`hint`) la respuesta llegó y no se hizo
      // nada. Sin código (red caída, sin respuesta) no se puede asegurar.
      const answered = isApiError(error) && error.hint != null
      const message = isApiError(error)
        ? error.message
        : 'No pudimos cancelar el turno.'
      setServerError({ message, uncertain: !answered })
      toast.error(message)
    }
  }

  const confirmLabel =
    moving.length === 0
      ? 'Cancelar turno'
      : `Cancelar turno y pasar a ${moving.length} ${moving.length === 1 ? 'persona' : 'personas'}`

  return (
    <Dialog open onOpenChange={onOpenChange}>
      <DialogContent className="grid-cols-[minmax(0,1fr)] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Cancelar turno</DialogTitle>
          <DialogDescription>
            {warning ? `${warning} ` : ''}
            Las asignaciones quedan registradas para el historial; solo cambia
            el estado del turno. Elegí qué pasa con cada persona: queda libre o
            pasa a otro turno.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-w-0 flex-col gap-4">
          {peopleQuery.isLoading && <Skeleton className="h-16" />}
          {peopleQuery.isError && (
            <Alert variant="crit" role="alert">
              <AlertDescription>
                <span>
                  No pudimos cargar las personas asignadas. Sin esa lista no se
                  puede cancelar el turno.
                </span>{' '}
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => void peopleQuery.refetch()}
                  disabled={peopleQuery.isFetching}
                >
                  Reintentar
                </Button>
              </AlertDescription>
            </Alert>
          )}
          {people.length > 0 && (
            <ul
              className="flex min-w-0 flex-col gap-3"
              aria-label="Personas asignadas"
            >
              {people.map((person) => (
                <PersonRow
                  key={person.id}
                  assignment={person}
                  shiftId={shiftId}
                  state={rowOf(person.id)}
                  disabled={isPending}
                  onState={(next) =>
                    setRows((old) => ({ ...old, [person.id]: next }))
                  }
                  onReport={reportRow}
                />
              ))}
            </ul>
          )}

          <div className="flex flex-col gap-[5px]">
            <label
              htmlFor={reasonId}
              className="text-[11px] font-semibold text-text-2"
            >
              Motivo de la cancelación
            </label>
            <Textarea
              id={reasonId}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              placeholder="Por ejemplo: el cliente suspendió el servicio ese día"
              rows={3}
              disabled={isPending}
            />
          </div>

          {serverError && (
            <Alert variant="crit" role="alert">
              <AlertDescription>
                {serverError.message}{' '}
                {serverError.uncertain
                  ? 'No recibimos respuesta, así que no podemos asegurar que no se haya cancelado: revisá el turno antes de reintentar. Lo que elegiste sigue acá.'
                  : 'No se canceló nada: lo que elegiste sigue acá.'}
              </AlertDescription>
            </Alert>
          )}
        </div>

        <DialogFooter className="min-w-0 sm:flex-wrap">
          <Button
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
            disabled={isPending}
          >
            Volver
          </Button>
          <Button
            type="button"
            className="h-auto min-h-9 max-w-full min-w-0 py-2 text-center whitespace-normal"
            variant="destructive"
            onClick={() => void handleConfirm()}
            disabled={!canConfirm}
            loading={isPending}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

function PersonRow({
  assignment,
  shiftId,
  state,
  disabled,
  onState,
  onReport,
}: {
  assignment: ShiftDetailAssignment
  shiftId: string
  state: RowState
  disabled: boolean
  onState: (state: RowState) => void
  onReport: (id: string, report: RowReport) => void
}) {
  const name = personName(assignment)
  const isMove = state.choice === 'move'
  const plan = useTargetPlan(assignment.id, state.draft, {
    mode: 'move',
    enabled: isMove,
  })
  const target = isMove ? draftToTarget(state.draft) : null

  // La fila le cuenta al diálogo si está lista y qué pase armó.
  const report: RowReport = {
    ready: !isMove || (plan.ready && target != null),
    move:
      isMove && target
        ? {
            target,
            raiseStaff: plan.send.raiseStaff,
            checkInAt: plan.send.checkInAt,
            checkOutAt: plan.send.checkOutAt,
          }
        : null,
  }
  const reportKey = JSON.stringify(report)
  useEffect(() => {
    onReport(assignment.id, JSON.parse(reportKey) as RowReport)
  }, [assignment.id, reportKey, onReport])

  const alreadyClocked =
    assignment.status === 'present' || assignment.status === 'finished'

  return (
    <li className="flex min-w-0 flex-col gap-3 rounded-md border border-border p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <PersonCell id={assignment.employeeId} name={name} />
        <SegmentedControl
          aria-label={`Qué pasa con ${name}`}
          value={state.choice}
          onValueChange={(choice) => onState({ ...state, choice })}
          options={[
            { value: 'free', label: 'Dejar libre' },
            { value: 'move', label: 'Pasar a otro turno' },
          ]}
        />
      </div>
      {!isMove && alreadyClocked && (
        <p className="text-[12px] text-text-3">
          {name} ya fichó en este turno: si queda libre, el fichaje queda en el
          turno cancelado.
        </p>
      )}
      {isMove && (
        <>
          <CorrectionTargetPicker
            draft={state.draft}
            onChange={(draft) => onState({ ...state, draft })}
            sourceShiftId={shiftId}
            disabled={disabled}
          />
          <TargetPlanView plan={plan} employeeName={name} disabled={disabled} />
        </>
      )}
    </li>
  )
}

export { CancelShiftWithMovesDialog }
