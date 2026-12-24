import { useId } from 'react'
import { cn } from 'cn'
import { Combobox } from '@/components/Combobox'
import { DatePicker } from '@/components/DatePicker'
import { SegmentedControl } from '@/components/SegmentedControl'
import { TimeInput } from '@/components/TimeInput'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { StatusBadge } from '@/components/status'
import { Checkbox } from '@/components/ui/checkbox'
import {
  newClientPickerOptions,
  newSitePickerOptions,
} from '@/features/clients/pickerOptions'
import {
  useClientsQuery,
  useClientSitesQuery,
} from '@/features/clients/queries'
import { useShiftsByDateQuery } from '@/features/shifts/queries'
import { formatShiftRange } from '@/features/shifts/openEnded'
import { localDateToIsoDate } from '@/features/settings/dateOnly'
import { filterShiftOptions, type TargetDraft } from '../correction'

/**
 * P45.2 (D-02): elegir a qué turno pasa una persona. Dos caminos: un turno
 * que ya existe (se busca por fecha y, si hace falta, por cliente o sede) o un
 * turno nuevo de cualquier cliente, sede, fecha y horario. Lo comparten
 * «Corregir asignación» y «Cancelar turno». Controlado: el borrador vive en
 * quien lo usa.
 */
interface CorrectionTargetPickerProps {
  draft: TargetDraft
  onChange: (draft: TargetDraft) => void
  /** Turno de origen: no se ofrece como destino. */
  sourceShiftId: string
  disabled?: boolean
}

function isoToDate(isoDate: string): Date | undefined {
  return /^\d{4}-\d{2}-\d{2}$/.test(isoDate)
    ? new Date(`${isoDate}T00:00:00`)
    : undefined
}

function CorrectionTargetPicker({
  draft,
  onChange,
  sourceShiftId,
  disabled = false,
}: CorrectionTargetPickerProps) {
  const baseId = useId()
  const patch = (changes: Partial<TargetDraft>) =>
    onChange({ ...draft, ...changes })

  return (
    <div className="flex flex-col gap-3">
      <SegmentedControl
        aria-label="A qué turno pasa"
        mobile
        value={draft.mode}
        onValueChange={(mode) => patch({ mode })}
        options={[
          { value: 'existing', label: 'Turno existente' },
          { value: 'new', label: 'Turno nuevo' },
        ]}
      />
      {draft.mode === 'existing' ? (
        <ExistingShiftPicker
          draft={draft}
          patch={patch}
          sourceShiftId={sourceShiftId}
          disabled={disabled}
        />
      ) : (
        <NewShiftFields
          baseId={baseId}
          draft={draft}
          patch={patch}
          disabled={disabled}
        />
      )}
    </div>
  )
}

interface PartProps {
  draft: TargetDraft
  patch: (changes: Partial<TargetDraft>) => void
  disabled: boolean
}

