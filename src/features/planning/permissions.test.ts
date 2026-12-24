import { describe, expect, it } from 'vitest'
import {
  canCorrectAssignments,
  canManageAssignments,
  canManageAssignmentsAfterStart,
  canManageTasks,
  isCorrectionStatus,
} from './permissions'

describe('canManageAssignments', () => {
  it('permite al dueño y a cualquier administrador', () => {
    expect(canManageAssignments({ roles: ['owner'], capabilities: [] })).toBe(
      true,
    )
    expect(canManageAssignments({ roles: ['admin'], capabilities: [] })).toBe(
      true,
    )
  })

  it('no permite a un supervisor', () => {
    expect(
      canManageAssignments({ roles: ['supervisor'], capabilities: [] }),
    ).toBe(false)
  })
})

describe('canManageAssignmentsAfterStart', () => {
  it('exige manage_attendance a un administrador', () => {
    expect(
      canManageAssignmentsAfterStart({ roles: ['admin'], capabilities: [] }),
    ).toBe(false)
    expect(
      canManageAssignmentsAfterStart({
        roles: ['admin'],
        capabilities: ['manage_attendance'],
      }),
    ).toBe(true)
  })

  it('el dueño no necesita la capacidad', () => {
    expect(
      canManageAssignmentsAfterStart({ roles: ['owner'], capabilities: [] }),
    ).toBe(true)
  })
})

describe('canManageTasks', () => {
  it('permite al dueño y a cualquier administrador, sin capacidad extra', () => {
    expect(canManageTasks({ roles: ['owner'], capabilities: [] })).toBe(true)
    expect(canManageTasks({ roles: ['admin'], capabilities: [] })).toBe(true)
  })

  it('no permite a un supervisor', () => {
    expect(canManageTasks({ roles: ['supervisor'], capabilities: [] })).toBe(
      false,
    )
  })
})

describe('canCorrectAssignments y isCorrectionStatus (P45.2)', () => {
  it('corrigen el dueño y el administrador con «Gestionar asistencia»; el resto no', () => {
    expect(canCorrectAssignments({ roles: ['owner'], capabilities: [] })).toBe(
      true,
    )
    expect(canCorrectAssignments({ roles: ['admin'], capabilities: [] })).toBe(
      false,
    )
    expect(
      canCorrectAssignments({
        roles: ['admin'],
        capabilities: ['manage_attendance'],
      }),
    ).toBe(true)
    expect(
      canCorrectAssignments({ roles: ['supervisor'], capabilities: [] }),
    ).toBe(false)
  })

  it('se corrige en un turno en curso, finalizado o cancelado; antes de empezar siguen las acciones de hoy', () => {
    expect(isCorrectionStatus('in_progress')).toBe(true)
    expect(isCorrectionStatus('completed')).toBe(true)
    expect(isCorrectionStatus('cancelled')).toBe(true)
    expect(isCorrectionStatus('scheduled')).toBe(false)
    expect(isCorrectionStatus('assigned')).toBe(false)
  })

  it('un turno sin cubrir o asignado cuyo horario ya empezó (nadie fichó) también se corrige', () => {
    const now = new Date('2026-12-23T15:00:00Z')
    const startsAt = '2026-12-23T11:00:00Z'
    expect(isCorrectionStatus('scheduled', startsAt, now)).toBe(true)
    expect(isCorrectionStatus('assigned', startsAt, now)).toBe(true)
    // justo a la hora de inicio ya cuenta como empezado
    expect(isCorrectionStatus('assigned', startsAt, new Date(startsAt))).toBe(
      true,
    )
  })

  it('antes de la hora de inicio siguen las acciones de hoy, y sin hora de inicio también', () => {
    const now = new Date('2026-12-23T10:59:59Z')
    expect(isCorrectionStatus('scheduled', '2026-12-23T11:00:00Z', now)).toBe(
      false,
    )
    expect(isCorrectionStatus('assigned', '2099-01-01T11:00:00Z')).toBe(false)
    expect(isCorrectionStatus('scheduled', null, now)).toBe(false)
  })

  it('la hora de inicio es un instante absoluto: no depende de la zona del dispositivo', () => {
    // 08:00 en Argentina = 11:00 UTC; a las 10:59 UTC todavía no empezó.
    expect(
      isCorrectionStatus(
        'assigned',
        '2026-12-23T11:00:00Z',
        new Date('2026-12-23T07:59:00-03:00'),
      ),
    ).toBe(false)
    expect(
      isCorrectionStatus(
        'assigned',
        '2026-12-23T11:00:00Z',
        new Date('2026-12-23T08:01:00-03:00'),
      ),
    ).toBe(true)
  })
})
