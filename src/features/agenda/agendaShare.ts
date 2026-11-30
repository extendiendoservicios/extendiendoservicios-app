import type { AgendaItem } from '@/api/agenda'

/**
 * Quién es quién en un elemento de la Agenda (P40, AP-12 a AP-14): el autor
 * puede eliminarlo y sacar a cualquiera; un destinatario puede editarlo y
 * resolverlo, pero solo se saca a sí mismo («Quitar de mi pizarra»).
 */
export function isAgendaAuthor(
  item: Pick<AgendaItem, 'ownerId'>,
  userId: string | null | undefined,
): boolean {
  // Sin dueño conocido (respuesta de una RPC de escritura) se asume autor: el
  // servidor vuelve a verificar y la lista se refresca desde la vista.
  return item.ownerId == null || item.ownerId === userId
}

/**
 * Texto del indicador de «compartido» (AP-14): el autor ve «Compartido con
 * Ana, Juan» y el destinatario «De María». `null` si no se compartió.
 */
export function sharedIndicatorText(
  item: Pick<AgendaItem, 'ownerId' | 'ownerName' | 'sharedWith'>,
  userId: string | null | undefined,
): string | null {
  if (isAgendaAuthor(item, userId)) {
    const names = item.sharedWith.map((person) => person.name).filter(Boolean)
    return item.sharedWith.length > 0
      ? `Compartido con ${names.join(', ')}`
      : null
  }
  return item.ownerName ? `De ${item.ownerName}` : 'Compartido con vos'
}

/** Texto propio del front para el `FORBIDDEN` de eliminar (AP-12, AP-17). */
export const AGENDA_FORBIDDEN_DELETE_TEXT =
  'Solo quien lo creó puede eliminarlo. Podés quitarlo de tu agenda.'

/** Texto propio del front para el `FORBIDDEN` de sacar a otra persona (AP-13). */
export const AGENDA_FORBIDDEN_UNSHARE_TEXT =
  'Solo quien lo creó puede sacar a otras personas.'

/** Cambia el mensaje del servidor por el del front cuando el `hint` es `FORBIDDEN`. */
export function agendaForbiddenText(
  error: unknown,
  text: string,
): string | null {
  return typeof error === 'object' &&
    error !== null &&
    (error as { hint?: unknown }).hint === 'FORBIDDEN'
    ? text
    : null
}
