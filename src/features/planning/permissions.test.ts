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
})
