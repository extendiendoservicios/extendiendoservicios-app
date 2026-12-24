import { useState } from 'react'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { isApiError } from '@/api/errors'
import type { AgendaItem } from '@/api/agenda'
import { monthStartIso } from '../agendaMonth'
import {
  createdSeriesToast,
  defaultRepeatState,
  repeatStateToRule,
  type RepeatFormState,
} from '../agendaSeries'
import {
  useCreateAgendaSeriesMutation,
  useSaveAgendaItemMutation,
} from '../queries'
import {
  WORK_TYPE_OPTIONS,
  agendaEventSchema,
  eventItemToValues,
  eventValuesToFields,
  type AgendaEventValues,
} from '../schemas'
import type { AgendaSuggestions } from '../useAgendaSuggestions'
import { AgendaStatusMenu } from './AgendaStatus'
import { AgendaColorPicker } from './AgendaColorPicker'
import { AgendaDeleteButton, AgendaDuplicateButton } from './AgendaItemActions'
import { AgendaRepeatFields, useRepeatPlan } from './AgendaRepeatFields'
import { AgendaSeriesEditScope } from './AgendaSeriesEditScope'
import { AgendaSeriesInfo } from './AgendaSeriesInfo'
import { SuggestInput } from './SuggestInput'

interface AgendaEventEditorProps {
  /** `null` = evento nuevo en `defaultDay`. */
  item: AgendaItem | null
  defaultDay: string
  suggestions: AgendaSuggestions
  /**
   * Se llamó después de guardar (para cerrar el formulario). `null` cuando se
   * creó una serie de eventos repetidos: no hay un único evento guardado.
   */
  onSaved?: (item: AgendaItem | null) => void
  onCancelNew?: () => void
  /** Evento existente: vuelve a la vista de lectura sin guardar. */
  onCancelEdit?: () => void
}

/**
 * Un evento del día (AG-04 y AG-05): Trabajo, Hora, Lugar, Cliente/Persona,
 * Personas y Observación, colores, fecha (para moverlo de día), Resuelto,
 * Duplicar y Eliminar. La edición manda siempre el ítem completo, porque el
 * servidor reemplaza todos los campos.
 *
 * P45: al crear se puede «Repetir este evento» (por semana o en días sueltos,
 * con vista previa). Al editar uno que se repite, si no se cambia la fecha se
 * pregunta «Solo este» o «Este y los siguientes»; cambiar la fecha es siempre
 * «Solo este». «Duplicar al mes siguiente» no se ofrece en esos eventos.
 */
