import { formatTaxId } from '@/lib/taxId'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { KeyRound, LogOut, Pencil, Trash2, User, UserX } from 'lucide-react'
import { useSearchParamState } from '@/hooks/useSearchParamState'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar } from '@/components/Avatar'
import { EmptyState } from '@/components/EmptyState'
import { StatusBadge } from '@/components/status'
import { avatarUrl } from '@/lib/avatarUrl'
import { formatCalendarDate } from '@/lib/format'
import { AccessBlock } from '@/features/users/components/AccessBlock'
import { canActOnUser, canViewCredentials } from '@/features/users/permissions'
import { canManageAssignments } from '@/features/planning/permissions'
import { canManageShiftTime } from '@/features/shifts/permissions'
import { useAuth } from '@/features/auth/AuthProvider'
import { OwnerDeleteDialog } from '@/features/ownerDelete/components/OwnerDeleteDialog'
import { canDeleteRecords } from '@/features/ownerDelete/matching'
import { BankDetailsCard } from '@/features/bank/components/BankDetailsCard'
import { useEmployeeBankDetailsQuery } from '@/features/bank/queries'
import { ROLE_LABELS } from '@/features/auth/session'
import { EmployeeAttendanceHistoryTab } from '@/features/attendance/components/EmployeeAttendanceHistoryTab'
import {
  ResetEmployeePasswordDialog,
  SignOutEmployeeDialog,
  TerminateEmployeeDialog,
} from '@/features/employees/components/EmployeeAccountDialogs'
import { EmployeeAvailabilityTab } from '@/features/employees/components/EmployeeAvailabilityTab'
import { EmployeeCalendarioTab } from '@/features/employees/components/EmployeeCalendarioTab'
import { EmployeeClientPermissionsTab } from '@/features/employees/components/EmployeeClientPermissionsTab'
import {
  personSignerLabel,
  printRoleLabels,
} from '@/features/attendance/detailSheet'
import { EmployeeLeavesTab } from '@/features/employees/components/EmployeeLeavesTab'
import { EmployeeRatingsTab } from '@/features/employees/components/EmployeeRatingsTab'
import { EmployeeUpcomingShiftsTab } from '@/features/employees/components/EmployeeUpcomingShiftsTab'
import { EmployeeRolesDialog } from '@/features/employees/components/EmployeeRolesDialog'
import { canEditEmployee } from '@/features/employees/permissions'
import {
  useEmployeeDetailQuery,
  useEmployeeRatingsSummaryQuery,
} from '@/features/employees/queries'
import { WeekBoardPanel } from '@/features/employees/components/WeekBoard'
import { RatingSummary } from '@/features/employees/components/RatingSummary'
import { SupervisorPrioritiesTab } from '@/features/supervisions/components/SupervisorPrioritiesTab'
import { canManageSupervisions } from '@/features/supervisions/permissions'
import { PersonWithdrawalsTab } from '@/features/stock/components/PersonWithdrawalsTab'
import { canViewPersonWithdrawals } from '@/features/stock/permissions'
import { SupervisorWorkdaysTab } from '@/features/workdays/components/SupervisorWorkdaysTab'

const TABS = [
  'datos',
  'calendario',
  'habilitaciones',
  'disponibilidad',
  'licencias',
  'proximos-turnos',
  'asistencia',
  'calificaciones',
  'preferenciales',
  'jornadas',
  'retiros',
] as const
type EmployeeDetailTab = (typeof TABS)[number]

/** OH-04: «cronograma» era el nombre de la pestaña; los enlaces guardados siguen andando. */
function normalizeTab(value: string | null): string | null {
  return value === 'cronograma' ? 'calendario' : value
}

function isEmployeeDetailTab(value: string | null): value is EmployeeDetailTab {
  return TABS.includes(value as EmployeeDetailTab)
}

