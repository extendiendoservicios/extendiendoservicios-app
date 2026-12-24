import type { CoordinatorEmployee } from '@/api/coordinatorEmployees'

/** Minúsculas y sin acentos, para buscar sin distinguirlos. */
export function normalizeSearch(value: string): string {
  return value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()
}

/**
 * Filtra el listado de «Empleados» (D-21) por nombre, apellido o legajo, sin
 * distinguir acentos ni mayúsculas, y lo deja ordenado por legajo.
 */
export function filterCoordinatorEmployees(
  rows: CoordinatorEmployee[],
  query: string,
): CoordinatorEmployee[] {
  const terms = normalizeSearch(query).split(/\s+/).filter(Boolean)
  const sorted = [...rows].sort(
    (a, b) =>
      a.employeeNumber - b.employeeNumber ||
      a.lastName.localeCompare(b.lastName, 'es'),
  )
  if (terms.length === 0) return sorted
  return sorted.filter((row) => {
    const haystack = normalizeSearch(
      `${row.firstName} ${row.lastName} ${row.employeeNumber}`,
    )
    return terms.every((term) => haystack.includes(term))
  })
}
