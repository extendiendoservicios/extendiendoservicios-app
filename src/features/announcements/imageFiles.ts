import { ANNOUNCEMENT_IMAGES_MAX } from '@/api/announcements'
import { MediaError } from '@/lib/media/errors'
import type { ProcessedMedia } from '@/lib/media/types'

/**
 * Elección de imágenes de un anuncio (P44, D-10): JPG, PNG y WebP; HEIC solo
 * si el navegador logra abrirlo (celular). Se comprimen a 1280 px con la misma
 * función de la evidencia.
 */

export const HEIC_MESSAGE =
  'Esta foto está en formato HEIC. Subila desde el celular o convertila a JPG'
export const UNSUPPORTED_IMAGE_MESSAGE =
  'Elegí una imagen en formato JPG, PNG o WebP.'
export const IMAGES_LIMIT_MESSAGE = `Un anuncio puede tener hasta ${ANNOUNCEMENT_IMAGES_MAX} imágenes.`

const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

/** Valor del atributo `accept` del selector de archivos. */
export const IMAGE_ACCEPT =
  'image/jpeg,image/png,image/webp,image/heic,image/heif,.heic,.heif'

export function isHeicFile(file: { type: string; name: string }): boolean {
  return /^image\/hei[cf]$/i.test(file.type) || /\.hei[cf]$/i.test(file.name)
}

export type ImageFileKind = 'ok' | 'heic' | 'unsupported'

export function classifyImageFile(file: {
  type: string
  name: string
}): ImageFileKind {
  if (isHeicFile(file)) return 'heic'
  if (ACCEPTED_TYPES.has(file.type.toLowerCase())) return 'ok'
  if (file.type === '' && /\.(jpe?g|png|webp)$/i.test(file.name)) return 'ok'
  return 'unsupported'
}

export type CompressFn = (file: Blob) => Promise<ProcessedMedia>

export interface PreparedImage {
  /** Identificador local, para la lista y para quitarla. */
  key: string
  media: ProcessedMedia
}

/**
 * Valida y comprime un archivo. Lanza `Error` con el mensaje listo para
 * mostrar. Un HEIC que el navegador no puede abrir da el mensaje de HEIC.
 */
export async function prepareAnnouncementImage(
  file: File,
  compress: CompressFn,
): Promise<ProcessedMedia> {
  const kind = classifyImageFile(file)
  if (kind === 'unsupported') throw new Error(UNSUPPORTED_IMAGE_MESSAGE)
  try {
    return await compress(file)
  } catch (error) {
    if (kind === 'heic') throw new Error(HEIC_MESSAGE)
    if (error instanceof MediaError) throw new Error(error.message)
    throw new Error('No pudimos leer esa imagen. Probá con otra.')
  }
}