function AgendaEventEditor({
  item,
  defaultDay,
  suggestions,
  onSaved,
  onCancelNew,
  onCancelEdit,
}: AgendaEventEditorProps) {
  const save = useSaveAgendaItemMutation()
  const createSeries = useCreateAgendaSeriesMutation()
  const [repeatOn, setRepeatOn] = useState(false)
  const [repeatState, setRepeatState] = useState<RepeatFormState>(() =>
    defaultRepeatState(defaultDay),
  )
  const [pendingScope, setPendingScope] = useState<AgendaEventValues | null>(
    null,
  )
  const {
    control,
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<AgendaEventValues>({
    resolver: zodResolver(agendaEventSchema),
    defaultValues: item
      ? eventItemToValues(item)
      : {
          workType: '',
          timeText: '',
          place: '',
          clientPerson: '',
          people: '',
          observation: '',
          day: defaultDay,
          borderColor: null,
          fillColor: null,
        },
  })

  const watchedDay = useWatch({ control, name: 'day' }) ?? ''
  const plan = useRepeatPlan(repeatState, watchedDay, repeatOn && !item)
  const repeatBlocked =
    repeatOn && !item && (plan.reason !== null || plan.pending)

  async function onSubmit(values: AgendaEventValues) {
    // Evento que se repite, sin cambiar de fecha: se pregunta el alcance (D-15).
    if (item?.seriesId && values.day === item.day) {
      setPendingScope(values)
      return
    }
    if (repeatOn && !item) {
      try {
        const result = await createSeries.mutateAsync({
          rule: repeatStateToRule(repeatState, values.day),
          fields: eventValuesToFields(values),
          borderColor: values.borderColor,
          fillColor: values.fillColor,
        })
        toast.success(createdSeriesToast(result, false))
        onSaved?.(null)
      } catch (error) {
        toast.error(
          isApiError(error) ? error.message : 'No pudimos repetir el evento.',
        )
      }
      return
    }
    try {
      const saved = await save.mutateAsync({
        id: item?.id ?? null,
        kind: 'evento',
        month: monthStartIso(
          Number(values.day.slice(0, 4)),
          Number(values.day.slice(5, 7)),
        ),
        day: values.day,
        fields: eventValuesToFields(values),
        borderColor: values.borderColor,
        fillColor: values.fillColor,
      })
      toast.success(item ? 'Guardamos los cambios.' : 'Agregamos el evento.')
      if (item) {
        reset(eventItemToValues(saved))
      }
      onSaved?.(saved)
    } catch (error) {
      toast.error(
        isApiError(error) ? error.message : 'No pudimos guardar el evento.',
      )
    }
  }

  const idBase = `agenda-event-${item?.id ?? 'nuevo'}`

  return (
    <form
      noValidate
      onSubmit={(event) => void handleSubmit(onSubmit)(event)}
      aria-label={item ? 'Evento' : 'Evento nuevo'}
      className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-3"
    >
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Field data-invalid={Boolean(errors.workType) || undefined}>
          <FieldLabel htmlFor={`${idBase}-work`}>Trabajo</FieldLabel>
          <Controller
            control={control}
            name="workType"
            render={({ field }) => (
              <SuggestInput
                id={`${idBase}-work`}
                value={field.value}
                onChange={field.onChange}
                suggestions={[...WORK_TYPE_OPTIONS]}
                listAllWhenEmpty
                maxLength={1000}
              />
            )}
          />
          {errors.workType && (
            <FieldError>{errors.workType.message}</FieldError>
          )}
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idBase}-time`}>Hora</FieldLabel>
          <Input
            id={`${idBase}-time`}
            placeholder="Por ejemplo: 8:30"
            maxLength={1000}
            {...register('timeText')}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idBase}-place`}>Lugar</FieldLabel>
          <Controller
            control={control}
            name="place"
            render={({ field }) => (
              <SuggestInput
                id={`${idBase}-place`}
                value={field.value}
                onChange={field.onChange}
                suggestions={suggestions.places}
                maxLength={1000}
              />
            )}
          />
        </Field>
        <Field>
          <FieldLabel htmlFor={`${idBase}-client`}>
            Cliente / Persona
          </FieldLabel>
          <Controller
            control={control}
            name="clientPerson"
            render={({ field }) => (
              <SuggestInput
                id={`${idBase}-client`}
                value={field.value}
                onChange={field.onChange}
                suggestions={suggestions.clients}
                maxLength={1000}
              />
            )}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor={`${idBase}-people`}>Personas</FieldLabel>
          <Controller
            control={control}
            name="people"
            render={({ field }) => (
              <SuggestInput
                id={`${idBase}-people`}
                value={field.value}
                onChange={field.onChange}
                suggestions={suggestions.employees}
                multiple
                placeholder="Separadas por coma"
                maxLength={1000}
              />
            )}
          />
        </Field>
        <Field className="sm:col-span-2">
          <FieldLabel htmlFor={`${idBase}-obs`}>Observación</FieldLabel>
          <Textarea
            id={`${idBase}-obs`}
            maxLength={1000}
            {...register('observation')}
          />
        </Field>
        <Field data-invalid={Boolean(errors.day) || undefined}>
          <FieldLabel htmlFor={`${idBase}-day`}>Fecha</FieldLabel>
          <Input id={`${idBase}-day`} type="date" {...register('day')} />
          {errors.day && <FieldError>{errors.day.message}</FieldError>}
          {item?.seriesId && (
            <p className="text-[12px] text-text-3">
              Si cambiás la fecha, el cambio es solo para este evento.
            </p>
          )}
        </Field>
        <Controller
          control={control}
          name="borderColor"
          render={({ field: borderField }) => (
            <Controller
              control={control}
              name="fillColor"
              render={({ field: fillField }) => (
                <div className="flex items-end">
                  <AgendaColorPicker
                    value={{
                      border: borderField.value,
                      fill: fillField.value,
                    }}
                    onChange={(next) => {
                      borderField.onChange(next.border)
                      fillField.onChange(next.fill)
                    }}
                  />
                </div>
              )}
            />
          )}
        />
      </div>

      {item && <AgendaSeriesInfo item={item} />}

      {!item && (
        <div className="flex min-w-0 flex-col gap-3 rounded-md border border-border p-3 max-md:rounded-none max-md:border-0 max-md:p-0">
          <label
            htmlFor={`${idBase}-repeat`}
            className="flex items-center justify-between gap-3 text-[13px] font-medium text-text"
          >
            Repetir este evento
            <Switch
              id={`${idBase}-repeat`}
              checked={repeatOn}
              onCheckedChange={setRepeatOn}
            />
          </label>
          {repeatOn && (
            <>
              {repeatState.mode === 'days' && (
                <p className="text-[12px] text-text-3">
                  Se crea un evento en cada día que marques; la fecha de arriba
                  no cuenta.
                </p>
              )}
              <AgendaRepeatFields
                idPrefix={`${idBase}-repeat`}
                startDay={watchedDay}
                value={repeatState}
                onChange={setRepeatState}
                plan={plan}
              />
            </>
          )}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {item && <AgendaStatusMenu item={item} />}
        <div className="ml-auto flex flex-wrap items-center gap-2">
          {item && !item.seriesId && <AgendaDuplicateButton item={item} />}
          {item && <AgendaDeleteButton item={item} />}
          {(item ? onCancelEdit : onCancelNew) && (
            <Button
              type="button"
              variant="ghost"
              onClick={item ? onCancelEdit : onCancelNew}
            >
              Cancelar
            </Button>
          )}
          <Button
            type="submit"
            loading={save.isPending || createSeries.isPending}
            disabled={(Boolean(item) && !isDirty) || repeatBlocked}
          >
            {item ? 'Guardar' : repeatOn ? 'Agregar y repetir' : 'Agregar'}
          </Button>
        </div>
      </div>
      {item?.seriesId && (
        <AgendaSeriesEditScope
          item={item}
          values={pendingScope}
          onClose={() => setPendingScope(null)}
          onDone={(saved) => {
            setPendingScope(null)
            if (saved) {
              reset(eventItemToValues(saved))
            }
            onSaved?.(saved)
          }}
        />
      )}
    </form>
  )
}

export { AgendaEventEditor }
