import { useEffect, useMemo, useState } from 'react'
import { CalendarDays } from 'lucide-react'
import { es as esDayPicker } from 'react-day-picker/locale'
import { DatePicker } from '@/components/DatePicker'
import { SegmentedControl } from '@/components/SegmentedControl'
import { Calendar } from '@/components/ui/calendar'
import { Checkbox } from '@/components/ui/checkbox'
import { Field, FieldLabel } from '@/components/ui/field'
import { Switch } from '@/components/ui/switch'
import {
  AGENDA_SERIES_MAX_CUSTOM_DATES,
  type AgendaSeriesPreview,
} from '@/api/agenda'
import { isApiError } from '@/api/errors'
import { RepeatFields } from '@/features/services/components/RepeatFields'
import {
  formatDateOnly,
  localDateToIsoDate,
} from '@/features/settings/dateOnly'
import {
  datesCountText,
  isoToDate,
  maxSeriesEndDate,
  previewDateList,
  repeatStateError,
  repeatStateToRule,
  type RepeatFormState,
} from '../agendaSeries'
import { useAgendaSeriesPreviewQuery } from '../queries'

/** Pausa antes de pedir la vista previa, para no consultar en cada tilde. */
const PREVIEW_DEBOUNCE_MS = 350

function useDebounced<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value)
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(value), delay)
    return () => clearTimeout(timer)
  }, [value, delay])
  return debounced
}

/** Lo que necesita el formulario padre para habilitar el botón de guardar. */
export interface RepeatPlan {
  /** Motivo por el que no se puede guardar todavía, o `null`. */
  reason: string | null
  /** Hay una regla completa, pero la vista previa todavía no llegó. */
  pending: boolean
  preview: AgendaSeriesPreview | null
}

/**
 * Valida la regla en el front y pide la vista previa al servidor cuando está
 * completa. El botón de guardar se habilita solo si `reason` es `null` y la
 * vista previa ya llegó con al menos una fecha.
 */
export function useRepeatPlan(
  state: RepeatFormState,
  startDay: string,
  enabled = true,
): RepeatPlan {
  const frontError = repeatStateError(state, startDay)
  const rule = useMemo(
    () => repeatStateToRule(state, startDay),
    [state, startDay],
  )
  const debouncedRule = useDebounced(rule, PREVIEW_DEBOUNCE_MS)
  const settled = debouncedRule === rule
  const query = useAgendaSeriesPreviewQuery(
    debouncedRule,
    enabled && frontError === null && settled,
  )

  if (frontError) {
    return { reason: frontError, pending: false, preview: null }
  }
  if (!settled || query.isPending || query.isFetching) {
    return { reason: null, pending: true, preview: query.data ?? null }
  }
  if (query.isError) {
    return {
      reason: isApiError(query.error)
        ? query.error.message
        : 'No pudimos calcular las fechas.',
      pending: false,
      preview: null,
    }
  }
  const preview = query.data ?? null
  if (preview && preview.count === 0) {
    return {
      reason: 'Ninguna fecha cumple con lo que elegiste.',
      pending: false,
      preview,
    }
  }
  return { reason: null, pending: false, preview }
}

/** Vista previa (D-16): cuántas fechas, cuáles y los feriados. */
function AgendaRepeatPreview({
  plan,
  includeHolidays,
}: {
  plan: RepeatPlan
  includeHolidays: boolean
}) {
  const { preview } = plan
  if (plan.reason) {
    return (
      <p role="status" className="text-[12px] text-danger">
        {plan.reason}
      </p>
    )
  }
  if (!preview) {
    return (
      <p role="status" className="text-[12px] text-text-3">
        Calculando las fechas…
      </p>
    )
  }
  const { shown, more } = previewDateList(preview)
  const holidaysIncluded = preview.dates.filter((date) => date.isHoliday)
  return (
    <div
      role="status"
      aria-label="Vista previa de la repetición"
      className="flex flex-col gap-1 rounded-md bg-bg p-3 text-[13px] text-text"
    >
      <p className="font-semibold">
        {preview.openEnded
          ? `Vamos a crear ${datesCountText(preview.count)} (los próximos 12 meses)`
          : `Vamos a crear ${datesCountText(preview.count)}`}
      </p>
      <p className="text-text-2">
        {shown
          .map(
            (date) =>
              `${formatDateOnly(date.date)}${date.isHoliday ? ' (feriado)' : ''}`,
          )
          .join(', ')}
        {more > 0 ? ` … y ${more} más` : ''}
      </p>
      {includeHolidays && holidaysIncluded.length > 0 && (
        <p className="text-[12px] text-text-3">
          Cae en feriado:{' '}
          {holidaysIncluded
            .slice(0, 4)
            .map(
              (date) =>
                `${formatDateOnly(date.date)}${date.holidayName ? ` (${date.holidayName})` : ''}`,
            )
            .join(', ')}
          {holidaysIncluded.length > 4
            ? ` … y ${holidaysIncluded.length - 4} más`
            : ''}
          . Destildá «Incluir feriados» para saltearlos.
        </p>
      )}
      {!includeHolidays && preview.holidaysSkipped.length > 0 && (
        <p className="text-[12px] text-text-3">
          Salteamos {preview.holidaysSkipped.length}{' '}
          {preview.holidaysSkipped.length === 1 ? 'feriado' : 'feriados'}:{' '}
          {preview.holidaysSkipped
            .slice(0, 4)
            .map(
              (date) =>
                `${formatDateOnly(date.date)}${date.name ? ` (${date.name})` : ''}`,
            )
            .join(', ')}
          {preview.holidaysSkipped.length > 4
            ? ` … y ${preview.holidaysSkipped.length - 4} más`
            : ''}
          .
        </p>
      )}
      {preview.openEnded && (
        <p className="text-[12px] text-text-3">
          Sin fecha de fin: la app va agregando los siguientes sola, cada día,
          para tener siempre cargados los próximos 12 meses.
        </p>
      )}
    </div>
  )
}