function ExistingShiftPicker({
  draft,
  patch,
  sourceShiftId,
  disabled,
}: PartProps & { sourceShiftId: string }) {
  const shiftsQuery = useShiftsByDateQuery(draft.searchDate, false)
  const options = filterShiftOptions(
    shiftsQuery.data ?? [],
    draft.search,
    sourceShiftId,
  )

  return (
    <div className="flex flex-col gap-3">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="flex flex-col gap-[5px] text-[11px] font-semibold text-text-2">
          Fecha del turno
          <DatePicker
            aria-label="Fecha del turno de destino"
            value={isoToDate(draft.searchDate)}
            disabled={disabled}
            onValueChange={(date) =>
              patch({
                searchDate: date ? localDateToIsoDate(date) : draft.searchDate,
                shiftId: null,
              })
            }
          />
        </div>
        <div className="flex flex-col gap-[5px] text-[11px] font-semibold text-text-2">
          Buscar por cliente o sede
          <Input
            aria-label="Buscar turno por cliente o sede"
            value={draft.search}
            disabled={disabled}
            placeholder="Cliente o sede"
            onChange={(event) => patch({ search: event.target.value })}
          />
        </div>
      </div>
      {shiftsQuery.isLoading ? (
        <Skeleton className="h-16" />
      ) : options.length === 0 ? (
        <p className="text-[12px] text-text-3">
          No hay turnos para elegir ese día. Probá con otra fecha o creá un
          turno nuevo.
        </p>
      ) : (
        <ul
          role="radiogroup"
          aria-label="Turnos de esa fecha"
          className="flex max-h-56 flex-col gap-2 overflow-y-auto"
        >
          {options.map((shift) => {
            const selected = shift.id === draft.shiftId
            return (
              <li key={shift.id}>
                <button
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  disabled={disabled}
                  onClick={() => patch({ shiftId: shift.id })}
                  className={cn(
                    'flex min-h-11 w-full flex-col gap-1 rounded-md border p-3 text-left',
                    selected
                      ? 'border-primary bg-primary-50'
                      : 'border-border bg-surface hover:bg-secondary',
                  )}
                >
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-[13px] font-semibold text-text">
                      {shift.clientName} · {shift.siteName}
                    </span>
                    <StatusBadge domain="shift" status={shift.status} />
                  </span>
                  <span className="text-[12px] text-text-3">
                    {formatShiftRange(
                      shift.startTime,
                      shift.endTime,
                      shift.openEnded,
                    )}{' '}
                    · {shift.assignedCount}/{shift.requiredStaff} personas
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}

function NewShiftFields({
  baseId,
  draft,
  patch,
  disabled,
}: PartProps & { baseId: string }) {
  const clientsQuery = useClientsQuery({})
  const sitesQuery = useClientSitesQuery(draft.clientId || undefined)
  const clientOptions = newClientPickerOptions(clientsQuery.data ?? [])
  const siteOptions = newSitePickerOptions(sitesQuery.data ?? [])

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <div className="flex flex-col gap-[5px]">
        <span className="text-[11px] font-semibold text-text-2">Cliente</span>
        <Combobox
          aria-label="Cliente del turno nuevo"
          options={clientOptions}
          value={draft.clientId || undefined}
          onValueChange={(clientId) => patch({ clientId, siteId: '' })}
          placeholder="Elegí un cliente"
          searchPlaceholder="Buscar cliente…"
        />
      </div>
      <div className="flex flex-col gap-[5px]">
        <span className="text-[11px] font-semibold text-text-2">Sede</span>
        <Combobox
          aria-label="Sede del turno nuevo"
          options={siteOptions}
          value={draft.siteId || undefined}
          onValueChange={(siteId) => patch({ siteId })}
          placeholder={
            draft.clientId ? 'Elegí una sede' : 'Elegí primero un cliente'
          }
          searchPlaceholder="Buscar sede…"
        />
      </div>
      <div className="flex flex-col gap-[5px] sm:col-span-2">
        <span className="text-[11px] font-semibold text-text-2">Fecha</span>
        <DatePicker
          aria-label="Fecha del turno nuevo"
          value={isoToDate(draft.date)}
          disabled={disabled}
          onValueChange={(date) =>
            patch({ date: date ? localDateToIsoDate(date) : '' })
          }
        />
      </div>
      <div className="flex flex-col gap-[5px]">
        <label
          htmlFor={`${baseId}-start`}
          className="text-[11px] font-semibold text-text-2"
        >
          Hora de inicio
        </label>
        <TimeInput
          id={`${baseId}-start`}
          value={draft.start}
          disabled={disabled}
          onChange={(event) => patch({ start: event.target.value })}
        />
      </div>
      <div className="flex flex-col gap-[5px]">
        <label
          htmlFor={`${baseId}-end`}
          className="text-[11px] font-semibold text-text-2"
        >
          Hora de fin
        </label>
        <TimeInput
          id={`${baseId}-end`}
          value={draft.openEnded ? '' : draft.end}
          disabled={disabled || draft.openEnded}
          onChange={(event) => patch({ end: event.target.value })}
        />
      </div>
      <label
        htmlFor={`${baseId}-open`}
        className="flex items-center gap-2 text-[13px] font-medium text-text sm:col-span-2"
      >
        <Checkbox
          id={`${baseId}-open`}
          checked={draft.openEnded}
          disabled={disabled}
          onCheckedChange={(value) => patch({ openEnded: value === true })}
        />
        A terminar (sin hora de fin)
      </label>
    </div>
  )
}

export { CorrectionTargetPicker }
