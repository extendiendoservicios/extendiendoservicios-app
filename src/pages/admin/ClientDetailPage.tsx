import { formatTaxId } from '@/lib/taxId'
import { useState } from 'react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router'
import { Building2, Pencil, Plus, RefreshCw, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Avatar } from '@/components/Avatar'
import { clientPhotoUrl } from '@/api/photos'
import { EmptyState } from '@/components/EmptyState'
import { StatusBadge } from '@/components/status'
import {
  useClientDetailQuery,
  useClientSitesQuery,
} from '@/features/clients/queries'
import { getClientColor } from '@/features/planning/clientColors'
import { BankDetailsCard } from '@/features/bank/components/BankDetailsCard'
import { useClientBankDetailsQuery } from '@/features/bank/queries'
import { ClientServiceSummaryTab } from '@/features/clients/components/ClientServiceSummaryTab'
import { ClientCalendarioTab } from '@/features/clients/components/ClientCalendarioTab'
import { canManageAssignments } from '@/features/planning/permissions'
import { canManageShiftTime } from '@/features/shifts/permissions'
import { ClientContactsPanel } from '@/features/clients/components/ClientContactsPanel'
import { PreferredSupervisorsBlock } from '@/features/supervisions/components/PreferredSupervisorsBlock'
import { OwnerDeleteDialog } from '@/features/ownerDelete/components/OwnerDeleteDialog'
import { canDeleteRecords } from '@/features/ownerDelete/matching'
import { useAuth } from '@/features/auth/AuthProvider'
import { ChangeClientStatusDialog } from '@/features/clients/components/ChangeClientStatusDialog'
import { ClientTemplateSummary } from '@/features/checklists/components/ClientTemplateSummary'
import {
  NewServiceButton,
  ServiceList,
} from '@/features/services/components/ServiceList'

const TABS = [
  'calendario',
  'sedes',
  'contactos',
  'servicios',
  'tareas',
  'resumen',
] as const
type ClientDetailTab = (typeof TABS)[number]

function isClientDetailTab(value: string | null): value is ClientDetailTab {
  return TABS.includes(value as ClientDetailTab)
}

/**
 * ADM-21 "Cliente · detalle" (CLIENT-004, `05` línea 75): cabecera con
 * estado y pestañas Calendario (P34.1, la que se abre sin `?pestana=`), Sedes (`?pestana=sedes`), Contactos, Servicios y Tareas (enlace a ADM-26),
 * más el bloque «Coordinadores preferenciales» (P24.3, CJ-03).
 *
 * El alta y el detalle de sede (ADM-22, ADM-23) son de SITE-001 a SITE-003
 * (P08.4, `src/pages/admin/SiteDetailPage.tsx`/`SiteFormPage.tsx`): la
 * pestaña Sedes solo lista y enlaza a esas rutas. La pestaña Servicios
 * (SERVICE-003, P10.2) es de `ServiceList`/`NewServiceButton`
 * (`src/features/services/components/ServiceList.tsx`); el botón "Nuevo
 * servicio" pasa `?cliente=` a ADM-25 (decisión propia, no documentada en
 * `05` sección 5 — ver el reporte del encargo).
 */
