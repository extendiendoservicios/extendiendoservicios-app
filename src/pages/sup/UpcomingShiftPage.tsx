import { useSearchParams, useParams } from 'react-router'
import { ArrowLeft } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'
import { ActionBar } from '@/app/shells/ActionBar'
import { useBackTo } from '@/app/shells/backNavigation'
import { useSupervisorShiftsMonthQuery } from '@/api/supervisorToday'
import {
  ShiftEmployeesCard,
  ShiftOtherSupervisorsCard,
  ShiftSiteCard,
  ShiftSummaryCard,
} from '@/features/coordinator/components/ShiftDetailCards'
import { dayLabel, monthOf, monthRange } from '@/features/upcomingDays/dates'

const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/**
 * SUP-11 · Detalle de un turno de los próximos días (P45.4, D-19). Es solo de
 * consulta: horario, sede, empleados asignados y otros coordinadores. Sin
 * «Supervisar», sin retiro de insumos y sin pedir la ubicación: el turno se
 * toma el día. La fecha del turno viaja en la dirección (`?dia=`), así se
 * puede entrar directo o recargar; con esa fecha se pide el mes al servidor
 * (la misma consulta que usa SUP-10, que ya está en caché al venir de ahí).
 * «Volver» regresa a Próximos días con el mismo día elegido.
 */
export default function SupervisorUpcomingShiftPage() {
  const { shiftId } = useParams<{ shiftId: string }>()
  const [searchParams] = useSearchParams()
  const raw = searchParams.get('dia')
  const date = raw && ISO_DATE.test(raw) ? raw : null
  const month = monthOf(date ?? '0000-00-00')
  const { from, to } = monthRange(month)
  const query = useSupervisorShiftsMonthQuery(month, from, to, date != null)
  const goBack = useBackTo(date ? `/sup/proximos?dia=${date}` : '/sup/proximos')

  const shift = query.data?.find((candidate) => candidate.shiftId === shiftId)

  let body
  if (date == null) {
    body = <NotFound />
  } else if (query.isLoading) {
    body = (
      <p className="p-4 text-center text-[12.5px] text-text-3">Cargando…</p>
    )
  } else if (query.isError || !shift) {
    body = <NotFound />
  } else {
    body = (
      <>
        <ShiftSummaryCard
          shift={shift}
          showState={false}
          dateLabel={capitalize(dayLabel(shift.shiftDate))}
        />
        <ShiftSiteCard shift={shift} />
        <ShiftEmployeesCard shift={shift} consultOnly />
        <ShiftOtherSupervisorsCard shift={shift} />
      </>
    )
  }

  return (
    <div className="flex flex-1 flex-col gap-4">
      {body}
      <ActionBar note="El turno se toma el día en que se hace.">
        <Button size="mobile" variant="ghost" onClick={goBack}>
          <ArrowLeft aria-hidden="true" />
          Volver a Próximos días
        </Button>
      </ActionBar>
    </div>
  )
}

function capitalize(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1)
}

function NotFound() {
  return (
    <Alert variant="crit">
      <AlertDescription>
        No encontramos ese turno entre los próximos. Volvé a Próximos días e
        intentá de nuevo.
      </AlertDescription>
    </Alert>
  )
}
