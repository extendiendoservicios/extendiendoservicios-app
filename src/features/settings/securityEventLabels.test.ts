import { describe, expect, it } from 'vitest'
import {
  SECURITY_EVENT_TYPES,
  SECURITY_EVENT_TYPE_LABELS,
  describeSecurityEventDetail,
} from './securityEventLabels'

describe('record_deleted en ADM-31 (OD-23)', () => {
  it('tiene etiqueta y está entre los tipos filtrables', () => {
    expect(SECURITY_EVENT_TYPE_LABELS.record_deleted).toBe('Registro eliminado')
    expect(SECURITY_EVENT_TYPES).toContain('record_deleted')
  })

  it('muestra la entidad y el nombre', () => {
    expect(
      describeSecurityEventDetail({
        eventType: 'record_deleted',
        details: { entity: 'client', name: 'ACME SA' },
      }),
    ).toBe('Cliente «ACME SA»')
    expect(
      describeSecurityEventDetail({
        eventType: 'record_deleted',
        details: { entity: 'service_shifts', name: 'Limpieza' },
      }),
    ).toBe('Turnos de un servicio «Limpieza»')
  })

  it('el turno suma cliente y personas si el evento los trae', () => {
    const details = {
      entity: 'shift',
      name: 'Sede Norte · 19/12/2026 08:00 a 12:00',
    }
    expect(
      describeSecurityEventDetail({
        eventType: 'record_deleted',
        details: {
          ...details,
          client_name: 'ACME',
          people: ['Ana Pérez', 'Juan Gómez'],
        },
      }),
    ).toBe(
      'Turno «Sede Norte · 19/12/2026 08:00 a 12:00» · ACME · Ana Pérez, Juan Gómez',
    )
    expect(
      describeSecurityEventDetail({
        eventType: 'record_deleted',
        details: { ...details, client_name: 'ACME', people: [] },
      }),
    ).toBe('Turno «Sede Norte · 19/12/2026 08:00 a 12:00» · ACME')
    expect(
      describeSecurityEventDetail({ eventType: 'record_deleted', details }),
    ).toBe('Turno «Sede Norte · 19/12/2026 08:00 a 12:00»')
  })

  it('tolera datos incompletos y otros tipos de evento', () => {
    expect(
      describeSecurityEventDetail({
        eventType: 'record_deleted',
        details: { entity: 'shift' },
      }),
    ).toBe('Turno')
    expect(
      describeSecurityEventDetail({
        eventType: 'record_deleted',
        details: null,
      }),
    ).toBeNull()
    expect(
      describeSecurityEventDetail({
        eventType: 'sign_in',
        details: { entity: 'client', name: 'X' },
      }),
    ).toBeNull()
  })
})

describe('assignment_corrected en ADM-31 (P45, D-09)', () => {
  it('está entre los tipos filtrables', () => {
    expect(SECURITY_EVENT_TYPES).toContain('assignment_corrected')
  })

  it('cuenta el pase con horas en hora de Argentina y el motivo', () => {
    expect(
      describeSecurityEventDetail({
        eventType: 'assignment_corrected',
        details: {
          action: 'move',
          target_kind: 'past',
          target_created: true,
          old_check_in_at: '2026-12-20T11:05:00Z',
          old_check_out_at: '2026-12-20T15:00:00Z',
          new_check_in_at: '2026-12-21T11:00:00Z',
          new_check_out_at: '2026-12-21T15:00:00Z',
          reason: 'La cargaron en el cliente equivocado',
        },
      }),
    ).toBe(
      'Pasó a un turno nuevo (ya realizado) · Fichaba 08:05 a 12:00 · Horas cargadas 08:00 a 12:00 · Motivo: La cargaron en el cliente equivocado',
    )
  })

  it('cuenta una baja y el cierre del turno', () => {
    expect(
      describeSecurityEventDetail({
        eventType: 'assignment_corrected',
        details: {
          action: 'remove',
          via: 'cancel_shift_with_moves',
          reason: 'Se suspendió',
        },
      }),
    ).toBe('Quitó del turno · Al cancelar el turno · Motivo: Se suspendió')
  })
})
