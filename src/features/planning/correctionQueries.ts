import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type QueryClient,
} from '@tanstack/react-query'
import * as assignmentsApi from '@/api/assignments'
import * as correctionsApi from '@/api/corrections'
import type {
  CancelMove,
  CorrectAssignmentInput,
  CorrectionTarget,
} from '@/api/corrections'
import { targetKey } from './correction'

/**
 * P45.2: consultas y mutaciones de «Corregir asignación» y «Cancelar turno»
 * con pases. La vista previa no escribe nada y no tiene polling.
 */

/**
 * Todo lo que una corrección puede cambiar: planificación y turnos, asistencia,
 * ficha y calendario del empleado y del cliente, resumen, atención, agenda,
 * supervisiones, fotos e insumos del turno y calificaciones.
 */
const AFFECTED_ROOTS = [
  'planning',
  'shifts',
  'attendance',
  'employees',
  'employee',
  'clients',
  'sites',
  'dashboard',
  'attention',
  'agenda',
  'supervisions',
  'media',
  'stock',
  'ratings',
  'workdaysAdmin',
] as const

export function invalidateAfterCorrection(queryClient: QueryClient) {
  for (const root of AFFECTED_ROOTS) {
    void queryClient.invalidateQueries({ queryKey: [root] })
  }
}

export const correctionKeys = {
  preview: (assignmentId: string, target: CorrectionTarget | null) =>
    ['planning', 'correctionPreview', assignmentId, targetKey(target)] as const,
}

/** Vista previa de la corrección de una asignación, con o sin destino. */
export function useCorrectionPreviewQuery(
  assignmentId: string | null,
  target: CorrectionTarget | null,
  enabled = true,
) {
  return useQuery({
    queryKey: correctionKeys.preview(assignmentId ?? '', target),
    queryFn: () =>
      correctionsApi.fetchCorrectionPreview({
        assignmentId: assignmentId as string,
        target,
      }),
    enabled: enabled && assignmentId != null,
    staleTime: 0,
    placeholderData: keepPreviousData,
  })
}

/** `correct_assignment`. */
export function useCorrectAssignmentMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CorrectAssignmentInput) =>
      correctionsApi.correctAssignment(input),
    onSuccess: () => invalidateAfterCorrection(queryClient),
  })
}

/** `cancel_shift_with_moves`. */
export function useCancelShiftWithMovesMutation() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: {
      shiftId: string
      reason: string
      moves: CancelMove[]
    }) => correctionsApi.cancelShiftWithMoves(input),
    onSuccess: () => invalidateAfterCorrection(queryClient),
  })
}

/**
 * Personas vigentes del turno que se va a cancelar (para ofrecerles
 * «Dejar libre» o «Pasar a otro turno»). Comparte clave con el detalle del turno.
 */
export function useShiftPeopleToCancelQuery(shiftId: string, enabled: boolean) {
  return useQuery({
    queryKey: ['planning', 'shiftDetail', shiftId],
    queryFn: () => assignmentsApi.fetchShiftDetail(shiftId),
    enabled,
    staleTime: 0,
  })
}
