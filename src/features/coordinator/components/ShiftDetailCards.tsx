import type { ReactNode } from 'react'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { PersonCell } from '@/components/PersonCell'
import { StatusBadge } from '@/components/status'
import { formatTime } from '@/lib/format'
import type { TodayShift } from '@/api/supervisorToday'
import {
  SiteInfo,
  type SiteInfoData,
} from '@/features/sites/components/SiteInfo'
import { formatSupervisionRange } from '@/features/employee/shiftRange'
import {
  SHIFT_STATE_LABELS,
  effectiveShiftState,
  missingStaffLabel,
  supervisorsLabels,
} from '../shifts'

const STATE_VARIANTS = {
  in_progress: 'primary',
  pending: 'neutral',
  finished: 'success',
} as const

/**
 * Tarjetas del detalle de un turno del coordinador. Las comparten SUP-03
 * (turno de hoy, con «Supervisar») y SUP-11 (turno de un próximo día, solo de
 * consulta, P45.4 D-19) para no duplicar el armado.
 */

/** Datos de la sede para `SiteInfo`. */
export function siteInfoOf(shift: TodayShift): SiteInfoData {
  return {
    address: shift.siteAddress ?? shift.siteName,
    city: shift.siteCity,
    latitude: shift.siteLatitude,
    longitude: shift.siteLongitude,
    accessInstructions: shift.accessInstructions,
    buildingHours: shift.buildingHours,
    phoneRestricted: shift.phoneRestricted,
    photosNotAllowed: shift.photosNotAllowed,
    restrictionsNotes: shift.restrictionsNotes,
  }
}

/** Cliente, sede y horario. `showState` agrega la insignia de estado (solo en turnos de hoy). */
export function ShiftSummaryCard({
  shift,
  showState = true,
  dateLabel,
  children,
}: {
  shift: TodayShift
  showState?: boolean
  /** Fecha del turno con el día de la semana; solo para turnos de otro día. */
  dateLabel?: string
  children?: ReactNode
}) {
  const state = effectiveShiftState(shift)
  return (
    <Card>
      <CardHeader className="items-start justify-between">
        <div className="min-w-0">
          <CardTitle>{shift.clientName}</CardTitle>
          <p className="text-[12px] text-text-3">{shift.siteName}</p>
        </div>
        {showState && (
          <Badge variant={STATE_VARIANTS[state]} dot>
            {SHIFT_STATE_LABELS[state]}
          </Badge>
        )}
      </CardHeader>
      <CardContent>
        <p className="text-[13px] text-text-2">
          {dateLabel ? `${dateLabel} · ` : ''}
          {formatSupervisionRange({
            startTime: shift.startTime,
            endTime: shift.endTime,
            shiftOpenEnded: shift.openEnded,
          })}
        </p>
        {children}
      </CardContent>
    </Card>
  )
}

export function ShiftSiteCard({ shift }: { shift: TodayShift }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Sede</CardTitle>
      </CardHeader>
      <CardContent>
        <SiteInfo site={siteInfoOf(shift)} />
      </CardContent>
    </Card>
  )
}

/**
 * Empleados asignados. `consultOnly` (turnos futuros) no muestra el estado ni
 * el inicio de cada uno y avisa si faltan lugares por cubrir (D-20).
 */
export function ShiftEmployeesCard({
  shift,
  consultOnly = false,
}: {
  shift: TodayShift
  consultOnly?: boolean
}) {
  const missing = consultOnly ? missingStaffLabel(shift) : null
  return (
    <Card>
      <CardHeader>
        <CardTitle>Empleados del turno</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-3">
        {shift.assignedEmployees.length === 0 ? (
          <p className="text-[12.5px] text-text-3">
            Este turno no tiene empleados asignados.
          </p>
        ) : (
          shift.assignedEmployees.map((employee) => (
            <div
              key={employee.assignmentId}
              className="flex items-center justify-between gap-2"
            >
              <PersonCell
                id={employee.employeeId}
                name={`${employee.firstName} ${employee.lastName}`.trim()}
                subtitle={
                  !consultOnly && employee.checkInAt
                    ? `Inicio: ${formatTime(employee.checkInAt)}`
                    : undefined
                }
              />
              {!consultOnly && (
                <StatusBadge domain="assignment" status={employee.status} />
              )}
            </div>
          ))
        )}
        {missing && (
          <p className="text-[12.5px] font-semibold text-warning-800">
            {missing}
          </p>
        )}
      </CardContent>
    </Card>
  )
}

/** «Quién más lo supervisa»: los otros coordinadores del turno. */
export function ShiftOtherSupervisorsCard({ shift }: { shift: TodayShift }) {
  const others = shift.supervisors.filter((s) => !s.isMe)
  const mine = shift.supervisors.find(
    (s) => s.isMe && s.status === 'in_progress' && s.checkOutAt == null,
  )
  return (
    <Card>
      <CardHeader>
        <CardTitle>Quién más lo supervisa</CardTitle>
      </CardHeader>
      <CardContent className="flex flex-col gap-1">
        {others.length === 0 ? (
          <p className="text-[12.5px] text-text-3">
            Ningún otro coordinador lo supervisa por ahora.
          </p>
        ) : (
          supervisorsLabels({ ...shift, supervisors: others }, true).map(
            (label) => (
              <p key={label} className="text-[13px] text-text-2">
                {label}
              </p>
            ),
          )
        )}
        {mine && (
          <p className="text-[12px] text-text-3">Vos lo estás supervisando.</p>
        )}
      </CardContent>
    </Card>
  )
}
