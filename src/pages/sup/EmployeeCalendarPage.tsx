import { useMemo } from 'react'
import { useParams, useSearchParams } from 'react-router'
import { ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ActionBar } from '@/app/shells/ActionBar'
import { useBackTo } from '@/app/shells/backNavigation'
import { Avatar } from '@/components/Avatar'
import { avatarUrl } from '@/lib/avatarUrl'
import { useCoordinatorEmployeeCalendarQuery } from '@/api/coordinatorEmployees'
import { useHolidaysQuery } from '@/features/settings/queries'
import {
  buildCronogramaMonth,
  monthRange,
} from '@/features/employees/cronograma'
import {
  formatMonthParam,
  resolveMonth,
} from '@/features/employees/calendarioMonth'
import { CoordinatorMonthList } from '@/features/supervisions/CoordinatorMonthList'

/**
 * SUP-13 · Calendario de un empleado (P45.5, OT-05, D-22 a D-24). Es el mismo
 * mes de la dirección (`buildCronogramaMonth`: turnos con los colores del
 * cliente, feriados y licencias con su motivo), solo para ver: sin editar, sin
 * imprimir, sin observaciones y sin más datos personales. El mes vive en la
 * dirección (`?mes=2027-01`, con `replace`); «Volver» regresa al listado con
 * la búsqueda que tenía.
 */
export default function SupervisorEmployeeCalendarPage() {
  const { profileId = '' } = useParams<{ profileId: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const { year, month: monthNumber } = resolveMonth(
    searchParams.get('mes'),
    new Date(),
  )
  const { from, to } = monthRange(year, monthNumber)
  const goBack = useBackTo('/sup/empleados')

  const calendar = useCoordinatorEmployeeCalendarQuery(profileId, from, to)
  const holidays = useHolidaysQuery(year)

  const month = useMemo(
    () =>
      buildCronogramaMonth({
        year,
        month: monthNumber,
        assignments: calendar.data?.assignments ?? [],
        leaves: calendar.data?.leaves ?? [],
        holidays: holidays.data ?? [],
      }),
    [year, monthNumber, calendar.data, holidays.data],
  )

  function goToMonth(delta: number) {
    const date = new Date(year, monthNumber - 1 + delta, 1)
    setSearchParams(
      { mes: formatMonthParam(date.getFullYear(), date.getMonth() + 1) },
      { replace: true },
    )
  }

  const employee = calendar.data?.employee
  const name = employee ? `${employee.firstName} ${employee.lastName}` : ''

  let body
  if (calendar.isError || holidays.isError) {
    body = (
      <Alert variant="crit">
        <AlertDescription>
          No pudimos cargar el calendario. Probá de nuevo en un momento.
        </AlertDescription>
      </Alert>
    )
  } else if (calendar.isLoading || holidays.isLoading) {
    body = <Skeleton className="h-64 w-full" />
  } else {
    body = <CoordinatorMonthList month={month} />
  }

  return (
    <div className="flex flex-1 flex-col gap-3">
      {employee && (
        <div className="flex items-center gap-3">
          <Avatar
            id={employee.profileId}
            name={name}
            src={employee.avatarPath ? avatarUrl(employee.avatarPath) : null}
          />
          <div className="min-w-0">
            <p className="text-[14px] font-semibold break-words text-text">
              {name}
            </p>
            <p className="text-[12px] text-text-3">
              Legajo {employee.employeeNumber}
            </p>
          </div>
        </div>
      )}

      <div className="flex items-center justify-between rounded-xl border border-border bg-surface">
        <button
          type="button"
          aria-label="Mes anterior"
          onClick={() => goToMonth(-1)}
          className="flex size-11 items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ChevronLeft aria-hidden="true" className="size-5" />
        </button>
        <h2
          data-testid="mes-titulo"
          className="text-[13px] font-bold tracking-wide text-text"
        >
          {month.title}
        </h2>
        <button
          type="button"
          aria-label="Mes siguiente"
          onClick={() => goToMonth(1)}
          className="flex size-11 items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <ChevronRight aria-hidden="true" className="size-5" />
        </button>
      </div>

      {body}

      <ActionBar>
        <Button size="mobile" variant="ghost" onClick={goBack}>
          <ArrowLeft aria-hidden="true" />
          Volver a Empleados
        </Button>
      </ActionBar>
    </div>
  )
}
