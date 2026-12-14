import { useEffect, useMemo, useRef, useState } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  ANNOUNCEMENT_IMAGES_MAX,
  type AnnouncementImage,
} from '@/api/announcements'
import { useAnnouncementThumbUrls } from '@/features/announcements/queries'
import {
  IMAGE_ACCEPT,
  IMAGES_LIMIT_MESSAGE,
  prepareAnnouncementImage,
  type CompressFn,
  type PreparedImage,
} from '@/features/announcements/imageFiles'
import {
  YOUTUBE_ONLY_MESSAGE,
  parseYoutubeId,
  youtubeThumbnailUrl,
} from '@/features/announcements/youtube'

/** Mensaje de error del campo de video según lo escrito (`null` si está bien o vacío). */
export function videoInputError(value: string): string | null {
  if (value.trim() === '') return null
  return parseYoutubeId(value) ? null : YOUTUBE_ONLY_MESSAGE
}

async function defaultCompress(file: Blob) {
  const { compressImage } = await import('@/lib/media/compressImage')
  return compressImage(file)
}

interface Props {
  /** Imágenes ya guardadas (edición). */
  existing: AnnouncementImage[]
  /** Ids de las guardadas marcadas para quitar al guardar. */
  removedIds: string[]
  onToggleRemoved: (id: string) => void
  /** Imágenes nuevas, ya comprimidas, que se suben al guardar. */
  pending: PreparedImage[]
  onPendingChange: (next: PreparedImage[]) => void
  /** Enlace de YouTube tal como lo escribió la persona. */
  videoInput: string
  onVideoInputChange: (value: string) => void
  /** Reemplazable en tests. */
  compress?: CompressFn
}

/**
 * Secciones opcionales del formulario de anuncios (P44, D-10, D-13 y D-16a):
 * «Agregar imágenes (opcional)» y «Agregar video de YouTube (opcional)».
 * No exigen nada: sin imágenes ni video el anuncio se guarda como siempre.
 */
export function AnnouncementMediaFields({
  existing,
  removedIds,
  onToggleRemoved,
  pending,
  onPendingChange,
  videoInput,
  onVideoInputChange,
  compress = defaultCompress,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: urls } = useAnnouncementThumbUrls(existing)

  const kept = existing.filter((image) => !removedIds.includes(image.id))
  const total = kept.length + pending.length
  const videoError = videoInputError(videoInput)
  const videoId = parseYoutubeId(videoInput)

  const pendingUrls = useMemo(
    () => pending.map((item) => URL.createObjectURL(item.media.thumbnail)),
    [pending],
  )
  useEffect(
    () => () => pendingUrls.forEach((url) => URL.revokeObjectURL(url)),
    [pendingUrls],
  )

  async function handleFiles(files: FileList | null) {
    if (!files || files.length === 0) return
    setError(null)
    setBusy(true)
    const next = [...pending]
    let room = ANNOUNCEMENT_IMAGES_MAX - total
    try {
      for (const file of Array.from(files)) {
        if (room <= 0) {
          setError(IMAGES_LIMIT_MESSAGE)
          break
        }
        try {
          const media = await prepareAnnouncementImage(file, compress)
          next.push({ key: crypto.randomUUID(), media })
          room -= 1
        } catch (cause) {
          setError(cause instanceof Error ? cause.message : String(cause))
        }
      }
      onPendingChange(next)
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <div className="flex flex-col gap-4 rounded-lg border border-border bg-surface p-5">
      <Field data-invalid={Boolean(error) || undefined}>
        <FieldLabel>Agregar imágenes (opcional)</FieldLabel>
        <p className="text-[11px] text-text-3">
          Hasta {ANNOUNCEMENT_IMAGES_MAX} imágenes JPG, PNG o WebP. Se achican
          solas antes de subirlas.
        </p>
        {(kept.length > 0 || pending.length > 0) && (
          <ul className="grid grid-cols-3 gap-2">
            {existing.map((image, index) => {
              const removed = removedIds.includes(image.id)
              const url = urls?.get(image.thumbPath ?? image.storagePath)
              return (
                <li key={image.id} className="flex flex-col gap-1">
                  <div
                    className={`aspect-square overflow-hidden rounded-md border border-border bg-surface-2 ${removed ? 'opacity-40' : ''}`}
                  >
                    {url && (
                      <img
                        src={url}
                        alt={`Imagen ${index + 1}`}
                        className="size-full object-cover"
                      />
                    )}
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    icon={Trash2}
                    onClick={() => onToggleRemoved(image.id)}
                  >
                    {removed ? 'Deshacer' : `Quitar imagen ${index + 1}`}
                  </Button>
                </li>
              )
            })}
            {pending.map((item, index) => (
              <li key={item.key} className="flex flex-col gap-1">
                <div className="aspect-square overflow-hidden rounded-md border border-border bg-surface-2">
                  <img
                    src={pendingUrls[index]}
                    alt={`Imagen nueva ${index + 1}`}
                    className="size-full object-cover"
                  />
                </div>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  icon={Trash2}
                  onClick={() =>
                    onPendingChange(pending.filter((p) => p.key !== item.key))
                  }
                >
                  {`Quitar imagen nueva ${index + 1}`}
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div>
          <input
            ref={inputRef}
            type="file"
            accept={IMAGE_ACCEPT}
            multiple
            hidden
            data-testid="announcement-image-input"
            onChange={(event) => void handleFiles(event.target.files)}
          />
          <Button
            type="button"
            variant="ghost"
            icon={ImagePlus}
            loading={busy}
            disabled={total >= ANNOUNCEMENT_IMAGES_MAX}
            onClick={() => inputRef.current?.click()}
          >
            Elegir imágenes
          </Button>
        </div>
        {error && <FieldError>{error}</FieldError>}
      </Field>

      <Field data-invalid={Boolean(videoError) || undefined}>
        <FieldLabel htmlFor="announcement-video">
          Agregar video de YouTube (opcional)
        </FieldLabel>
        <Input
          id="announcement-video"
          inputMode="url"
          placeholder="Pegá el enlace del video"
          value={videoInput}
          aria-invalid={Boolean(videoError)}
          onChange={(event) => onVideoInputChange(event.target.value)}
        />
        {videoError && <FieldError>{videoError}</FieldError>}
        {videoId && (
          <div className="flex items-center gap-3">
            <img
              src={youtubeThumbnailUrl(videoId)}
              alt="Vista previa del video"
              className="aspect-video w-40 rounded-md border border-border object-cover"
            />
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => onVideoInputChange('')}
            >
              Quitar video
            </Button>
          </div>
        )}
      </Field>
    </div>
  )
}
