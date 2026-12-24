import { useState } from 'react'
import type { CorrectionPreview } from '@/api/corrections'
import { formatDateOnly } from '@/features/settings/dateOnly'
import {
  draftToTarget,
  isoToTimeInput,
  targetIssues,
  timesAreValid,
  timesToSend,
  type TargetDraft,
  type TargetIssues,
} from './correction'
import { useCorrectionPreviewQuery } from './correctionQueries'

/**
 * P45.2: todo lo que depende del destino elegido de una persona (D-02, D-04,
 * D-11): pide la vista previa al servidor, junta los avisos y guarda lo que
 * edita quien corrige (aumentar la dotación, las dos horas). Lo comparten
 * «Corregir asignación» y «Cancelar turno» con pases.
 */
export interface TargetPlan {
  /** El destino ya se puede mandar al servidor: completo, con vista previa al día y sin impedimentos. */
  ready: boolean
  /** Cargando la vista previa del destino elegido. */
  loading: boolean
  /** La vista previa falló (el `message` del servidor). */
  errorMessage: string | null
  preview: CorrectionPreview | null
  issues: TargetIssues
  /** El destino carga asistencia: hay que mostrar y poder editar las horas. */
  needsTimes: boolean
  /** Destino ya pasado: se piden entrada y salida; en curso, solo la entrada. */
  needsOut: boolean
  fromPunches: boolean
  raiseStaff: boolean
  setRaiseStaff: (value: boolean) => void
  inTime: string
  outTime: string
  setInTime: (value: string) => void
  setOutTime: (value: string) => void
  /** Horas a mandar (`null` si no se cambió lo que propuso el servidor). */
  send: {
    raiseStaff: boolean
    checkInAt: string | null
    checkOutAt: string | null
  }
  /** «otro turno del jue 25 dic» / «un turno nuevo del jue 25 dic», para el botón de confirmar. */
  targetText: string | null
}

/** Estado editable, atado al destino para que se reinicie al cambiar de turno. */
interface Edits {
  key: string
  raise: boolean
  inTime: string | null
  outTime: string | null
}

export function useTargetPlan(
  assignmentId: string | null,
  draft: TargetDraft,
  options: {
    /** `move`: hay destino que elegir; `remove`: solo se pide lo que pasa con el turno original. */
    mode: 'move' | 'remove'
    enabled?: boolean
  },
): TargetPlan {
  const isMove = options.mode === 'move'
  const target = isMove ? draftToTarget(draft) : null
  // Sin destino igual se pide la vista previa base: dice qué queda en el turno
  // original (D-05, D-10) antes de elegir a dónde pasa.
  const query = useCorrectionPreviewQuery(
    assignmentId,
    target,
    options.enabled ?? true,
  )

  const preview = query.data ?? null
  const previewTarget = preview?.target ?? null
  const stale = query.isPlaceholderData || query.isFetching

  const editKey = JSON.stringify(target)
  const [edits, setEdits] = useState<Edits>({
    key: editKey,
    raise: false,
    inTime: null,
    outTime: null,
  })
  // Cambiar de destino descarta lo editado (ajuste de estado durante el render).
  let current = edits
  if (edits.key !== editKey) {
    current = { key: editKey, raise: false, inTime: null, outTime: null }
    setEdits(current)
  }

  const needsTimes = Boolean(previewTarget?.registersAttendance)
  const needsOut = previewTarget?.kind === 'past'
  const inTime =
    current.inTime ?? isoToTimeInput(previewTarget?.proposedCheckInAt ?? null)
  const outTime =
    current.outTime ?? isoToTimeInput(previewTarget?.proposedCheckOutAt ?? null)

  const issues = targetIssues(previewTarget, current.raise)
  const timesOk = !needsTimes || timesAreValid(inTime, outTime, needsOut)

  const send = needsTimes
    ? timesToSend({
        targetDate: previewTarget?.shiftDate ?? draft.date,
        proposedIn: previewTarget?.proposedCheckInAt ?? null,
        proposedOut: previewTarget?.proposedCheckOutAt ?? null,
        inTime,
        outTime,
        needsOut,
      })
    : { checkInAt: null, checkOutAt: null }

  const targetText = previewTarget
    ? `${previewTarget.exists ? 'otro turno' : 'un turno nuevo'} del ${formatDateOnly(previewTarget.shiftDate)}`
    : null

  return {
    ready:
      (!isMove || target != null) &&
      preview != null &&
      !stale &&
      !query.isError &&
      issues.blockers.length === 0 &&
      timesOk,
    loading: query.isLoading || stale,
    errorMessage: query.isError ? query.error.message : null,
    preview,
    issues,
    needsTimes,
    needsOut,
    fromPunches: previewTarget?.proposedFromPunches === true,
    raiseStaff: current.raise,
    setRaiseStaff: (value) => setEdits({ ...current, raise: value }),
    inTime,
    outTime,
    setInTime: (value) => setEdits({ ...current, inTime: value }),
    setOutTime: (value) => setEdits({ ...current, outTime: value }),
    send: { raiseStaff: current.raise, ...send },
    targetText,
  }
}
