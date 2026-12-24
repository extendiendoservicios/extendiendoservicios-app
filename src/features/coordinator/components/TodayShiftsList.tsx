import { useEffect, useState } from 'react'
import { Link } from 'react-router'
import { CalendarX, Search, Users } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { EmptyState } from '@/components/EmptyState'
import { useHistoryRatingsSummaryQuery } from '@/api/mySupervisions'
import { useSupervisorTodayQuery, type TodayShift } from '@/api/supervisorToday'
import { formatTime } from '@/lib/format'
import { formatSupervisionRange } from '@/features/employee/shiftRange'
import {
  SHIFT_STATE_LABELS,
  effectiveShiftState,
  missingStaffLabel,
  myPastSupervisions,
  pastSupervisionLabel,
  splitTodayShifts,
  supervisorsLabels,
} from '../shifts'

const STATE_VARIANTS = {
  in_progress: 'primary',
  pending: 'neutral',
  finished: 'success',
} as const

/**
 * Lista de turnos del día de SUP-02 (P24.2, CJ-02, CJ-04, CJ-25): dos bloques,
 * «Mis sedes» y «Otras sedes». En cada uno van primero los turnos en curso,
 * después los que faltan y al final los terminados. Cada turno muestra quién
 * lo supervisa o ya lo supervisó («Supervisando: Ana») para que no se pisen.
 * «Otras sedes» tiene buscador por cliente o sede. Cualquier turno se puede
 * tomar: las sedes propias solo ordenan.
 */
/** Reloj de la pantalla: se actualiza cada 30 s para que los turnos pasen de estado solos. */
function useNowMs(): number {
  const [nowMs, setNowMs] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30_000)
    return () => clearInterval(id)
  }, [])
  return nowMs
}

export function TodayShiftsList() {
  const nowMs = useNowMs()
  const { data, isLoading, isError } = useSupervisorTodayQuery()
  const [search, setSearch] = useState('')
  // OD-10: a cuántos califiqué en mis pasadas anteriores, en una sola consulta.
  const pastIds = (data ?? []).flatMap((shift) =>
    myPastSupervisions(shift).map((s) => s.supervisionId),
  )
  const { data: ratingsSummary } = useHistoryRatingsSummaryQuery(pastIds)

  if (isLoading) {
    return (
      <p className="p-4 text-center text-[12.5px] text-text-3">Cargando…</p>
    )
  }
  if (isError || !data) {
    return (
      <Alert variant="crit">
        <AlertDescription>
          No pudimos cargar los turnos de hoy. Probá de nuevo en un momento.
        </AlertDescription>
      </Alert>
    )
  }
  if (data.length === 0) {
    return (
      <EmptyState
        icon={CalendarX}
        title="No hay turnos hoy"
        description="Cuando haya turnos para hoy, los vas a ver acá."
        className="mt-2"
      />
    )
  }

  const { mine, others } = splitTodayShifts(data, search, nowMs)
  const searching = search.trim() !== ''

  return (
    <div className="flex flex-col gap-5">
      <ShiftsBlock
        title="Mis sedes"
        shifts={mine}
        nowMs={nowMs}
        ratingsSummary={ratingsSummary}
        emptyText="Hoy no hay turnos en tus sedes preferenciales."
      />
      <ShiftsBlock
        title="Otras sedes"
        shifts={others}
        nowMs={nowMs}
        ratingsSummary={ratingsSummary}
        emptyText={
          searching
            ? 'No encontramos turnos con esa búsqueda.'
            : 'No hay turnos en otras sedes.'
        }
        search={{ value: search, onChange: setSearch }}
      />
    </div>
  )
}

/**
 * Un bloque de turnos («Mis sedes» u «Otras sedes»). Con `consultOnly` (SUP-10,
 * «Próximos días») las tarjetas abren un detalle de solo consulta (P45.4,
 * D-19): sin «Supervisar», porque el turno se toma el día.
 */