interface AgendaRepeatFieldsProps {
  idPrefix: string
  /** Fecha del evento (`YYYY-MM-DD`): en «Por semana» es la primera fecha. */
  startDay: string
  value: RepeatFormState
  onChange: (next: RepeatFormState) => void
  plan: RepeatPlan
}

const MODE_OPTIONS = [
  { value: 'weekly', label: 'Por semana' },
  { value: 'days', label: 'Días sueltos' },
] as const

/**
 * Regla de repetición de un evento (P45, D-13 a D-16): «Por semana» (días de
 * la semana y semanas del mes con los mismos controles que «Repetir este
 * turno», «Hasta» o «Sin fecha de fin») o «Días sueltos» (se marcan en un
 * calendario, hasta 100). Componente controlado; la vista previa va debajo.
 */
function AgendaRepeatFields({
  idPrefix,
  startDay,
  value,
  onChange,
  plan,
}: AgendaRepeatFieldsProps) {
  const patch = (next: Partial<RepeatFormState>) =>
    onChange({ ...value, ...next })
  const selectedDates = value.dates
    .map(isoToDate)
    .filter((date): date is Date => date !== undefined)

  return (
    <div className="flex flex-col gap-4">
      <SegmentedControl
        aria-label="Cómo se repite"
        options={MODE_OPTIONS}
        value={value.mode}
        onValueChange={(mode) => patch({ mode })}
      />

      {value.mode === 'weekly' ? (
        <>
          <RepeatFields
            idPrefix={idPrefix}
            weekdays={value.weekdays}
            onWeekdaysChange={(weekdays) => patch({ weekdays })}
            weeksMode={value.weeksMode}
            onWeeksModeChange={(weeksMode) => patch({ weeksMode })}
            weeksOfMonth={value.weeksOfMonth}
            onWeeksOfMonthChange={(weeksOfMonth) => patch({ weeksOfMonth })}
          />
          <Field>
            <FieldLabel>Hasta</FieldLabel>
            <DatePicker
              aria-label="Repetir hasta"
              disabled={value.openEnded || !startDay}
              minDate={isoToDate(startDay)}
              maxDate={
                startDay ? isoToDate(maxSeriesEndDate(startDay)) : undefined
              }
              value={isoToDate(value.end)}
              onValueChange={(date) =>
                patch({ end: date ? localDateToIsoDate(date) : '' })
              }
            />
          </Field>
          <label
            htmlFor={`${idPrefix}-open-ended`}
            className="flex items-center gap-2 text-[13px] text-text"
          >
            <Switch
              id={`${idPrefix}-open-ended`}
              checked={value.openEnded}
              onCheckedChange={(openEnded) => patch({ openEnded })}
            />
            Sin fecha de fin
          </label>
          {value.openEnded && (
            <p className="text-[12px] text-text-3">
              La app va agregando los siguientes sola: siempre quedan cargados
              los próximos 12 meses.
            </p>
          )}
        </>
      ) : (
        <Field>
          <FieldLabel>
            <CalendarDays aria-hidden="true" className="size-4" />
            Marcá los días ({value.dates.length} de{' '}
            {AGENDA_SERIES_MAX_CUSTOM_DATES})
          </FieldLabel>
          <div className="self-start rounded-md border border-border">
            <Calendar
              mode="multiple"
              locale={esDayPicker}
              weekStartsOn={1}
              selected={selectedDates}
              defaultMonth={isoToDate(startDay)}
              max={AGENDA_SERIES_MAX_CUSTOM_DATES}
              className="max-md:[--cell-size:--spacing(10)]"
              onSelect={(dates) =>
                patch({ dates: (dates ?? []).map(localDateToIsoDate).sort() })
              }
            />
          </div>
          <p className="text-[12px] text-text-3">
            Podés cambiar de mes con las flechas y seguir marcando días.
          </p>
        </Field>
      )}

      <label
        htmlFor={`${idPrefix}-holidays`}
        className="flex items-center gap-2 text-[13px] text-text"
      >
        <Checkbox
          id={`${idPrefix}-holidays`}
          checked={value.includeHolidays}
          onCheckedChange={(checked) =>
            patch({ includeHolidays: checked === true })
          }
        />
        Incluir feriados
      </label>

      <AgendaRepeatPreview
        plan={plan}
        includeHolidays={value.includeHolidays}
      />
    </div>
  )
}

export { AgendaRepeatFields }
