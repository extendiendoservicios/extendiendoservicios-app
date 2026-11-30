import { useCallback, useState } from 'react'

/**
 * Preferencia de plegado de los bloques de la Agenda (P38, AH-03, AH-08,
 * AH-09): la persona pliega o despliega cada bloque y la elección se recuerda
 * por usuario en ese navegador, igual que la barra lateral
 * (`es.sidebar.<userId>`). No se guarda en la base.
 */
export type AgendaPanelId = 'detail' | 'side' | 'list' | 'notes'
export type AgendaPanelPreference = 'expanded' | 'collapsed'

export function agendaPanelPreferenceKey(
  panel: AgendaPanelId,
  userId: string,
): string {
  return `es.agenda.${panel}.${userId}`
}

/** Lee la preferencia; `null` sin valor guardado, valor inválido o storage no disponible. */
export function readAgendaPanelPreference(
  panel: AgendaPanelId,
  userId: string | null,
): AgendaPanelPreference | null {
  if (!userId) return null
  try {
    const value = window.localStorage.getItem(
      agendaPanelPreferenceKey(panel, userId),
    )
    return value === 'expanded' || value === 'collapsed' ? value : null
  } catch {
    return null
  }
}

/** Guarda la preferencia; si el storage falla, sigue sin recordarla. */
export function writeAgendaPanelPreference(
  panel: AgendaPanelId,
  userId: string | null,
  preference: AgendaPanelPreference,
): void {
  if (!userId) return
  try {
    window.localStorage.setItem(
      agendaPanelPreferenceKey(panel, userId),
      preference,
    )
  } catch {
    // Sin storage la elección vale solo para esta sesión de la pestaña.
  }
}

/**
 * Estado de plegado de un bloque: la preferencia guardada manda; sin ella,
 * `defaultExpanded` (que puede depender del ancho de pantalla).
 */
export function useAgendaPanelState(
  panel: AgendaPanelId,
  userId: string | null,
  defaultExpanded = true,
): {
  expanded: boolean
  toggle: () => void
  setExpanded: (value: boolean) => void
} {
  const [preference, setPreference] = useState<AgendaPanelPreference | null>(
    () => readAgendaPanelPreference(panel, userId),
  )
  const expanded = preference ? preference === 'expanded' : defaultExpanded
  const setExpanded = useCallback(
    (value: boolean) => {
      const next: AgendaPanelPreference = value ? 'expanded' : 'collapsed'
      setPreference(next)
      writeAgendaPanelPreference(panel, userId, next)
    },
    [panel, userId],
  )
  const toggle = useCallback(
    () => setExpanded(!expanded),
    [expanded, setExpanded],
  )
  return { expanded, toggle, setExpanded }
}