export default function ClientDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [searchParams, setSearchParams] = useSearchParams()
  const [isChangeStatusOpen, setChangeStatusOpen] = useState(false)
  const [isDeleteOpen, setDeleteOpen] = useState(false)
  const navigate = useNavigate()
  const auth = useAuth()
  const actor = { roles: auth.roles, capabilities: auth.capabilities }
  // D-02: edita quien edita el calendario del empleado; el resto lo ve en lectura.
  const canEditCalendar =
    canManageAssignments(actor) && canManageShiftTime(actor)

  const activeTab = isClientDetailTab(searchParams.get('pestana'))
    ? (searchParams.get('pestana') as ClientDetailTab)
    : 'calendario'

  function handleTabChange(value: string) {
    const next = new URLSearchParams(searchParams)
    // El mes y los filtros del calendario solo valen para esa pestaña (D-01).
    next.delete('mes')
    next.delete('sede')
    next.delete('empleado')
    if (value === 'calendario') {
      next.delete('pestana')
    } else {
      next.set('pestana', value)
    }
    setSearchParams(next, { replace: true })
  }

  const clientQuery = useClientDetailQuery(id)
  const sitesQuery = useClientSitesQuery(activeTab === 'sedes' ? id : undefined)
  const bankQuery = useClientBankDetailsQuery(id)

  if (!id) {
    return null
  }

  if (clientQuery.isLoading) {
    return (
      <div className="flex flex-col gap-3">
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-40" />
      </div>
    )
  }

  const client = clientQuery.data
  if (!client) {
    return (
      <EmptyState
        icon={Building2}
        title="No encontramos este cliente"
        description="Puede que se haya movido o que el enlace esté roto."
      />
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-start justify-between gap-3 rounded-lg border border-border bg-surface p-5">
        <div className="flex min-w-0 items-start gap-4">
          <Avatar
            id={client.id}
            name={client.tradeName ?? client.legalName}
            src={client.photoPath ? clientPhotoUrl(client.photoPath) : null}
            size="lg"
          />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-[16px] font-semibold text-text">
                {client.tradeName ?? client.legalName}
              </h2>
              <StatusBadge domain="client" status={client.status} />
            </div>
            {client.tradeName && (
              <p className="text-[12px] text-text-3">{client.legalName}</p>
            )}
            <dl className="mt-2 grid grid-cols-1 gap-x-6 gap-y-1 text-[12px] text-text-2 sm:grid-cols-2">
              <div>
                <dt className="inline font-semibold">CUIT: </dt>
                <dd className="inline">{formatTaxId(client.cuit) ?? '—'}</dd>
              </div>
              <div>
                <dt className="inline font-semibold">
                  Dirección administrativa:{' '}
                </dt>
                <dd className="inline">{client.adminAddress ?? '—'}</dd>
              </div>
              {getClientColor(client.calendarColor) && (
                <div>
                  <dt className="inline font-semibold">
                    Color en el calendario:{' '}
                  </dt>
                  <dd className="inline-flex items-center gap-1.5">
                    <span
                      aria-hidden="true"
                      className="inline-block size-2.5 rounded-full"
                      style={{
                        background: getClientColor(client.calendarColor)?.hex,
                      }}
                    />
                    {getClientColor(client.calendarColor)?.name}
                  </dd>
                </div>
              )}
            </dl>
            {client.notes && (
              <p className="mt-2 text-[12px] text-text-3">{client.notes}</p>
            )}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
          <Button
            variant="ghost"
            size="sm"
            icon={RefreshCw}
            onClick={() => setChangeStatusOpen(true)}
          >
            Cambiar estado
          </Button>
          <Button asChild size="sm" icon={Pencil}>
            <Link to={`/admin/clientes/${client.id}/editar`}>Editar</Link>
          </Button>
          {canDeleteRecords(auth) && (
            <Button
              variant="ghost"
              size="sm"
              icon={Trash2}
              className="text-danger"
              onClick={() => setDeleteOpen(true)}
            >
              Eliminar
            </Button>
          )}
        </div>
      </div>

      <BankDetailsCard
        details={bankQuery.data}
        isLoading={bankQuery.isLoading}
      />

      <PreferredSupervisorsBlock clientId={client.id} />

      <Tabs value={activeTab} onValueChange={handleTabChange}>
        <TabsList>
          <TabsTrigger value="calendario">Calendario</TabsTrigger>
          <TabsTrigger value="sedes">Sedes</TabsTrigger>
          <TabsTrigger value="contactos">Contactos</TabsTrigger>
          <TabsTrigger value="servicios">Servicios</TabsTrigger>
          <TabsTrigger value="tareas">Tareas</TabsTrigger>
          <TabsTrigger value="resumen">Resumen de servicios</TabsTrigger>
        </TabsList>

        <TabsContent value="calendario" className="pt-3">
          <ClientCalendarioTab
            clientId={client.id}
            clientName={client.tradeName ?? client.legalName}
            canEdit={canEditCalendar}
          />
        </TabsContent>

        <TabsContent value="sedes" className="pt-3">
          <div className="flex flex-col gap-3">
            <div className="flex justify-end">
              <Button asChild size="sm" icon={Plus}>
                <Link to={`/admin/sedes/nueva?cliente=${client.id}`}>
                  Nueva sede
                </Link>
              </Button>
            </div>
            {sitesQuery.isLoading ? (
              <Skeleton className="h-24" />
            ) : (sitesQuery.data ?? []).length === 0 ? (
              <EmptyState
                icon={Building2}
                title="Todavía no hay sedes cargadas"
                description='Agregá la primera con "Nueva sede".'
              />
            ) : (
              <ul className="flex flex-col gap-2">
                {(sitesQuery.data ?? []).map((site) => (
                  <li key={site.id}>
                    <Link
                      to={`/admin/sedes/${site.id}`}
                      className="flex items-center justify-between gap-3 rounded-lg border border-border bg-surface p-[14px] hover:border-primary"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-text">{site.name}</p>
                        <p className="truncate text-[11px] text-text-3">
                          {site.address}
                          {site.city ? `, ${site.city}` : ''}
                        </p>
                      </div>
                      <StatusBadge domain="site" status={site.status} />
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </TabsContent>

        <TabsContent value="contactos" className="pt-3">
          <ClientContactsPanel clientId={client.id} />
        </TabsContent>

        <TabsContent value="servicios" className="pt-3">
          <div className="flex flex-col gap-3">
            <div className="flex justify-end">
              <NewServiceButton clientId={client.id} />
            </div>
            <ServiceList clientId={client.id} />
          </div>
        </TabsContent>

        <TabsContent value="tareas" className="pt-3">
          <ClientTemplateSummary clientId={client.id} />
        </TabsContent>

        <TabsContent value="resumen" className="pt-3">
          <ClientServiceSummaryTab
            clientId={client.id}
            clientName={client.tradeName ?? client.legalName}
            cuit={client.cuit}
          />
        </TabsContent>
      </Tabs>

      <ChangeClientStatusDialog
        client={client}
        open={isChangeStatusOpen}
        onOpenChange={setChangeStatusOpen}
      />
      {canDeleteRecords(auth) && isDeleteOpen && (
        <OwnerDeleteDialog
          kind="client"
          id={client.id}
          open={isDeleteOpen}
          onOpenChange={setDeleteOpen}
          onDeleted={() => void navigate('/admin/clientes', { replace: true })}
        />
      )}
    </div>
  )
}
