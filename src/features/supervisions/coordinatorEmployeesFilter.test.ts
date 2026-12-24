import { describe, expect, it } from 'vitest'
import type { CoordinatorEmployee } from '@/api/coordinatorEmployees'
import { filterCoordinatorEmployees } from './coordinatorEmployeesFilter'

const row = (
  employeeNumber: number,
  firstName: string,
  lastName: string,
): CoordinatorEmployee => ({
  profileId: `p${employeeNumber}`,
  firstName,
  lastName,
  employeeNumber,
  avatarPath: null,
  isCoordinator: false,
})

const rows = [
  row(30, 'Ángela', 'Núñez'),
  row(7, 'José', 'Pérez'),
  row(12, 'María', 'Gómez'),
]

describe('filterCoordinatorEmployees (P45.5, D-21)', () => {
  it('sin búsqueda ordena por legajo', () => {
    expect(
      filterCoordinatorEmployees(rows, '').map((r) => r.employeeNumber),
    ).toEqual([7, 12, 30])
  })

  it('busca sin distinguir acentos ni mayúsculas', () => {
    expect(filterCoordinatorEmployees(rows, 'jose')).toHaveLength(1)
    expect(filterCoordinatorEmployees(rows, 'NUNEZ')[0]!.employeeNumber).toBe(
      30,
    )
    expect(filterCoordinatorEmployees(rows, 'Gomez maria')).toHaveLength(1)
  })

  it('busca por legajo', () => {
    expect(filterCoordinatorEmployees(rows, '12')[0]!.firstName).toBe('María')
  })

  it('sin coincidencias devuelve vacío', () => {
    expect(filterCoordinatorEmployees(rows, 'zzz')).toEqual([])
  })
})
