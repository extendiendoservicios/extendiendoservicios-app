import { render, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'
import type { CorrectionPreview } from '@/api/corrections'
import type { TargetPlan } from '../useTargetPlan'
import { TargetPlanView } from './TargetPlanView'

vi.mock('react-router', async (importOriginal) => ({
  ...(await importOriginal<typeof import('react-router')>()),
  useInRouterContext: () => false,
}))

/** P45.2c: textos del destino, sin suponer el género de la persona. */
function makePlan(kind: 'future' | 'in_progress'): TargetPlan {
  return {
    ready: true,
    loading: false,
    errorMessage: null,
    preview: {
      target: { kind, assignedCount: 1, requiredStaff: 2 },
    } as unknown as CorrectionPreview,
    issues: { blockers: [], warnings: [], offerRaise: false },
    needsTimes: false,
    needsOut: false,
    fromPunches: false,
    raiseStaff: false,
    setRaiseStaff: vi.fn(),
    inTime: '',
    outTime: '',
    setInTime: vi.fn(),
    setOutTime: vi.fn(),
    send: { raiseStaff: false, checkInAt: null, checkOutAt: null },
    targetText: null,
  }
}

describe('TargetPlanView: textos neutros', () => {
  it.each([
    ['future', 'Ese turno todavía no empezó'],
    ['in_progress', 'Ese turno está en curso'],
  ] as const)(
    'en un destino %s no dice «asignada» ni «asignado»',
    (kind, start) => {
      render(<TargetPlanView plan={makePlan(kind)} employeeName="Sofía Ruiz" />)
      const text = screen.getByText(new RegExp(start)).textContent ?? ''
      expect(text).toContain('la asignación de Sofía Ruiz queda cargada')
      expect(text).not.toMatch(/asignad[oa]/)
    },
  )
})
