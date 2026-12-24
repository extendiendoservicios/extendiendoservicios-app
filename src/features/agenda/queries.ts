import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import * as agendaApi from '@/api/agenda'
import type {
  AgendaSeriesRule,
  AgendaFields,
  AgendaStatus,
  CreateAgendaSeriesInput,
  SaveAgendaItemInput,
  SaveAgendaStaffLineInput,
} from '@/api/agenda'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/features/auth/AuthProvider'
import { ruleKey } from './agendaSeries'

/**
 * Hooks de TanStack Query de la Agenda (P37.2), patrón de `src/api/README.md`.
 *
 * Claves: `['agenda', 'items', userId, 'YYYY-MM-01']` (cada mes queda en caché
 * por separado) y `['agenda', 'employeeColors']`. Desde P40 la pizarra es
 * personal: el contenido depende de la persona, por eso el usuario va en la
 * clave y una sesión nunca reusa lo de otra. La lista de empleados sigue
 * compartida. Desde P44 el mes se lee con `get_agenda_month` (incluye las notas
 * cuyo rango de fechas toca el mes); como cualquier cambio invalida todos los
 * meses (`['agenda', 'items']`), una nota con rango editada o recibida por
 * Realtime se refresca en cada mes que toca. Las listas se refrescan cada 60 s. Las mutaciones
 * invalidan todos los meses porque mover un evento de día o duplicarlo cambia
 * otro mes.
 */

const LIST_STALE_TIME_MS = 60_000
/** P42.3: agrupa los eventos de Realtime para no releer el mes por cada uno. */
const REALTIME_DEBOUNCE_MS = 300

export const agendaKeys = {
  all: ['agenda'] as const,
  items: (userId: string | null, month: string) =>
    [...agendaKeys.all, 'items', userId, month] as const,
  recipients: () => [...agendaKeys.all, 'recipients'] as const,
  series: (seriesId: string) =>
    [...agendaKeys.all, 'series', seriesId] as const,
  seriesPreview: (key: string) =>
    [...agendaKeys.all, 'seriesPreview', key] as const,
  employeeColors: () => [...agendaKeys.all, 'employeeColors'] as const,
  staff: () => [...agendaKeys.all, 'staff'] as const,
  staffLines: (day: string) => [...agendaKeys.all, 'staffLines', day] as const,
  leaves: (day: string) => [...agendaKeys.all, 'leaves', day] as const,
  shiftObservations: (shiftIds: string[]) =>
    [...agendaKeys.all, 'shiftObservations', shiftIds] as const,
}

export function useAgendaItemsQuery(month: string) {
  const { userId } = useAuth()
  return useQuery({
    queryKey: agendaKeys.items(userId, month),
    queryFn: () => agendaApi.fetchAgendaItems(month),
    staleTime: LIST_STALE_TIME_MS,
    refetchInterval: LIST_STALE_TIME_MS,
  })
}

/**
 * P42.3 (D-14): mientras la Agenda está abierta, escucha los cambios de
 * `agenda_items` y `agenda_item_shares` (Supabase Realtime, migración 0097) y
 * relee los meses cargados. Las reglas de acceso (RLS) deciden qué eventos
 * llegan; supabase-js usa la sesión activa y renueva el token solo. La lectura
 * cada 60 s de `useAgendaItemsQuery` queda como respaldo si se corta la conexión.
 */
