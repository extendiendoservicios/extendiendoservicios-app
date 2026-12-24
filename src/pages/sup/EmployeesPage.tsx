import { Link, useSearchParams } from 'react-router'
import { ChevronRight, Search } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { Avatar } from '@/components/Avatar'
import { avatarUrl } from '@/lib/avatarUrl'
import { useCoordinatorEmployeesQuery } from '@/api/coordinatorEmployees'
import { filterCoordinatorEmployees } from '@/features/supervisions/coordinatorEmployeesFilter'

/**
 * SUP-12 · Empleados (P45.5, OT-05, D-21): los empleados y coordinadores
 * activos, con foto, nombre y legajo, por legajo y con buscador. Al tocar uno
 * se abre su calendario. La búsqueda vive en la dirección (`?q=`), así al
 * volver del calendario el listado queda filtrado como estaba.
 */
export default function SupervisorEmployeesPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const q = searchParams.get('q') ?? ''
  const query = useCoordinatorEmployeesQuery()
  const rows = filterCoordinatorEmployees(query.data ?? [], q)

  function changeQuery(value: string) {
    setSearchParams(value ? { q: value } : {}, { replace: true })
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="relative">
        <Search
          aria-hidden="true"
          className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-text-3"
        />
        <Input
          type="search"
          value={q}
          onChange={(event) => changeQuery(event.target.value)}
          placeholder="Buscar por nombre o legajo"
          aria-label="Buscar empleado"
          className="min-h-11 pl-9"
        />
      </div>

      {query.isError ? (
        <Alert variant="crit">
          <AlertDescription>
            No pudimos cargar los empleados. Probá de nuevo en un momento.
          </AlertDescription>
        </Alert>
      ) : query.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : rows.length === 0 ? (
        <p className="rounded-xl border border-border bg-surface p-4 text-center text-[13px] text-text-3">
          {q
            ? 'No hay empleados que coincidan con la búsqueda.'
            : 'No hay empleados activos.'}
        </p>
      ) : (
        <ul className="overflow-hidden rounded-xl border border-border bg-surface">
          {rows.map((row) => {
            const name = `${row.firstName} ${row.lastName}`
            return (
              <li
                key={row.profileId}
                className="border-b border-border last:border-b-0"
              >
                <Link
                  to={`/sup/empleados/${row.profileId}`}
                  className="flex min-h-14 items-center gap-3 px-4 py-2.5 outline-none hover:bg-bg focus-visible:ring-3 focus-visible:ring-ring active:bg-bg"
                >
                  <Avatar
                    id={row.profileId}
                    name={name}
                    src={row.avatarPath ? avatarUrl(row.avatarPath) : null}
                  />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="text-[13.5px] font-medium break-words text-text">
                      {name}
                    </span>
                    <span className="text-[12px] text-text-3">
                      Legajo {row.employeeNumber}
                      {row.isCoordinator ? ' · Coordinador' : ''}
                    </span>
                  </span>
                  <ChevronRight
                    aria-hidden="true"
                    className="size-4 shrink-0 text-text-3"
                  />
                </Link>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
