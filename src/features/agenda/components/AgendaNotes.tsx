import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { CalendarDays, Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from '@/components/ui/popover'
import { cn } from 'cn'
import { Textarea } from '@/components/ui/textarea'
import { AGENDA_TEXT_MAX_LENGTH, type AgendaItem } from '@/api/agenda'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAgendaPanelState } from '../agendaPanelPreference'
import { agendaBlockStyle } from '../agendaColors'
import {
  agendaNoteErrorText,
  formatNoteWhen,
  noteHasDates,
  noteWhenOf,
  type NoteWhen,
} from '../agendaNotes'
import { agendaStatusTextClass } from '../agendaStatus'
import { agendaNoteWhenSchema } from '../schemas'
import { notesOf } from '../agendaMonth'
import { useSaveAgendaItemMutation } from '../queries'
import { AgendaCollapseButton } from './AgendaCollapseButton'
import { AgendaColorPicker } from './AgendaColorPicker'
import {
  AgendaDeleteIconButton,
  AgendaDuplicateIconButton,
  AgendaShareIconButton,
} from './AgendaItemActions'
import { AgendaSharedIndicator } from './AgendaSharedIndicator'
import { AgendaStatusIcon, AgendaStatusMenu } from './AgendaStatus'
import { AgendaIconButton } from './AgendaIconButton'

interface AgendaNotesProps {
  items: AgendaItem[]
  /** Primer día del mes (`YYYY-MM-01`). */
  month: string
}

const NO_DATES: NoteWhen = {
  remindFrom: null,
  remindTo: null,
  timeFrom: null,
  timeTo: null,
}

/**
 * Guarda una nota (`save_agenda_item`). La edición reemplaza todo: se mandan
 * siempre el texto, los colores y las fechas. Una nota que ya existe conserva
 * su propio mes (con fechas, el servidor lo deriva de «desde»); una nueva
 * queda en el mes que se está viendo.
 */
function useSaveNote(month: string) {
  const save = useSaveAgendaItemMutation()
  return {
    pending: save.isPending,
    saveNote: (input: {
      id: string | null
      /** Mes de la nota si ya existe. */
      itemMonth?: string
      body: string
      borderColor: number | null
      fillColor: number | null
      when?: NoteWhen
      onDone?: () => void
      onFail?: (message: string) => void
    }) => {
      save.mutate(
        {
          id: input.id,
          kind: 'nota',
          month: input.itemMonth ?? month,
          fields: { body: input.body, ...(input.when ?? NO_DATES) },
          borderColor: input.borderColor,
          fillColor: input.fillColor,
        },
        {
          onSuccess: () => input.onDone?.(),
          onError: (error) => {
            const message = agendaNoteErrorText(
              error,
              'No pudimos guardar la nota.',
            )
            input.onFail?.(message)
            toast.error(message)
          },
        },
      )
    },
  }
}

function fitHeight(element: HTMLTextAreaElement) {
  // Oculto o sin ancho (bloque plegado, panel cerrado): la medida daría 0 y el
  // campo quedaría aplastado (P44, OS-05). Se mide cuando vuelva a verse.
  if (element.clientWidth === 0) {
    return
  }
  element.style.height = 'auto'
  element.style.height = `${element.scrollHeight}px`
}

/**
 * Textarea que crece con el contenido: sin scroll interno (AG-26). Vuelve a
 * medir cuando cambia el texto y cuando cambia su ancho, incluido el paso de
 * oculto a visible (P44, D-17).
 */
