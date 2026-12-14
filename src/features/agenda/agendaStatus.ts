import type { AgendaStatus } from '@/api/agenda'

/**
 * Estados de un elemento de la Agenda (P44, D-07 y D-08). Resolver o cancelar
 * no cambia los colores: se ve con un ícono (tilde verde o cruz roja) y, en lo
 * cancelado, con el texto tachado y apagado.
 */

export const AGENDA_STATUSES: readonly AgendaStatus[] = [
  'pending',
  'done',
  'cancelled',
]

export const AGENDA_STATUS_LABELS: Record<AgendaStatus, string> = {
  pending: 'Pendiente',
  done: 'Resuelto',
  cancelled: 'Cancelado',
}

/** Clases del texto de un elemento según su estado: lo cancelado, tachado y apagado. */
export function agendaStatusTextClass(status: AgendaStatus): string {
  return status === 'cancelled' ? 'line-through opacity-60' : ''
}

/** Marca en texto para el papel, donde no se ven los íconos de color. */
export function agendaStatusPrintSuffix(status: AgendaStatus): string {
  if (status === 'done') {
    return ' (resuelto)'
  }
  return status === 'cancelled' ? ' (cancelado)' : ''
}