export function ShiftsBlock({
  title,
  shifts,
  nowMs,
  ratingsSummary,
  emptyText,
  search,
  consultOnly = false,
}: {
  title: string
  shifts: TodayShift[]
  nowMs: number
  ratingsSummary?: RatingsSummary
  emptyText: string
  search?: { value: string; onChange: (value: string) => void }
  consultOnly?: boolean
}) {
  return (
    <section aria-label={title} className="flex flex-col gap-2">
      <p className="text-[11px] font-semibold tracking-[0.4px] text-text-3 uppercase">
        {title}
      </p>
      {search && (
        <Input
          mobile
          type="search"
          icon={Search}
          value={search.value}
          onChange={(event) => search.onChange(event.target.value)}
          placeholder="Buscar por cliente o sede…"
          aria-label="Buscar por cliente o sede"
        />
      )}
      {shifts.length === 0 ? (
        <p className="py-2 text-center text-[12.5px] text-text-3">
          {emptyText}
        </p>
      ) : (
        shifts.map((shift) => (
          <ShiftCard
            key={shift.shiftId}
            shift={shift}
            nowMs={nowMs}
            ratingsSummary={ratingsSummary}
            consultOnly={consultOnly}
          />
        ))
      )}
    </section>
  )
}

type RatingsSummary = ReturnType<typeof useHistoryRatingsSummaryQuery>['data']

function ShiftCard({
  shift,
  nowMs,
  ratingsSummary,
  consultOnly,
}: {
  shift: TodayShift
  nowMs: number
  ratingsSummary?: RatingsSummary
  consultOnly: boolean
}) {
  const state = effectiveShiftState(shift, nowMs)
  const past = myPastSupervisions(shift)
  // Mis pasadas anteriores van en su propio renglón (con hora y calificadas).
  const supervisors = supervisorsLabels({
    ...shift,
    supervisors: shift.supervisors.filter((s) => !past.includes(s)),
  })
  const employeesCount = shift.assignedEmployees.length
  // P45.4 (D-20): en Próximos días la tarjeta nombra a los empleados y avisa si faltan lugares.
  const employeeNames = shift.assignedEmployees
    .map((e) => `${e.firstName} ${e.lastName}`.trim())
    .join(', ')
  const missingLabel = missingStaffLabel(shift)
  const card = (
    <Card>
      <CardContent className="flex flex-col gap-[6px]">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <p className="truncate text-[14px] font-semibold text-text">
              {shift.clientName}
            </p>
            <p className="truncate text-[12px] text-text-3">{shift.siteName}</p>
          </div>
          {!consultOnly && (
            <Badge variant={STATE_VARIANTS[state]} dot>
              {SHIFT_STATE_LABELS[state]}
            </Badge>
          )}
        </div>
        <p className="text-[13px] font-semibold text-text-2">
          {formatSupervisionRange({
            startTime: shift.startTime,
            endTime: shift.endTime,
            shiftOpenEnded: shift.openEnded,
          })}
        </p>
        {employeesCount > 0 && (
          <p className="flex items-start gap-[6px] text-[11.5px] text-text-3">
            <Users
              aria-hidden="true"
              className="mt-[2px] size-[13px] shrink-0"
            />
            <span>
              {consultOnly
                ? `${employeesCount} ${employeesCount === 1 ? 'empleado' : 'empleados'}: ${employeeNames}`
                : `${employeesCount} ${employeesCount === 1 ? 'empleado' : 'empleados'}`}
            </span>
          </p>
        )}
        {consultOnly && missingLabel && (
          <p className="text-[11.5px] font-semibold text-warning-800">
            {missingLabel}
          </p>
        )}
        {past.map((s) => (
          <p
            key={s.supervisionId}
            className="text-[11.5px] font-semibold text-info-800"
          >
            Supervisaste{' '}
            {pastSupervisionLabel(
              s,
              ratingsSummary?.find((r) => r.supervisionId === s.supervisionId)
                ?.ratedCount,
              formatTime,
            )}
          </p>
        ))}
        {supervisors.map((label) => (
          <p key={label} className="text-[11.5px] font-semibold text-info-800">
            {label}
          </p>
        ))}
      </CardContent>
    </Card>
  )
  if (consultOnly) {
    // P45.4 (D-19): abre el detalle de consulta; la fecha va en la dirección.
    return (
      <Link
        to={`/sup/proximos/${shift.shiftId}?dia=${shift.shiftDate}`}
        data-testid="upcoming-shift"
        className="block"
      >
        {card}
      </Link>
    )
  }
  return (
    <Link to={`/sup/turnos/${shift.shiftId}`} className="block">
      {card}
    </Link>
  )
}
