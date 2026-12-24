import { useId } from 'react'
import { useInRouterContext, useNavigate } from 'react-router'
import { Info, TriangleAlert } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Checkbox } from '@/components/ui/checkbox'
import { Skeleton } from '@/components/ui/skeleton'
import { TimeInput } from '@/components/TimeInput'
import { shiftPath } from '@/features/shifts/conflictLink'
import type { TargetPlan } from '../useTargetPlan'

/**
 * P45.2 (D-02, D-04, D-11): lo que el servidor dice del destino elegido,
 * antes de confirmar: choques de horario y licencias, dotación completa (con
 * «Aumentar en uno») y, si el destino ya pasó, las dos horas que se cargan
 * (editables). Las horas se muestran siempre en hora de Argentina.
 */
interface TargetPlanViewProps {
  plan: TargetPlan
  employeeName: string
  disabled?: boolean
}

function OverlapLink({ shiftId }: { shiftId: string }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      className="ml-1 font-medium underline underline-offset-2 hover:no-underline"
      onClick={() => void navigate(shiftPath(shiftId))}
    >
      Ver turno
    </button>
  )
}

function TargetPlanView({
  plan,
  employeeName,
  disabled = false,
}: TargetPlanViewProps) {
  const baseId = useId()
  const inRouter = useInRouterContext()
  const target = plan.preview?.target ?? null

  if (plan.errorMessage) {
    return (
      <Alert variant="crit" role="alert">
        <TriangleAlert />
        <AlertDescription>{plan.errorMessage}</AlertDescription>
      </Alert>
    )
  }
  if (plan.loading && !target) {
    return <Skeleton className="h-16" />
  }
  if (!target) {
    return null
  }

  return (
    <div className="flex flex-col gap-3" aria-busy={plan.loading}>
      {plan.issues.blockers.map((text) => (
        <Alert key={text} variant="crit" role="alert">
          <TriangleAlert />
          <AlertDescription>
            {text}
            {inRouter &&
              text.startsWith('Choque de horario') &&
              target.overlapShiftId && (
                <OverlapLink shiftId={target.overlapShiftId} />
              )}
          </AlertDescription>
        </Alert>
      ))}
      {plan.issues.warnings.map((text) => (
        <Alert key={text} variant="warn">
          <TriangleAlert />
          <AlertDescription>{text}</AlertDescription>
        </Alert>
      ))}

      {plan.issues.offerRaise && (
        <label
          htmlFor={`${baseId}-raise`}
          className="flex items-start gap-2 text-[13px] font-medium text-text"
        >
          <Checkbox
            id={`${baseId}-raise`}
            checked={plan.raiseStaff}
            disabled={disabled}
            onCheckedChange={(value) => plan.setRaiseStaff(value === true)}
          />
          <span>
            Aumentar la dotación de ese turno en uno (hoy {target.assignedCount}{' '}
            de {target.requiredStaff})
          </span>
        </label>
      )}

      {plan.needsTimes && (
        <div className="flex flex-col gap-2 rounded-md border border-border p-3">
          <p className="text-[12.5px] font-semibold text-text">
            Horas que se cargan a {employeeName}
          </p>
          <p className="text-[12px] text-text-3">
            {plan.fromPunches
              ? 'Propuestas con lo que la persona fichó en el turno original.'
              : 'Propuestas con el horario del turno de destino, porque la persona no había fichado.'}{' '}
            Podés cambiarlas. Quedan como carga de la administración, en hora de
            Argentina.
          </p>
          <div className="grid grid-cols-2 gap-3">
            <div className="flex flex-col gap-[5px]">
              <label
                htmlFor={`${baseId}-in`}
                className="text-[11px] font-semibold text-text-2"
              >
                Entrada
              </label>
              <TimeInput
                id={`${baseId}-in`}
                value={plan.inTime}
                disabled={disabled}
                onChange={(event) => plan.setInTime(event.target.value)}
              />
            </div>
            {plan.needsOut && (
              <div className="flex flex-col gap-[5px]">
                <label
                  htmlFor={`${baseId}-out`}
                  className="text-[11px] font-semibold text-text-2"
                >
                  Salida
                </label>
                <TimeInput
                  id={`${baseId}-out`}
                  value={plan.outTime}
                  disabled={disabled}
                  onChange={(event) => plan.setOutTime(event.target.value)}
                />
              </div>
            )}
          </div>
        </div>
      )}
      {!plan.needsTimes && target.kind === 'in_progress' && (
        <p className="flex items-start gap-2 text-[12px] text-text-3">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Ese turno está en curso: la asignación de {employeeName} queda cargada
          y se ficha normalmente.
        </p>
      )}
      {target.kind === 'future' && (
        <p className="flex items-start gap-2 text-[12px] text-text-3">
          <Info aria-hidden="true" className="mt-0.5 size-3.5 shrink-0" />
          Ese turno todavía no empezó: la asignación de {employeeName} queda
          cargada y se ficha normalmente.
        </p>
      )}
    </div>
  )
}

export { TargetPlanView }
