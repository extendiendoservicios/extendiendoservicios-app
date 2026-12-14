import { useState } from 'react'
import { Search, UserX } from 'lucide-react'
import { Alert, AlertDescription } from '@/components/ui/alert'
import { Input } from '@/components/ui/input'
import { RadioGroup } from '@/components/ui/radio-group'
import { EmptyState } from '@/components/EmptyState'
import { OptionCard } from '@/components/OptionCard'
import { filterPeople } from '../logic'
import { useWithdrawalPeopleQuery } from '../queries'

/**
 * «¿Para quién?» con otra persona (D-21): lista con buscador de las personas
 * que el coordinador puede elegir. La base valida que esté activa al guardar.
 */
export function PersonPicker({
  personId,
  onChange,
}: {
  personId: string | null
  onChange: (personId: string) => void
}) {
  const { data, isLoading, isError } = useWithdrawalPeopleQuery()
  const [search, setSearch] = useState('')

  if (isLoading) {
    return (
      <p className="p-4 text-center text-[12.5px] text-text-3">Cargando…</p>
    )
  }
  if (isError || !data) {
    return (
      <Alert variant="crit">
        <AlertDescription>
          No pudimos cargar las personas. Probá de nuevo en un momento.
        </AlertDescription>
      </Alert>
    )
  }
  if (data.length === 0) {
    return (
      <EmptyState
        icon={UserX}
        title="No hay otras personas para elegir"
        description="Consultá en la oficina."
        className="py-6"
      />
    )
  }

  const filtered = filterPeople(data, search)
  return (
    <div className="flex flex-col gap-3">
      <Input
        mobile
        type="search"
        icon={Search}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        placeholder="Buscar por nombre…"
        aria-label="Buscar persona"
      />
      {filtered.length === 0 ? (
        <p className="py-2 text-center text-[12.5px] text-text-3">
          No encontramos personas con esa búsqueda.
        </p>
      ) : (
        <RadioGroup
          value={personId ?? ''}
          onValueChange={onChange}
          aria-label="Persona que retira"
        >
          <div className="flex flex-col gap-2">
            {filtered.map((person) => (
              <OptionCard
                key={person.profileId}
                value={person.profileId}
                title={person.name}
                className="min-h-11"
              />
            ))}
          </div>
        </RadioGroup>
      )}
    </div>
  )
}
