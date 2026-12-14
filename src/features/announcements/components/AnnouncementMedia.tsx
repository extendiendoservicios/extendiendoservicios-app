import { useState } from 'react'
import { Play } from 'lucide-react'
import { MediaViewer } from '@/components/media/MediaViewer'
import type { MediaItem } from '@/components/media/types'
import { signAnnouncementPaths } from '@/api/announcements'
import type { AnnouncementImage } from '@/api/announcements'
import { useAnnouncementThumbUrls } from '@/features/announcements/queries'
import {
  youtubeEmbedUrl,
  youtubeThumbnailUrl,
} from '@/features/announcements/youtube'

/**
 * Imágenes y video de un anuncio (P44, D-12 y D-14), para el detalle de
 * administración, la tarjeta del celular y el cartel de la portada.
 *
 * Son opcionales (D-16a): sin imágenes ni video no dibuja nada. Las imágenes
 * son miniaturas; la completa se firma y descarga recién al tocar, en el visor
 * de fotos. El video muestra la miniatura de YouTube con «Ver video» y monta
 * el reproductor solo al tocar.
 */
export function AnnouncementMedia({
  title,
  images,
  videoId,
}: {
  title: string
  images: AnnouncementImage[]
  videoId: string | null
}) {
  if (images.length === 0 && !videoId) return null
  return (
    <div className="mt-3 flex flex-col gap-3" data-testid="announcement-media">
      {images.length > 0 && <ImageThumbs title={title} images={images} />}
      {videoId && <YoutubeVideo videoId={videoId} title={title} />}
    </div>
  )
}

function ImageThumbs({
  title,
  images,
}: {
  title: string
  images: AnnouncementImage[]
}) {
  const { data: urls } = useAnnouncementThumbUrls(images)
  const [viewerIndex, setViewerIndex] = useState<number | null>(null)

  const items: MediaItem[] = images.map((image, index) => ({
    id: image.id,
    kind: 'photo',
    thumbUrl: urls?.get(image.thumbPath ?? image.storagePath) ?? null,
    url: null,
    label: `Imagen ${index + 1} de ${images.length} del anuncio ${title}`,
  }))

  async function resolveUrl(item: MediaItem): Promise<string> {
    const image = images.find((candidate) => candidate.id === item.id)
    if (!image) throw new Error('Imagen no encontrada')
    const map = await signAnnouncementPaths([image.storagePath])
    const url = map.get(image.storagePath)
    if (!url) throw new Error('No pudimos abrir la imagen')
    return url
  }

  return (
    <>
      <ul className="grid grid-cols-3 gap-2">
        {items.map((item, index) => (
          <li key={item.id}>
            <button
              type="button"
              aria-label={`Ver ${item.label}`}
              onClick={() => setViewerIndex(index)}
              className="block aspect-square w-full overflow-hidden rounded-md border border-border bg-surface-2 outline-none focus-visible:ring-3 focus-visible:ring-ring"
            >
              {item.thumbUrl && (
                <img
                  src={item.thumbUrl}
                  alt=""
                  loading="lazy"
                  className="size-full object-cover"
                />
              )}
            </button>
          </li>
        ))}
      </ul>
      <MediaViewer
        open={viewerIndex !== null}
        onOpenChange={(open) => {
          if (!open) setViewerIndex(null)
        }}
        items={items}
        index={viewerIndex ?? 0}
        onIndexChange={setViewerIndex}
        resolveUrl={resolveUrl}
      />
    </>
  )
}

/** Miniatura con «Ver video»; el iframe se monta recién al tocar (D-14). */
export function YoutubeVideo({
  videoId,
  title,
}: {
  videoId: string
  title: string
}) {
  const [playing, setPlaying] = useState(false)
  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-md border border-border bg-black">
      {playing ? (
        <iframe
          src={`${youtubeEmbedUrl(videoId)}?autoplay=1&rel=0`}
          title={`Video del anuncio: ${title}`}
          allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture; fullscreen"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="absolute inset-0 size-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          aria-label="Ver video"
          className="group absolute inset-0 flex size-full items-center justify-center outline-none focus-visible:ring-3 focus-visible:ring-ring"
        >
          <img
            src={youtubeThumbnailUrl(videoId)}
            alt=""
            loading="lazy"
            className="absolute inset-0 size-full object-cover"
          />
          <span className="relative inline-flex min-h-11 items-center gap-2 rounded-full bg-black/70 px-4 text-[13px] font-semibold text-white group-hover:bg-black/80">
            <Play aria-hidden="true" className="size-4 fill-current" />
            Ver video
          </span>
        </button>
      )}
    </div>
  )
}