function AutoTextarea({
  value,
  className,
  ...props
}: React.ComponentProps<typeof Textarea> & { value: string }) {
  const ref = useRef<HTMLTextAreaElement>(null)
  useLayoutEffect(() => {
    if (ref.current) {
      fitHeight(ref.current)
    }
  }, [value])
  useEffect(() => {
    const element = ref.current
    if (!element || typeof ResizeObserver === 'undefined') {
      return
    }
    let lastWidth = element.clientWidth
    const observer = new ResizeObserver(() => {
      // Solo los cambios de ancho: el alto lo cambia fitHeight y no debe
      // volver a disparar la medida.
      if (element.clientWidth !== lastWidth) {
        lastWidth = element.clientWidth
        fitHeight(element)
      }
    })
    observer.observe(element)
    return () => observer.disconnect()
  }, [])
  return (
    <Textarea
      ref={ref}
      rows={1}
      value={value}
      {...props}
      className={cn(
        'min-h-0 resize-none overflow-hidden bg-surface px-2 py-1 text-text',
        className,
      )}
    />
  )
}

/**
 * Botón de calendario del renglón (D-04): abre un panel con «Recordar desde»,
 * «hasta» y el horario «de» / «a», todo opcional. Valida como el servidor.
 */
function NoteWhenButton({
  item,
  onSave,
}: {
  item: AgendaItem
  onSave: (
    when: NoteWhen,
    handlers: { onDone: () => void; onFail: (message: string) => void },
  ) => void
}) {
  const [open, setOpen] = useState(false)
  const [draft, setDraft] = useState<NoteWhen>(noteWhenOf(item))
  const [error, setError] = useState<string | null>(null)
  const id = useId()

  function handleOpenChange(next: boolean) {
    if (next) {
      setDraft(noteWhenOf(item))
      setError(null)
    }
    setOpen(next)
  }

  function change(key: keyof NoteWhen, value: string) {
    setDraft((current) => ({ ...current, [key]: value === '' ? null : value }))
    setError(null)
  }

  function save(when: NoteWhen) {
    const parsed = agendaNoteWhenSchema.safeParse(when)
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? 'Revisá las fechas.')
      return
    }
    onSave(parsed.data, {
      onDone: () => setOpen(false),
      onFail: setError,
    })
  }

  const hasWhen = noteHasDates(item) || item.timeFrom !== null

  return (
    <Popover open={open} onOpenChange={handleOpenChange}>
      <PopoverTrigger asChild>
        <AgendaIconButton
          icon={CalendarDays}
          aria-label={hasWhen ? 'Cambiar fechas y horario' : 'Fechas y horario'}
          aria-pressed={hasWhen}
        />
      </PopoverTrigger>
      <PopoverContent align="end" className="flex w-[19rem] flex-col gap-3">
        <div className="grid grid-cols-2 gap-2">
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-from`}>Recordar desde</Label>
            <Input
              id={`${id}-from`}
              type="date"
              value={draft.remindFrom ?? ''}
              onChange={(event) => change('remindFrom', event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-to`}>Hasta</Label>
            <Input
              id={`${id}-to`}
              type="date"
              value={draft.remindTo ?? ''}
              onChange={(event) => change('remindTo', event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-time-from`}>Horario de</Label>
            <Input
              id={`${id}-time-from`}
              type="time"
              value={draft.timeFrom ?? ''}
              onChange={(event) => change('timeFrom', event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor={`${id}-time-to`}>Horario a</Label>
            <Input
              id={`${id}-time-to`}
              type="time"
              value={draft.timeTo ?? ''}
              onChange={(event) => change('timeTo', event.target.value)}
            />
          </div>
        </div>
        <p className="text-[11.5px] text-text-3">
          Todo es opcional. Sin «hasta», la nota se recuerda desde esa fecha en
          adelante, hasta que la resuelvas, la canceles o la elimines.
        </p>
        {error && (
          <p role="alert" className="text-[12px] font-medium text-danger">
            {error}
          </p>
        )}
        <div className="flex justify-between gap-2">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            disabled={!hasWhen && !draft.remindFrom && !draft.timeFrom}
            onClick={() => save({ ...NO_DATES })}
          >
            Quitar fechas
          </Button>
          <Button type="button" size="sm" onClick={() => save(draft)}>
            Guardar
          </Button>
        </div>
      </PopoverContent>
    </Popover>
  )
}

/** Un renglón con viñeta, check y texto editable en el mismo lugar (AG-10). */
function NoteRow({ item, month }: { item: AgendaItem; month: string }) {
  const [text, setText] = useState(item.body ?? '')
  // Última versión del servidor que ya reflejamos: base para saber si hay edición local.
  const [syncedBody, setSyncedBody] = useState(item.body)
  const [conflict, setConflict] = useState(false)
  const { saveNote } = useSaveNote(month)

  // Si otra persona cambia la nota (ajuste durante el render): se refleja salvo
  // que se esté escribiendo en ella (P42.3, D-13). Si el texto local ya coincide
  // con la versión nueva (por ejemplo, la que acabamos de guardar), solo se sincroniza.
  if (item.body !== syncedBody) {
    const hasLocalEdit = text !== (syncedBody ?? '')
    if (!hasLocalEdit || text.trim() === (item.body ?? '')) {
      setSyncedBody(item.body)
      setText(item.body ?? '')
      setConflict(false)
    }
  }

  function commitText() {
    const next = text.trim()
    if (next === (item.body ?? '')) {
      return
    }
    if (next === '') {
      toast.error('La nota no puede quedar vacía. Para sacarla, eliminala.')
      setText(item.body ?? '')
      return
    }
    // La nota cambió en el servidor mientras se escribía: no se pisa sin avisar.
    if (item.body !== syncedBody) {
      setConflict(true)
      return
    }
    saveNote({
      id: item.id,
      itemMonth: item.month,
      body: next,
      borderColor: item.borderColor,
      fillColor: item.fillColor,
      when: noteWhenOf(item),
    })
  }

  function keepTheirs() {
    setText(item.body ?? '')
    setSyncedBody(item.body)
    setConflict(false)
  }

  function keepMine() {
    const next = text.trim()
    setSyncedBody(item.body)
    setConflict(false)
    saveNote({
      id: item.id,
      itemMonth: item.month,
      body: next,
      borderColor: item.borderColor,
      fillColor: item.fillColor,
      when: noteWhenOf(item),
    })
  }

  const whenLine = formatNoteWhen(noteWhenOf(item))

  return (
    <li
      className="flex flex-col gap-1 rounded-md border border-border bg-surface p-1.5"
      style={agendaBlockStyle(item.borderColor, item.fillColor)}
      data-testid="agenda-note"
    >
      <div className="flex items-start gap-2">
        {item.status === 'pending' ? (
          <span aria-hidden="true" className="pt-1.5 text-[14px] leading-none">
            •
          </span>
        ) : (
          <AgendaStatusIcon status={item.status} className="mt-1.5" />
        )}
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          {whenLine && (
            <p
              data-testid="agenda-note-when"
              className="px-2 text-[11.5px] leading-tight font-medium text-text-2"
            >
              {whenLine}
            </p>
          )}
          <AutoTextarea
            aria-label="Texto de la nota"
            value={text}
            className={agendaStatusTextClass(item.status)}
            maxLength={AGENDA_TEXT_MAX_LENGTH}
            onChange={(event) => setText(event.target.value)}
            onBlur={commitText}
          />
        </div>
        <span className="pt-1.5">
          <AgendaSharedIndicator item={item} />
        </span>
      </div>
      {conflict && (
        <div
          role="alert"
          className="flex flex-wrap items-center gap-2 rounded-sm bg-warning-bg px-2 py-1 text-[12px] text-warning-800"
        >
          <span className="font-semibold">Otra persona cambió esta nota.</span>
          <Button type="button" variant="ghost" size="sm" onClick={keepTheirs}>
            Ver su versión
          </Button>
          <Button type="button" variant="ghost" size="sm" onClick={keepMine}>
            Guardar la mía
          </Button>
        </div>
      )}
      <div className="flex items-center justify-end gap-1 rounded-sm bg-surface/90 px-1 text-text">
        <AgendaStatusMenu item={item} />
        <NoteWhenButton
          item={item}
          onSave={(when, handlers) =>
            saveNote({
              id: item.id,
              itemMonth: item.month,
              body: item.body ?? '',
              borderColor: item.borderColor,
              fillColor: item.fillColor,
              when,
              ...handlers,
            })
          }
        />
        <AgendaColorPicker
          iconOnly
          value={{ border: item.borderColor, fill: item.fillColor }}
          onChange={(next) =>
            saveNote({
              id: item.id,
              itemMonth: item.month,
              body: item.body ?? '',
              borderColor: next.border,
              fillColor: next.fill,
              when: noteWhenOf(item),
            })
          }
        />
        {!noteHasDates(item) && <AgendaDuplicateIconButton item={item} />}
        <AgendaShareIconButton item={item} />
        <AgendaDeleteIconButton item={item} />
      </div>
    </li>
  )
}

/** Renglón nuevo: Enter o salir del campo con texto lo agrega. */
function NewNoteRow({
  month,
  onClose,
}: {
  month: string
  onClose: () => void
}) {
  const [text, setText] = useState('')
  const { saveNote, pending } = useSaveNote(month)

  function commit() {
    const body = text.trim()
    if (body === '') {
      onClose()
      return
    }
    saveNote({
      id: null,
      body,
      borderColor: null,
      fillColor: null,
      onDone: onClose,
    })
  }

  return (
    <li className="flex items-start gap-2 rounded-md border border-border-strong bg-surface p-2">
      <span aria-hidden="true" className="pt-1.5 text-[14px] leading-none">
        •
      </span>
      <Input
        ref={(element) => element?.focus()}
        aria-label="Nota nueva"
        placeholder="Escribí la nota y apretá Enter"
        value={text}
        disabled={pending}
        maxLength={AGENDA_TEXT_MAX_LENGTH}
        onChange={(event) => setText(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.currentTarget.blur()
          } else if (event.key === 'Escape') {
            setText('')
            onClose()
          }
        }}
      />
    </li>
  )
}

/**
 * «Notas» (AG-10): renglones con viñeta y check, con «Agregar». La edición es
 * en el mismo renglón.
 */
function AgendaNotes({ items, month }: AgendaNotesProps) {
  const notes = notesOf(items)
  const [adding, setAdding] = useState(false)
  const auth = useAuth()
  const bodyId = useId()
  const { expanded, toggle, setExpanded } = useAgendaPanelState(
    'notes',
    auth.userId,
  )

  // AH-15: con el bloque plegado, «Agregar» lo despliega y abre el renglón.
  function startAdding() {
    setExpanded(true)
    setAdding(true)
  }

  return (
    <section
      aria-label="Notas"
      className="flex flex-col gap-2 rounded-lg border border-border bg-surface p-3"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-[14px] font-semibold text-text">Notas</h2>
        <div className="flex items-center gap-1">
          <AgendaCollapseButton
            expanded={expanded}
            onToggle={toggle}
            controlsId={bodyId}
            collapseLabel="Plegar las notas"
            expandLabel="Desplegar las notas"
          />
          <Button
            type="button"
            variant="ghost"
            size="sm"
            icon={Plus}
            onClick={startAdding}
          >
            Agregar
          </Button>
        </div>
      </div>
      <div id={bodyId} hidden={!expanded} className="flex flex-col gap-2">
        {notes.length === 0 && !adding && (
          <p className="text-[12.5px] text-text-3">Todavía no hay notas.</p>
        )}
        <ul className="flex flex-col gap-2">
          {notes.map((note) => (
            <NoteRow key={note.id} item={note} month={month} />
          ))}
          {adding && (
            <NewNoteRow month={month} onClose={() => setAdding(false)} />
          )}
        </ul>
      </div>
    </section>
  )
}

export { AgendaNotes }