export function useAgendaRealtime() {
  const queryClient = useQueryClient()
  const { userId } = useAuth()
  useEffect(() => {
    if (!userId) {
      return
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    const refresh = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        void queryClient.invalidateQueries({
          queryKey: [...agendaKeys.all, 'items'],
        })
      }, REALTIME_DEBOUNCE_MS)
    }
    const channel = supabase
      .channel(`agenda-${userId}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'agenda_items' },
        refresh,
      )
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'agenda_item_shares' },
        refresh,
      )
      .subscribe()
    return () => {
      clearTimeout(timer)
      void supabase.removeChannel(channel)
    }
  }, [queryClient, userId])
}

/** Dueños y administradores activos para «Compartir con…» (AP-10). */
export function useAgendaRecipientsQuery(enabled: boolean) {
  return useQuery({
    queryKey: agendaKeys.recipients(),
    queryFn: agendaApi.fetchAgendaRecipients,
    enabled,
    staleTime: LIST_STALE_TIME_MS,
  })
}

export function useAgendaEmployeeColorsQuery() {
  return useQuery({
    queryKey: agendaKeys.employeeColors(),
    queryFn: agendaApi.fetchAgendaEmployeeColors,
    staleTime: LIST_STALE_TIME_MS,
    refetchInterval: LIST_STALE_TIME_MS,
  })
}

function useInvalidateAgendaItems() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({
      queryKey: [...agendaKeys.all, 'items'],
    })
  }
}

export function useSaveAgendaItemMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: (input: SaveAgendaItemInput) => agendaApi.saveAgendaItem(input),
    onSuccess: invalidate,
  })
}

// -------------------------------------------------------------------------
// Repetir eventos (P45, D-12 a D-17)
// -------------------------------------------------------------------------

/**
 * Una serie toca muchos meses (y puede crear o borrar eventos en todos): se
 * invalidan todos los meses cargados (`['agenda', 'items']`) y los resúmenes de
 * serie. Cada mes se vuelve a leer solo cuando se mira (los inactivos quedan
 * marcados como viejos), así que no se descargan los 24 meses de golpe.
 */
function useInvalidateAgendaSeries() {
  const queryClient = useQueryClient()
  return () => {
    void queryClient.invalidateQueries({
      queryKey: [...agendaKeys.all, 'items'],
    })
    void queryClient.invalidateQueries({
      queryKey: [...agendaKeys.all, 'series'],
    })
  }
}

/** Vista previa de la regla: cuántas fechas y cuáles. Solo se pide con la regla completa. */
export function useAgendaSeriesPreviewQuery(
  rule: AgendaSeriesRule,
  enabled: boolean,
) {
  return useQuery({
    queryKey: agendaKeys.seriesPreview(ruleKey(rule)),
    queryFn: () => agendaApi.previewAgendaSeries(rule),
    enabled,
    staleTime: LIST_STALE_TIME_MS,
    retry: false,
  })
}

/** Resumen de la serie de un evento («Se repite los lunes y jueves…»). */
export function useAgendaSeriesQuery(seriesId: string | null) {
  return useQuery({
    queryKey: agendaKeys.series(seriesId ?? ''),
    queryFn: () => agendaApi.fetchAgendaSeries(seriesId ?? ''),
    enabled: Boolean(seriesId),
    staleTime: LIST_STALE_TIME_MS,
    retry: false,
  })
}

export function useCreateAgendaSeriesMutation() {
  const invalidate = useInvalidateAgendaSeries()
  return useMutation({
    mutationFn: (input: CreateAgendaSeriesInput) =>
      agendaApi.createAgendaSeries(input),
    onSuccess: invalidate,
  })
}

/** «Este y los siguientes» al editar o colorear: mandá siempre los seis campos y los colores. */
export function useUpdateAgendaSeriesFromMutation() {
  const invalidate = useInvalidateAgendaSeries()
  return useMutation({
    mutationFn: (input: {
      itemId: string
      fields: AgendaFields
      borderColor: number | null
      fillColor: number | null
    }) => agendaApi.updateAgendaSeriesFrom(input),
    onSuccess: invalidate,
  })
}

export function useDeleteAgendaSeriesFromMutation() {
  const invalidate = useInvalidateAgendaSeries()
  return useMutation({
    mutationFn: (itemId: string) => agendaApi.deleteAgendaSeriesFrom(itemId),
    onSuccess: invalidate,
  })
}

export function useDeleteAgendaItemMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: (id: string) => agendaApi.deleteAgendaItem(id),
    onSuccess: invalidate,
  })
}

export function useShareAgendaItemMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: ({ id, profileIds }: { id: string; profileIds: string[] }) =>
      agendaApi.shareAgendaItem(id, profileIds),
    onSuccess: invalidate,
  })
}

export function useUnshareAgendaItemMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: ({ id, profileId }: { id: string; profileId: string }) =>
      agendaApi.unshareAgendaItem(id, profileId),
    onSuccess: invalidate,
  })
}

/** Cambia el estado (pendiente, resuelto, cancelado) con `set_agenda_item_status` (P44, D-07). */
export function useSetAgendaItemStatusMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AgendaStatus }) =>
      agendaApi.setAgendaItemStatus(id, status),
    onSuccess: invalidate,
  })
}

export function useDuplicateAgendaItemMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: (id: string) => agendaApi.duplicateAgendaItemToNextMonth(id),
    onSuccess: invalidate,
  })
}

export function useMarkAgendaItemClientMutation() {
  const invalidate = useInvalidateAgendaItems()
  return useMutation({
    mutationFn: ({ id, clientId }: { id: string; clientId: string }) =>
      agendaApi.markAgendaItemClient(id, clientId),
    onSuccess: invalidate,
  })
}

export function useSetAgendaEmployeeColorMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      employeeId,
      border,
      fill,
    }: {
      employeeId: string
      border: number | null
      fill: number | null
    }) => agendaApi.setAgendaEmployeeColor(employeeId, border, fill),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: agendaKeys.employeeColors(),
      }),
  })
}

// -------------------------------------------------------------------------
// Lista diaria (AG-21 a AG-25)
// -------------------------------------------------------------------------

export function useAgendaStaffQuery() {
  return useQuery({
    queryKey: agendaKeys.staff(),
    queryFn: agendaApi.fetchAgendaStaff,
    staleTime: LIST_STALE_TIME_MS,
  })
}

export function useAgendaStaffLinesQuery(day: string) {
  return useQuery({
    queryKey: agendaKeys.staffLines(day),
    queryFn: () => agendaApi.fetchAgendaStaffLines(day),
    staleTime: LIST_STALE_TIME_MS,
    refetchInterval: LIST_STALE_TIME_MS,
  })
}

export function useAgendaLeavesQuery(day: string) {
  return useQuery({
    queryKey: agendaKeys.leaves(day),
    queryFn: () => agendaApi.fetchAgendaLeavesOnDay(day),
    staleTime: LIST_STALE_TIME_MS,
  })
}

export function useAgendaShiftObservationsQuery(shiftIds: string[]) {
  const sorted = [...new Set(shiftIds)].sort()
  return useQuery({
    queryKey: agendaKeys.shiftObservations(sorted),
    queryFn: () => agendaApi.fetchShiftObservations(sorted),
    enabled: sorted.length > 0,
    staleTime: LIST_STALE_TIME_MS,
  })
}

export function useSaveAgendaStaffLineMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: SaveAgendaStaffLineInput) =>
      agendaApi.saveAgendaStaffLine(input),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: [...agendaKeys.all, 'staffLines'],
      }),
  })
}

export function useDeleteAgendaStaffLineMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => agendaApi.deleteAgendaStaffLine(id),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: [...agendaKeys.all, 'staffLines'],
      }),
  })
}

export function useSetAgendaEmployeeFixedLineMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      employeeId,
      text,
    }: {
      employeeId: string
      text: string | null
    }) => agendaApi.setAgendaEmployeeFixedLine(employeeId, text),
    onSuccess: () =>
      void queryClient.invalidateQueries({
        queryKey: agendaKeys.employeeColors(),
      }),
  })
}