/**
 * ADM-17 "Empleado · ficha" (`05` línea 66): cabecera (foto, nombre,
 * legajo, roles, estado efectivo) y las siete pestañas, más «Calendario» (P27.4, OD-01, OH-04) después de «Datos» (más dos para quien
 * tiene el rol coordinador, P24.3: «Clientes y sedes preferenciales» y
 * «Jornadas», y «Retiros» de insumos para dueño y administradores, P25.3). Datos, Habilitaciones
 * (EMP-006), Disponibilidad (EMP-007) y Licencias (EMP-008) están completas;
 * Próximos turnos (EMP-009, conectada en AJ3-04) lista los turnos con
 * asignación vigente de los próximos 30 días (`EmployeeUpcomingShiftsTab`).
 * Asistencia (ADM-12, ATT-013, P14.3) y Calificaciones
 * recibidas (SUP-012, `05` línea 66: "lista, solo admin") ya están
 * completas: `EmployeeAttendanceHistoryTab`/`EmployeeRatingsTab`
 * (`src/features/attendance/`, `src/features/employees/components/`).
 */
export default function EmployeeDetailPage() {
  const { id } = useParams<{ id: string }>()
  const auth = useAuth()
  const navigate = useNavigate()
  const actor = useMemo(
    () => ({ roles: auth.roles, capabilities: auth.capabilities }),
    [auth.roles, auth.capabilities],
  )
  const [searchParams, setSearchParams] = useSearchParams()
  const [openDialog, setOpenDialog] = useState<
    'reset-password' | 'sign-out' | 'terminate' | 'roles' | 'delete' | null
  >(null)

  const requestedTab = normalizeTab(searchParams.get('pestana'))
  const activeTab = isEmployeeDetailTab(requestedTab) ? requestedTab : 'datos'

  function handleTabChange(value: string) {
    const next = new URLSearchParams(searchParams)
    // El mes del calendario solo vale para esa pestaña.
    next.delete('mes')
    if (value === 'datos') {
      next.delete('pestana')
    } else {
      next.set('pestana', value)
    }
    setSearchParams(next, { replace: true })
  }

  // OH-03: el mes del calendario vive en la dirección (`?mes=`); sin valor, el mes actual.
  const [monthParam, setMonthParam] = useSearchParamState('mes', '')

  const employeeQuery = useEmployeeDetailQuery(id)
  const ratingsQuery = useEmployeeRatingsSummaryQuery()

  if (!id) {
    return null
  }

  if (employeeQuery.isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  const employee = employeeQuery.data
  if (!employee) {
    return (
      <EmptyState
        icon={User}
        title="No encontramos a esta persona"
        description="Puede que se haya movido o que el enlace esté roto."
      />
    )
  }

  const isTerminated = employee.effectiveStatus === 'terminated'
  const canEdit = canEditEmployee(actor)
  // Calendario editable y cronograma semanal (OH-05, OH-07): quien administra turnos y horarios.
  const canEditCalendar =
    canManageAssignments(actor) && canManageShiftTime(actor)
  // CR-19: baja, cambio de roles, contraseña y cierre de sesiones sobre un
  // dueño o administrador solo los hace el dueño (`canActOnUser` ya lo cubre).
  const canManageAccount = canActOnUser(actor, employee.roles)
  const isSupervisor = employee.roles.includes('supervisor')
  const canViewWithdrawals = canViewPersonWithdrawals(actor)
  const showAccess = canViewCredentials(actor, employee.roles)
  // D-05b: nadie se elimina a sí mismo y la administración no elimina a la dirección.
  const canDeleteHere =
    canDeleteRecords(auth) &&
    employee.profileId !== auth.userId &&
    (auth.roles.includes('owner') || !employee.roles.includes('owner'))
  // Las pestañas de coordinador no existen para el resto: un enlace viejo vuelve a «Datos».
  const visibleTab: EmployeeDetailTab =
    !isSupervisor &&
    (activeTab === 'preferenciales' || activeTab === 'jornadas')
      ? 'datos'
      : activeTab === 'retiros' && !canViewWithdrawals
        ? 'datos'
        : activeTab

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3 rounded-lg border border-border bg-surface p-5">
        <div
          className={`flex min-w-0 flex-col gap-3 ${
            canEditCalendar ? 'w-full lg:w-auto lg:flex-1' : ''
          }`}
        >
          <div className="flex min-w-0 items-center gap-4">
            <Avatar
              id={employee.profileId}
              name={`${employee.firstName} ${employee.lastName}`}
              src={employee.avatarPath ? avatarUrl(employee.avatarPath) : null}
              size="lg"
            />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-[16px] font-semibold text-text">
                  {employee.firstName} {employee.lastName}
                </h2>
                <StatusBadge
                  domain="employee"
                  status={employee.effectiveStatus}
                />
              </div>
              <p className="text-[12px] text-text-3">
                Legajo {employee.employeeNumber}
                {employee.roles.length > 0
                  ? ` · ${employee.roles.map((role) => ROLE_LABELS[role]).join(', ')}`
                  : ''}
              </p>
              {/* AJ-05: promedio de calificaciones en una tercera línea. */}
              <div className="mt-1">
                <RatingSummary
                  summary={ratingsQuery.data?.get(employee.profileId)}
                />
              </div>
            </div>
          </div>
        </div>
        {/* P26.2b: a todo el ancho en celular y tablet; en escritorio, en la columna de la derecha. */}
        <div className="flex w-full min-w-0 flex-col gap-3 lg:w-[30rem]">
          <div className="flex min-w-0 flex-wrap gap-2 lg:justify-end">
            {canManageAccount && !isTerminated && (
              <>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={KeyRound}
                  onClick={() => setOpenDialog('reset-password')}
                >
                  Cambiar contraseña
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={LogOut}
                  onClick={() => setOpenDialog('sign-out')}
                >
                  Cerrar sesiones
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  icon={UserX}
                  onClick={() => setOpenDialog('terminate')}
                >
                  Dar de baja
                </Button>
              </>
            )}
            {canEdit && (
              <Button asChild size="sm" icon={Pencil}>
                <Link to={`/admin/empleados/${employee.profileId}/editar`}>
                  Editar
                </Link>
              </Button>
            )}
            {canDeleteHere && (
              <Button
                variant="ghost"
                size="sm"
                icon={Trash2}
                className="text-danger"
                onClick={() => setOpenDialog('delete')}
              >
                Eliminar
              </Button>
            )}
          </div>
          {showAccess && (
            <AccessBlock
              key={employee.profileId}
              person={employee}
              showChangePassword={false}
              className="border-t border-border pt-2"
            />
          )}
        </div>
        {/* OH-07 / DEF-P30-02: el cronograma semanal ocupa todo el ancho de la cabecera, debajo de los datos y los botones, para que entren los 7 días desde 1024 px. */}
        {canEditCalendar && (
          <div className="w-full min-w-0 basis-full">
            <WeekBoardPanel profileId={employee.profileId} canEdit />
          </div>
        )}
      </div>

      <Tabs value={visibleTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="datos">Datos</TabsTrigger>
          <TabsTrigger value="calendario">Calendario</TabsTrigger>
          <TabsTrigger value="habilitaciones">Habilitaciones</TabsTrigger>
          <TabsTrigger value="disponibilidad">Disponibilidad</TabsTrigger>
          <TabsTrigger value="licencias">Licencias</TabsTrigger>
          <TabsTrigger value="proximos-turnos">Próximos turnos</TabsTrigger>
          <TabsTrigger value="asistencia">Asistencia</TabsTrigger>
          <TabsTrigger value="calificaciones">Calificaciones</TabsTrigger>
          {canViewWithdrawals && (
            <TabsTrigger value="retiros">Retiros</TabsTrigger>
          )}
          {isSupervisor && (
            <>
              <TabsTrigger value="preferenciales">
                Clientes y sedes preferenciales
              </TabsTrigger>
              <TabsTrigger value="jornadas">Jornadas</TabsTrigger>
            </>
          )}
        </TabsList>

        <TabsContent value="datos" className="flex flex-col gap-4 pt-3">
          <EmployeeDataTab
            employee={employee}
            canEditRoles={canManageAccount}
            onEditRoles={() => setOpenDialog('roles')}
          />
        </TabsContent>

        <TabsContent value="calendario" className="pt-3">
          <EmployeeCalendarioTab
            profileId={employee.profileId}
            monthParam={monthParam || null}
            onMonthChange={(value) => setMonthParam(value)}
            canEdit={canEditCalendar}
            person={{
              employeeNumber: employee.employeeNumber,
              name: `${employee.firstName} ${employee.lastName}`,
            }}
          />
        </TabsContent>

        <TabsContent value="habilitaciones" className="pt-3">
          <EmployeeClientPermissionsTab
            profileId={employee.profileId}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="disponibilidad" className="pt-3">
          <EmployeeAvailabilityTab
            profileId={employee.profileId}
            canEdit={canEdit}
          />
        </TabsContent>

        <TabsContent value="licencias" className="pt-3">
          <EmployeeLeavesTab
            profileId={employee.profileId}
            canEdit={canEdit}
            person={{
              name: `${employee.firstName} ${employee.lastName}`,
              dni: employee.dni,
              employeeNumber: employee.employeeNumber,
              roleLabels: printRoleLabels(employee.roles),
              signerLabel: personSignerLabel(printRoleLabels(employee.roles)),
            }}
          />
        </TabsContent>

        <TabsContent value="proximos-turnos" className="pt-3">
          <EmployeeUpcomingShiftsTab profileId={employee.profileId} />
        </TabsContent>

        <TabsContent value="asistencia" className="pt-3">
          <EmployeeAttendanceHistoryTab
            profileId={employee.profileId}
            person={{
              name: `${employee.firstName} ${employee.lastName}`,
              dni: employee.dni,
              employeeNumber: employee.employeeNumber,
              roles: employee.roles,
            }}
          />
        </TabsContent>

        <TabsContent value="calificaciones" className="pt-3">
          <EmployeeRatingsTab profileId={employee.profileId} />
        </TabsContent>

        {canViewWithdrawals && (
          <TabsContent value="retiros" className="pt-3">
            <PersonWithdrawalsTab
              profileId={employee.profileId}
              name={`${employee.firstName} ${employee.lastName}`}
            />
          </TabsContent>
        )}

        {isSupervisor && (
          <>
            <TabsContent value="preferenciales" className="pt-3">
              <SupervisorPrioritiesTab
                profileId={employee.profileId}
                canEdit={canManageSupervisions(actor)}
              />
            </TabsContent>

            <TabsContent value="jornadas" className="pt-3">
              <SupervisorWorkdaysTab
                profileId={employee.profileId}
                name={`${employee.firstName} ${employee.lastName}`}
              />
            </TabsContent>
          </>
        )}
      </Tabs>

      <ResetEmployeePasswordDialog
        employee={employee}
        open={openDialog === 'reset-password'}
        onOpenChange={(open) => setOpenDialog(open ? 'reset-password' : null)}
      />
      <SignOutEmployeeDialog
        employee={employee}
        open={openDialog === 'sign-out'}
        onOpenChange={(open) => setOpenDialog(open ? 'sign-out' : null)}
      />
      <TerminateEmployeeDialog
        employee={employee}
        updatedBy={auth.userId as string}
        open={openDialog === 'terminate'}
        onOpenChange={(open) => setOpenDialog(open ? 'terminate' : null)}
      />
      <EmployeeRolesDialog
        employee={employee}
        open={openDialog === 'roles'}
        onOpenChange={(open) => setOpenDialog(open ? 'roles' : null)}
      />
      {canDeleteRecords(auth) && openDialog === 'delete' && (
        <OwnerDeleteDialog
          kind="employee"
          id={employee.profileId}
          open={openDialog === 'delete'}
          onOpenChange={(open) => setOpenDialog(open ? 'delete' : null)}
          onDeleted={() => void navigate('/admin/empleados', { replace: true })}
        />
      )}
    </div>
  )
}

function LabeledValue({
  label,
  value,
}: {
  label: string
  value: string | null | undefined
}) {
  // Regla común (encargos anteriores): en líneas con datos opcionales, se
  // omite la fila entera si el valor falta, sin dejar un "—" suelto.
  if (!value) {
    return null
  }
  return (
    <div>
      <dt className="text-[10px] font-semibold tracking-wide text-text-3 uppercase">
        {label}
      </dt>
      <dd className="text-[12.5px] text-text">{value}</dd>
    </div>
  )
}

function EmployeeDataTab({
  employee,
  canEditRoles,
  onEditRoles,
}: {
  employee: NonNullable<ReturnType<typeof useEmployeeDetailQuery>['data']>
  canEditRoles: boolean
  onEditRoles: () => void
}) {
  const bankQuery = useEmployeeBankDetailsQuery(employee.profileId)
  return (
    <div className="flex flex-col gap-4">
      <section className="rounded-lg border border-border bg-surface p-5">
        <h3 className="mb-3 text-[13px] font-semibold text-text">
          Datos personales
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          <LabeledValue label="DNI" value={employee.dni} />
          <LabeledValue label="CUIL" value={formatTaxId(employee.cuil)} />
          <LabeledValue label="Teléfono" value={employee.phone} />
          <LabeledValue label="Domicilio" value={employee.address} />
          <LabeledValue
            label="Fecha de nacimiento"
            value={
              employee.birthDate ? formatCalendarDate(employee.birthDate) : null
            }
          />
        </dl>
      </section>

      <section className="rounded-lg border border-border bg-surface p-5">
        <h3 className="mb-3 text-[13px] font-semibold text-text">
          Datos laborales
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          <LabeledValue
            label="Legajo"
            value={String(employee.employeeNumber)}
          />
          <LabeledValue
            label="Fecha de ingreso"
            value={
              employee.hireDate ? formatCalendarDate(employee.hireDate) : null
            }
          />
          <LabeledValue
            label="Fecha de baja"
            value={
              employee.terminatedAt
                ? formatCalendarDate(employee.terminatedAt)
                : null
            }
          />
        </dl>
        {employee.notes && (
          <p className="mt-3 text-[12px] text-text-2">{employee.notes}</p>
        )}
      </section>

      <BankDetailsCard
        details={bankQuery.data}
        isLoading={bankQuery.isLoading}
      />

      <section className="rounded-lg border border-border bg-surface p-5">
        <h3 className="mb-3 text-[13px] font-semibold text-text">
          Contacto de emergencia
        </h3>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          <LabeledValue label="Nombre" value={employee.emergencyContactName} />
          <LabeledValue
            label="Teléfono"
            value={employee.emergencyContactPhone}
          />
          <LabeledValue
            label="Vínculo"
            value={employee.emergencyContactRelationship}
          />
        </dl>
        {!employee.emergencyContactName &&
          !employee.emergencyContactPhone &&
          !employee.emergencyContactRelationship && (
            <p className="text-[12px] text-text-3">
              Todavía no se cargó un contacto de emergencia.
            </p>
          )}
      </section>

      <section className="rounded-lg border border-border bg-surface p-5">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h3 className="text-[13px] font-semibold text-text">
            Usuario y roles
          </h3>
          {canEditRoles && (
            <Button variant="ghost" size="sm" onClick={onEditRoles}>
              Editar roles
            </Button>
          )}
        </div>
        <dl className="grid grid-cols-1 gap-x-6 gap-y-3 sm:grid-cols-3">
          <div>
            <dt className="text-[10px] font-semibold tracking-wide text-text-3 uppercase">
              Roles
            </dt>
            <dd className="text-[12.5px] text-text">
              {employee.roles.length > 0
                ? employee.roles.map((role) => ROLE_LABELS[role]).join(', ')
                : 'Sin rol asignado'}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold tracking-wide text-text-3 uppercase">
              Acceso
            </dt>
            <dd>
              <StatusBadge
                domain="user"
                status={employee.isActiveAccount ? 'activo' : 'desactivado'}
              />
            </dd>
          </div>
          <LabeledValue
            label="Email de contacto"
            value={employee.contactEmail}
          />
        </dl>
      </section>
    </div>
  )
}
