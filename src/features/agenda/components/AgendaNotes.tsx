import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'
import { Plus } from 'lucide-react'
import { toast } from 'sonner'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { AGENDA_TEXT_MAX_LENGTH, type AgendaItem } from '@/api/agenda'
import { isApiError } from '@/api/errors'
import { useAuth } from '@/features/auth/AuthProvider'
import { useAgendaPanelState } from '../agendaPanelPreference'
import { agendaBlockStyle, noteVisibleFill } from '../agendaColors'
import { notesOf } from '../agendaMonth'
import { useSaveAgendaItemMutation } from '../queries'
import { AgendaCollapseButton } from './AgendaCollapseButton'
import { AgendaColorPicker } from './AgendaColorPicker'
import {
  AgendaDeleteIconButton,
  AgendaDuplicateIconButton,
  AgendaResolvedIconButton,
  AgendaShareIconButton,
} from './AgendaItemActions'
import { AgendaSharedIndicator } from './AgendaSharedIndicator'

interface AgendaNotesProps {
  items: AgendaItem[]
  /** Primer día del mes (`YYYY-MM-01`). */
  month: string
}

function useSaveNote(month: string) {
  const save = useSaveAgendaItemMutation()
  return {
    pending: save.isPending,
    saveNote: (input: {
      id: string | null
      body: string
      borderColor: number | null
      fillColor: number | null
      onDone?: () => void
    }) => {
      save.mutate(
        {
          id: input.id,
          kind: 'nota',
          month,
          fields: { body: input.body },
          borderColor: input.borderColor,
          fillColor: input.fillColor,
        },
        {
          onSuccess: () => input.onDone?.(),
          onError: (error) =>
            toast.error(
              isApiError(error) ? error.message : 'No pudimos guardar la nota.',
            ),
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
      className="min-h-0 resize-none overflow-hidden bg-surface px-2 py-1 text-text"
    />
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
      body: next,
      borderColor: item.borderColor,
      fillColor: item.fillColor,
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
      body: next,
      borderColor: item.borderColor,
      fillColor: item.fillColor,
    })
  }

  return (
    <li
      className="flex flex-col gap-1 rounded-md border border-border bg-surface p-1.5"
      style={agendaBlockStyle(item.borderColor, noteVisibleFill(item))}
      data-testid="agenda-note"
    >
      <div className="flex items-start gap-2">
        <span aria-hidden="true" className="pt-1.5 text-[14px] leading-none">
          •
        </span>
        <AutoTextarea
          aria-label="Texto de la nota"
          value={text}
          maxLength={AGENDA_TEXT_MAX_LENGTH}
          onChange={(event) => setText(event.target.value)}
          onBlur={commitText}
        />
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
        <AgendaResolvedIconButton item={item} />
        <AgendaColorPicker
          iconOnly
          value={{ border: item.borderColor, fill: noteVisibleFill(item) }}
          onChange={(next) =>
            saveNote({
              id: item.id,
              body: item.body ?? '',
              borderColor: next.border,
              fillColor: next.fill,
            })
          }
        />
        <AgendaDuplicateIconButton item={item} />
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
