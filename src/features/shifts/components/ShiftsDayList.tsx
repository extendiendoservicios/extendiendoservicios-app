import { useMemo, useState } from 'react'
import { Link } from 'react-router'
import {
  Ban,
  CalendarClock,
  ChevronLeft,
  ChevronRight,
  Eye,
  Pencil,
  Trash2,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { IconButton } from '@/components/IconButton'
import { DatePicker } from '@/components/DatePicker'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { DataTable, type DataTableColumnDef } from '@/components/DataTable'
import { Badge } from '@/components/ui/badge'
import { StatusBadge, getStatusMeta } from '@/components/status'
import type { ShiftStatus as BadgeShiftStatus } from '@/components/status'
import type { ShiftListRow } from '@/api/shifts'
import { useAuth } from '@/features/auth/AuthProvider'
import { OwnerDeleteDialog } from '@/features/ownerDelete/components/OwnerDeleteDialog'
import { canDeleteRecords } from '@/features/ownerDelete/matching'
import {
  addDaysToIsoDate,
  formatDateOnly,
  localDateToIsoDate,
} from '@/features/settings/dateOnly'
import { todayInBuenosAires } from '@/features/employees/employeeLeaveStatus'
import { useLeavesInRangeQuery } from '@/features/employees/queries'
import {
  canCancelShift,
  canManageShiftTime,
  isShiftCancellable,
} from '@/features/shifts/permissions'
import {
  useShiftPeopleByDateQuery,
  useShiftsByDateQuery,
} from '@/features/shifts/queries'
import { peopleOfShift, summarizeNames } from '@/features/shifts/shiftPeople'
import { groupShiftsByFranja, shiftFranjaKey } from '@/features/shifts/grouping'
import { RequiresPhotosMark } from '@/features/shifts/components/RequiresPhotosMark'
import { NO_CHECKOUT_LABEL } from '@/features/shifts/openEnded'
import { useColorBy } from '@/features/planning/colorBy'
import {
  describeCalendarFilters,
  filterShiftsOfDay,
  hasActiveFilters,
  leaveEntryText,
  visibleLeaves,
  type LeaveEntry,
} from '@/features/planning/calendarFilters'
import { useCalendarFilters } from '@/features/planning/useCalendarFilters'
import {
  CalendarFiltersBar,
  useCalendarFilterOptions,
} from '@/features/planning/components/CalendarFiltersBar'
import { CalendarPrintButton } from '@/features/planning/components/CalendarPrintButton'
import { DayPrint } from '@/features/planning/components/CalendarPrintViews'
import { useShiftsBoardRangeQuery } from '@/features/planning/queries'
import { clientChipColors } from '@/features/planning/clientColors'
import { ColorByToggle } from '@/features/planning/components/ColorByToggle'
import { StatusDotLegend } from '@/features/planning/components/ColorLegends'
import { StatusDot } from '@/features/planning/components/ShiftChip'
import { UpdatedAgo } from './UpdatedAgo'
import { CancelShiftDialog } from './CancelShiftDialog'

const DESKTOP_QUERY = '(min-width: 1024px)'

/**
 * Contenedor de las franjas (P19.11d). Desde 1024 px las columnas son más
 * angostas (relleno de 8 px, acciones solo con ícono) para que la tabla entre
 * en el ancho sin desplazar: con el menú abierto el contenido mide 736 px a
 * 1024 px de pantalla y 857 px a 1145. El desplazamiento horizontal queda solo
 * de respaldo (menos de 44 rem = 704 px) y con alto máximo, así la barra no
 * queda al final de una lista larga.
 */
const DAY_LIST_SCROLL_CLASS =
  'max-h-[calc(100dvh-16rem)] min-h-64 overflow-auto [&_td]:px-2 [&_th]:px-2'
const DAY_LIST_MIN_WIDTH = 'lg:min-w-[44rem] lg:[&_table]:min-w-0'

/** `"YYYY-MM-DD"` → `Date` para `DatePicker` (mismo criterio que `isoDateToDate` de `ServiceFormPage`). */
function isoDateToDate(isoDate: string): Date {
  return new Date(`${isoDate}T00:00:00`)
}

/**
 * ADM-05 "Planificación · día" completa (ASSIGN-010, `05` línea 39): lista
 * de turnos de una fecha, ordenados por hora, agrupados por franja, con
 * dotación y estado. Fecha navegable (anterior/siguiente/selector); polling
 * 30 s solo cuando la fecha es hoy (`02_Decisiones.md` P-005).
 *
 * "Abrir turno" navega a `/admin/turnos/:id` (ADM-06): la ruta ya existe en
 * `src/app/routes/adminRoutes.tsx`, aunque hoy siga siendo el placeholder
 * hasta que ADM-06 se construya en P11.3 -- el encargo pide dejar el enlace
 * a la ruta prevista sin inventar la pantalla.
 *
 * P27.5 (OD-12): suma los filtros del calendario (cliente, sede, empleado y
 * estado), los mismos de la vista de mes y de semana, guardados en la URL.
 * Cliente, sede y estado se resuelven acá sobre los turnos del día; el
 * empleado, con una consulta aparte de sus turnos (`v_shifts_board`).
 * OD-13: «Colorear por estado» pinta el cliente · sede con el color del
 * estado, como el chip del mes. OD-14: las licencias del día se listan abajo.
 */
interface ShiftsDayListProps {
  date: string
  onDateChange: (date: string) => void
}

function ShiftsDayList({ date, onDateChange }: ShiftsDayListProps) {
  const auth = useAuth()
  const isDesktop = useMediaQuery(DESKTOP_QUERY)
  const actor = { roles: auth.roles, capabilities: auth.capabilities }
  const canManage = canManageShiftTime(actor)
  // "Cancelar" exige además `cancel_shifts` (06 sección 7), igual que el servidor.
  const canCancel = canCancelShift(actor)
  const [cancelTarget, setCancelTarget] = useState<ShiftListRow | null>(null)
  // D-06: eliminar un turno es solo de la dirección (OD-22); el diálogo explica si tiene historia.
  const canDelete = canDeleteRecords(auth)
  const [deleteTarget, setDeleteTarget] = useState<ShiftListRow | null>(null)
  const [colorBy, setColorBy] = useColorBy()
  const [filters, setFilters] = useCalendarFilters()
  const { employeeOptions, names: filterNames } =
    useCalendarFilterOptions(filters)

  const isToday = date === todayInBuenosAires()
  const shiftsQuery = useShiftsByDateQuery(date, isToday)
  // AJ2-18: nombres de los asignados y del supervisor (dos consultas por día).
  const peopleQuery = useShiftPeopleByDateQuery(date, isToday)
  const people = peopleQuery.data
  const employeeShiftsQuery = useShiftsBoardRangeQuery(
    date,
    date,
    { employeeId: filters.employeeId },
    filters.employeeId !== 'all',
  )
  const employeeShiftIds = useMemo(
    () =>
      filters.employeeId === 'all'
        ? null
        : new Set((employeeShiftsQuery.data ?? []).map((shift) => shift.id)),
    [filters.employeeId, employeeShiftsQuery.data],
  )
  const dayShifts = useMemo(
    () => filterShiftsOfDay(shiftsQuery.data ?? [], filters, employeeShiftIds),
    [shiftsQuery.data, filters, employeeShiftIds],
  )
  const franjaGroups = useMemo(
    () => groupShiftsByFranja(dayShifts),
    [dayShifts],
  )
  const filtered = hasActiveFilters(filters)

  // OD-14: quiénes están de licencia ese día.
  const leavesQuery = useLeavesInRangeQuery(date, date)
  const leaveEntries = useMemo<LeaveEntry[]>(() => {
    const nameOf = new Map(
      (employeeOptions ?? []).map((employee) => [
        employee.profileId,
        `${employee.firstName} ${employee.lastName}`,
      ]),
    )
    // P27.10b: nombre y motivo; si una persona tiene dos licencias ese día, una sola vez.
    const seen = new Set<string>()
    const entries: LeaveEntry[] = []
    for (const leave of visibleLeaves(leavesQuery.data ?? [], filters)) {
      if (seen.has(leave.employeeId)) continue
      seen.add(leave.employeeId)
      entries.push({
        name: nameOf.get(leave.employeeId) ?? 'Empleado',
        reason: leave.reason?.trim() || null,
      })
    }
    return entries.sort((a, b) => a.name.localeCompare(b.name, 'es'))
  }, [leavesQuery.data, filters, employeeOptions])

  const columns: DataTableColumnDef<ShiftListRow>[] = [
    {
      id: 'time',
      accessorFn: (row) => `${row.startTime}-${row.endTime}`,
      header: 'Horario',
      meta: { card: 'title', width: '6.25rem' },
      cell: ({ row }) => (
        <Link
          to={`/admin/turnos/${row.original.id}`}
          className={`font-semibold text-text hover:text-primary-800 ${
            row.original.openEnded ? '' : 'whitespace-nowrap'
          }`}
        >
          {shiftFranjaKey(row.original)}
        </Link>
      ),
    },
    {
      id: 'client',
      accessorFn: (row) => `${row.clientName} ${row.siteName}`.toLowerCase(),
      header: 'Cliente · sede',
      meta: { card: 'subtitle', width: '16%' },
      cell: ({ row }) => {
        const label = `${row.original.clientName} · ${row.original.siteName}`
        const colors =
          colorBy === 'client'
            ? clientChipColors(row.original.clientCalendarColor)
            : null
        if (colorBy === 'status') {
          // OD-13: el color del estado (el mismo del chip del mes).
          const meta = getStatusMeta({
            domain: 'shift',
            status: row.original.displayStatus as BadgeShiftStatus,
          })
          return (
            <span className="flex min-w-0 items-center gap-1">
              <Badge
                data-testid="status-colored-cell"
                variant={meta.variant}
                title={label}
                className="block max-w-full min-w-0 shrink truncate rounded px-1.5 py-0.5 text-[12px] font-medium"
              >
                <span className="sr-only">{meta.label}: </span>
                {label}
              </Badge>
              {row.original.requiresPhotos && <RequiresPhotosMark />}
            </span>
          )
        }
        return (
          <span className="flex min-w-0 items-center gap-1">
            <span
              className={
                colors
                  ? `flex min-w-0 shrink items-center gap-[5px] overflow-hidden rounded px-1.5 py-0.5 ${row.original.displayStatus === 'cancelled' ? 'line-through opacity-70' : ''}`
                  : 'block min-w-0 truncate'
              }
              style={
                colors
                  ? { background: colors.background, color: colors.color }
                  : undefined
              }
              title={label}
            >
              {colors && <StatusDot status={row.original.displayStatus} />}
              <span className={colors ? 'min-w-0 truncate' : undefined}>
                {label}
              </span>
            </span>
            {row.original.requiresPhotos && <RequiresPhotosMark />}
          </span>
        )
      },
    },
    {
      id: 'staffing',
      accessorFn: (row) => row.assignedCount,
      header: 'Dotación',
      meta: {
        card: 'meta',
        cardLabel: 'Dotación',
        align: 'end',
        width: '5.5rem',
      },
      cell: ({ row }) => {
        const noCheckout = `${row.original.noCheckoutCount} ${NO_CHECKOUT_LABEL.toLowerCase()}`
        return (
          <span
            className="block truncate"
            title={
              row.original.noCheckoutCount > 0
                ? `${row.original.assignedCount}/${row.original.requiredStaff} · ${noCheckout}`
                : undefined
            }
          >
            {row.original.assignedCount}/{row.original.requiredStaff}
            {row.original.noCheckoutCount > 0 && (
              <span className="ml-1 text-warning-800">· {noCheckout}</span>
            )}
          </span>
        )
      },
    },
    {
      id: 'employees',
      accessorFn: (row) =>
        summarizeNames(
          peopleOfShift(people, row.id).employees,
        ).full.toLowerCase() || undefined,
      sortUndefined: 'last',
      header: 'Asignados',
      meta: { card: 'meta', cardLabel: 'Asignados', width: '12%' },
      cell: ({ row }) => {
        const { employees } = peopleOfShift(people, row.original.id)
        if (employees.length === 0) {
          return <span className="text-text-3">—</span>
        }
        const summary = summarizeNames(employees)
        return (
          <span className="block truncate" title={summary.full}>
            {summary.text}
          </span>
        )
      },
    },
    {
      id: 'supervisor',
      accessorFn: (row) =>
        summarizeNames(
          peopleOfShift(people, row.id).supervisors,
        ).full.toLowerCase() || undefined,
      sortUndefined: 'last',
      // P19.11f: «Coordinador» no entra en 12 % de la tabla a 1024 px con el
      // menú abierto y se pegaba con «Estado»: se abrevia con el nombre completo
      // accesible. En tarjeta se sigue viendo «Coordinador» (`cardLabel`).
      header: () => (
        <abbr
          title="Coordinador"
          aria-label="Coordinador"
          className="no-underline"
        >
          Coord.
        </abbr>
      ),
      meta: { card: 'meta', cardLabel: 'Coordinador', width: '12%' },
      cell: ({ row }) => {
        const { supervisors } = peopleOfShift(people, row.original.id)
        if (supervisors.length === 0) {
          return <span className="text-text-3">—</span>
        }
        const summary = summarizeNames(supervisors, 1)
        return (
          <span className="block truncate" title={summary.full}>
            {summary.text}
          </span>
        )
      },
    },
    {
      id: 'status',
      accessorFn: (row) =>
        getStatusMeta({
          domain: 'shift',
          status: row.displayStatus as BadgeShiftStatus,
        }).label,
      header: 'Estado',
      meta: { card: 'meta', cardLabel: 'Estado', width: '6.75rem' },
      cell: ({ row }) => (
        <StatusBadge
          domain="shift"
          status={row.original.displayStatus as BadgeShiftStatus}
        />
      ),
    },
    {
      id: 'actions',
      enableSorting: false,
      enableResizing: false,
      header: 'Acciones',
      meta: { card: 'trailing', width: canDelete ? '8.75rem' : '7.5rem' },
      cell: ({ row }) => {
        const shift = row.original
        // D-07: un turno finalizado también se edita (solo el horario, no la fecha).
        const isEditable =
          shift.status === 'scheduled' ||
          shift.status === 'assigned' ||
          shift.status === 'completed'
        const isCancellable = isShiftCancellable(shift.status)
        if (isDesktop) {
          // Solo ícono (con nombre accesible y título): ocupa 3 × 34 px.
          return (
            <div className="flex items-center gap-1">
              <Button asChild variant="ghost" size="icon">
                <Link
                  to={`/admin/turnos/${shift.id}`}
                  aria-label="Ver"
                  title="Ver"
                >
                  <Eye />
                </Link>
              </Button>
              {canManage && isEditable && (
                <Button asChild variant="ghost" size="icon">
                  <Link
                    to={`/admin/turnos/${shift.id}/editar`}
                    aria-label="Editar"
                    title="Editar"
                  >
                    <Pencil />
                  </Link>
                </Button>
              )}
              {canManage && isCancellable && canCancel && (
                <IconButton
                  icon={Ban}
                  aria-label="Cancelar"
                  title="Cancelar"
                  onClick={() => setCancelTarget(shift)}
                />
              )}
              {canDelete && (
                <IconButton
                  icon={Trash2}
                  aria-label="Eliminar"
                  title="Eliminar turno"
                  className="text-danger"
                  onClick={() => setDeleteTarget(shift)}
                />
              )}
            </div>
          )
        }
        return (
          <div className="flex items-center gap-2">
            <Button asChild variant="ghost" size="sm">
              <Link to={`/admin/turnos/${shift.id}`}>Ver</Link>
            </Button>
            {canManage && isEditable && (
              <Button asChild variant="ghost" size="sm">
                <Link to={`/admin/turnos/${shift.id}/editar`}>Editar</Link>
              </Button>
            )}
            {canManage && isCancellable && canCancel && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCancelTarget(shift)}
              >
                Cancelar
              </Button>
            )}
            {canDelete && (
              <Button
                variant="ghost"
                size="sm"
                className="text-danger"
                onClick={() => setDeleteTarget(shift)}
              >
                Eliminar
              </Button>
            )}
          </div>
        )
      },
    },
  ]

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <IconButton
            icon={ChevronLeft}
            aria-label="Día anterior"
            onClick={() => onDateChange(addDaysToIsoDate(date, -1))}
          />
          <DatePicker
            aria-label="Elegir fecha"
            value={isoDateToDate(date)}
            onValueChange={(next) =>
              next && onDateChange(localDateToIsoDate(next))
            }
            className="w-56"
          />
          <IconButton
            icon={ChevronRight}
            aria-label="Día siguiente"
            onClick={() => onDateChange(addDaysToIsoDate(date, 1))}
          />
          {!isToday && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => onDateChange(todayInBuenosAires())}
            >
              Hoy
            </Button>
          )}
          {isToday && shiftsQuery.dataUpdatedAt > 0 && (
            <UpdatedAgo dataUpdatedAt={shiftsQuery.dataUpdatedAt} />
          )}
        </div>
      </div>

      <CalendarFiltersBar
        filters={filters}
        onChange={setFilters}
        trailing={
          <>
            <ColorByToggle value={colorBy} onValueChange={setColorBy} />
            <CalendarPrintButton
              title={`Calendario · ${formatDateOnly(date)}`}
              filterLines={describeCalendarFilters(filters, filterNames)}
            >
              <DayPrint
                shifts={dayShifts}
                employeesOfShift={(shiftId) =>
                  peopleOfShift(people, shiftId).employees
                }
                supervisorsOfShift={(shiftId) =>
                  peopleOfShift(people, shiftId).supervisors
                }
                leaveEntries={leaveEntries}
                colorBy={colorBy}
              />
            </CalendarPrintButton>
          </>
        }
      />

      <p className="text-[12.5px] text-text-3 capitalize">
        {formatDateOnly(date)}
      </p>

      {shiftsQuery.isLoading || franjaGroups.length === 0 ? (
        <DataTable
          caption={`Turnos del ${formatDateOnly(date)}`}
          resizableColumns
          persistKey="tabla:calendario-dia"
          columns={columns}
          data={[]}
          getRowId={(row) => row.id}
          fixedLayout
          isLoading={shiftsQuery.isLoading}
          emptyState={{
            icon: CalendarClock,
            title: filtered
              ? 'No hay turnos con estos filtros'
              : 'No hay turnos para este día',
            description: filtered
              ? 'Probá con otros filtros para este día.'
              : canManage
                ? 'Generá el mes desde "Generar turnos del mes" o creá uno puntual con "Nuevo turno".'
                : undefined,
          }}
        />
      ) : (
        // AJ4-02: con poco ancho (1024 px con el menú abierto) las franjas se
        // desplazan de costado todas juntas, así las columnas siguen alineadas.
        <div
          data-testid="day-list-scroll"
          className={isDesktop ? DAY_LIST_SCROLL_CLASS : 'overflow-x-auto'}
        >
          <div
            className={`flex flex-col gap-4 ${DAY_LIST_MIN_WIDTH}`}
            data-testid="day-list-content"
          >
            {franjaGroups.map((group) => (
              <div key={group.franja} className="flex flex-col gap-2">
                <h3 className="text-[12.5px] font-semibold text-text-3">
                  Franja {group.franja}
                </h3>
                <DataTable
                  caption={`Turnos de la franja ${group.franja} del ${formatDateOnly(date)}`}
                  resizableColumns
                  persistKey="tabla:calendario-dia"
                  columns={columns}
                  data={group.shifts}
                  getRowId={(row) => row.id}
                  fixedLayout
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {leaveEntries.length > 0 && (
        <section
          aria-label="De licencia"
          data-testid="day-leaves"
          className="rounded-lg border border-dashed border-border-strong bg-secondary/40 px-3 py-2"
        >
          <h3 className="text-[12.5px] font-semibold text-text-3">
            De licencia ({leaveEntries.length})
          </h3>
          <p className="text-[13px] text-text-2">
            {leaveEntries.map(leaveEntryText).join(', ')}
          </p>
        </section>
      )}

      {colorBy === 'client' && <StatusDotLegend />}

      {deleteTarget && (
        <OwnerDeleteDialog
          kind="shift"
          id={deleteTarget.id}
          open
          onOpenChange={(open) => {
            if (!open) {
              setDeleteTarget(null)
            }
          }}
          onDeleted={() => setDeleteTarget(null)}
        />
      )}

      {cancelTarget && (
        <CancelShiftDialog
          shiftId={cancelTarget.id}
          shiftDate={cancelTarget.shiftDate}
          open={cancelTarget != null}
          onOpenChange={(open) => {
            if (!open) {
              setCancelTarget(null)
            }
          }}
        />
      )}
    </div>
  )
}

export { ShiftsDayList }
