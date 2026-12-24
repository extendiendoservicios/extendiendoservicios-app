import { toast } from 'sonner'
import { isApiError } from '@/api/errors'
import type { AgendaItem } from '@/api/agenda'
import { monthStartIso } from '../agendaMonth'
import { seriesUpdateToast } from '../agendaSeries'
import {
  useSaveAgendaItemMutation,
  useUpdateAgendaSeriesFromMutation,
} from '../queries'
import { eventValuesToFields, type AgendaEventValues } from '../schemas'
import { AgendaSeriesScopeDialog } from './AgendaSeriesScopeDialog'

/**
 * Alcance de una edición de un evento que se repite (P45, D-15). Se abre
 * cuando `values` trae los datos que se quieren guardar. «Solo este» usa
 * `save_agenda_item`; «Este y los siguientes» usa `update_agenda_series_from`,
 * que REEMPLAZA los seis campos y los colores: por eso se manda todo completo.
 * `onDone` recibe el evento guardado (solo en «Solo este») o `null`.
 */
function AgendaSeriesEditScope({
  item,
  values,
  onClose,
  onDone,
}: {
  item: AgendaItem
  values: AgendaEventValues | null
  onClose: () => void
  onDone: (saved: AgendaItem | null) => void
}) {
  const save = useSaveAgendaItemMutation()
  const updateFrom = useUpdateAgendaSeriesFromMutation()

  function fail(error: unknown, fallback: string) {
    toast.error(isApiError(error) ? error.message : fallback)
  }

  function choose(scope: 'one' | 'following') {
    if (!values) {
      return
    }
    if (scope === 'one') {
      save.mutate(
        {
          id: item.id,
          kind: 'evento',
          month: monthStartIso(
            Number(values.day.slice(0, 4)),
            Number(values.day.slice(5, 7)),
          ),
          day: values.day,
          fields: eventValuesToFields(values),
          borderColor: values.borderColor,
          fillColor: values.fillColor,
        },
        {
          onSuccess: (saved) => {
            toast.success('Guardamos los cambios.')
            onDone(saved)
          },
          onError: (error) => fail(error, 'No pudimos guardar el evento.'),
        },
      )
      return
    }
    updateFrom.mutate(
      {
        itemId: item.id,
        fields: eventValuesToFields(values),
        borderColor: values.borderColor,
        fillColor: values.fillColor,
      },
      {
        onSuccess: (result) => {
          toast.success(seriesUpdateToast(result.updated, result.skipped))
          onDone(null)
        },
        onError: (error) => fail(error, 'No pudimos guardar los cambios.'),
      },
    )
  }

  return (
    <AgendaSeriesScopeDialog
      open={values !== null}
      onOpenChange={(open) => {
        if (!open) {
          onClose()
        }
      }}
      title="¿Qué eventos querés cambiar?"
      oneLabel="Solo este"
      followingLabel="Este y los siguientes"
      pending={save.isPending || updateFrom.isPending}
      onChoose={choose}
    />
  )
}

export { AgendaSeriesEditScope }
