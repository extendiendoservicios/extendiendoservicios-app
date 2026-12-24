import { useState } from 'react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { AgendaItem } from '@/api/agenda'
import { isApiError } from '@/api/errors'
import {
  createdSeriesToast,
  defaultRepeatState,
  repeatStateToRule,
  type RepeatFormState,
} from '../agendaSeries'
import { useCreateAgendaSeriesMutation } from '../queries'
import { AgendaRepeatFields, useRepeatPlan } from './AgendaRepeatFields'

function RepeatDialogBody({
  item,
  onClose,
}: {
  item: AgendaItem
  onClose: () => void
}) {
  const startDay = item.day ?? ''
  const [state, setState] = useState<RepeatFormState>(() =>
    defaultRepeatState(startDay),
  )
  const plan = useRepeatPlan(state, startDay)
  const create = useCreateAgendaSeriesMutation()
  const blocked = plan.reason !== null || plan.pending

  function submit() {
    create.mutate(
      { rule: repeatStateToRule(state, startDay), fromItemId: item.id },
      {
        onSuccess: (result) => {
          toast.success(createdSeriesToast(result, true))
          onClose()
        },
        onError: (error) =>
          toast.error(
            isApiError(error) ? error.message : 'No pudimos repetir el evento.',
          ),
      },
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>Repetir este evento</DialogTitle>
        <DialogDescription>
          Cada repetición es un evento propio: se resuelve, se cancela y se
          pinta por separado. Si el evento está compartido, las repeticiones se
          comparten con las mismas personas.
        </DialogDescription>
      </DialogHeader>
      <AgendaRepeatFields
        idPrefix={`repeat-${item.id}`}
        startDay={startDay}
        value={state}
        onChange={setState}
        plan={plan}
      />
      <DialogFooter>
        <Button type="button" variant="ghost" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          type="button"
          loading={create.isPending}
          disabled={blocked}
          onClick={submit}
        >
          Repetir
        </Button>
      </DialogFooter>
    </>
  )
}

/**
 * «Repetir…» del menú ⋮ de un evento que todavía no se repite (D-13). Solo su
 * autor lo ve. El evento queda como parte de la serie y no se duplica su fecha.
 */
function AgendaRepeatDialog({
  item,
  open,
  onOpenChange,
}: {
  item: AgendaItem
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] grid-cols-[minmax(0,1fr)] overflow-y-auto sm:max-w-lg">
        {open && (
          <RepeatDialogBody item={item} onClose={() => onOpenChange(false)} />
        )}
      </DialogContent>
    </Dialog>
  )
}

export { AgendaRepeatDialog }
