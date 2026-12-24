import { useState } from 'react'
import { toast } from 'sonner'
import { isApiError } from '@/api/errors'
import type { AgendaItem } from '@/api/agenda'
import { seriesUpdateToast } from '../agendaSeries'
import {
  useSaveAgendaItemMutation,
  useUpdateAgendaSeriesFromMutation,
} from '../queries'
import { eventItemToValues, eventValuesToFields } from '../schemas'
import { AgendaColorDialog, type AgendaColorValue } from './AgendaColorPicker'
import { AgendaSeriesScopeDialog } from './AgendaSeriesScopeDialog'

/**
 * Colores de un evento que se repite (P45, D-15): se eligen en borrador y, al
 * continuar, se pregunta «Solo este» o «Este y los siguientes». Manda siempre
 * los seis campos completos junto con los colores, porque el servidor
 * (`update_agenda_series_from`) los reemplaza a todos.
 */
function AgendaSeriesColorDialog({
  item,
  open,
  onOpenChange,
}: {
  item: AgendaItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const [chosen, setChosen] = useState<AgendaColorValue | null>(null)
  const save = useSaveAgendaItemMutation()
  const updateFrom = useUpdateAgendaSeriesFromMutation()
  const fields = eventValuesToFields(eventItemToValues(item))

  function fail(error: unknown) {
    toast.error(
      isApiError(error) ? error.message : 'No pudimos guardar los colores.',
    )
  }

  function choose(scope: 'one' | 'following') {
    if (!chosen) {
      return
    }
    if (scope === 'one') {
      save.mutate(
        {
          id: item.id,
          kind: 'evento',
          month: item.month,
          day: item.day ?? undefined,
          fields,
          borderColor: chosen.border,
          fillColor: chosen.fill,
        },
        { onSuccess: () => setChosen(null), onError: fail },
      )
      return
    }
    updateFrom.mutate(
      {
        itemId: item.id,
        fields,
        borderColor: chosen.border,
        fillColor: chosen.fill,
      },
      {
        onSuccess: (result) => {
          toast.success(seriesUpdateToast(result.updated, result.skipped))
          setChosen(null)
        },
        onError: fail,
      },
    )
  }

  return (
    <>
      <AgendaColorDialog
        open={open}
        onOpenChange={onOpenChange}
        value={{ border: item.borderColor, fill: item.fillColor }}
        onChange={setChosen}
        deferred
      />
      <AgendaSeriesScopeDialog
        open={chosen !== null}
        onOpenChange={(next) => {
          if (!next) {
            setChosen(null)
          }
        }}
        title="¿A qué eventos le ponés estos colores?"
        oneLabel="Solo este"
        followingLabel="Este y los siguientes"
        pending={save.isPending || updateFrom.isPending}
        onChoose={choose}
      />
    </>
  )
}

export { AgendaSeriesColorDialog }
