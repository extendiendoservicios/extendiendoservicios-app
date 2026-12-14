import { supabase } from '@/lib/supabase'
import type { Database } from '@/lib/database.types'
import { ApiError, fromPostgrestError } from './errors'

/**
 * `src/api/announcements.ts` (AJ2-03, paquete E, migración
 * `0042_p19_6e_avisos_y_anuncios.sql`): «Avisos y anuncios» de
 * ADMINISTRACIÓN. No tiene relación con `notices.ts` (avisos de demora y
 * ausencia del empleado). Lo que ve y cierra la persona en el celular vive
 * en `myAnnouncements.ts` (paquete móvil).
 *
 * Lecturas por las vistas `v_announcements_admin` y `v_announcement_recipients`
 * (vacías para quien no es dueño o administrador) y escrituras por las RPC
 * `create_announcement`, `update_announcement` y `archive_announcement`. Las
 * RPC devuelven `message` en español y un `hint` estable: alcanza con
 * `fromPostgrestError`.
 */

export type AnnouncementAudience =
  Database['public']['Enums']['announcement_audience']

export type AnnouncementStatus = 'active' | 'expired' | 'archived'

/** Códigos `hint` posibles (guía para quien arma la pantalla). */
export type AnnouncementErrorHint =
  | 'TITLE_REQUIRED'
  | 'TITLE_TOO_LONG'
  | 'BODY_REQUIRED'
  | 'BODY_TOO_LONG'
  | 'AUDIENCE_REQUIRED'
  | 'VISIBLE_UNTIL_IN_PAST'
  | 'RECIPIENTS_REQUIRED'
  | 'RECIPIENT_INVALID'
  | 'ANNOUNCEMENT_NOT_FOUND'
  | 'ANNOUNCEMENT_ARCHIVED'
  | 'INVALID_VIDEO_ID'
  | 'INVALID_IMAGE_PATH'
  | 'INVALID_IMAGE'
  | 'IMAGE_NOT_UPLOADED'
  | 'IMAGES_LIMIT_REACHED'
  | 'IMAGE_ALREADY_ADDED'
  | 'IMAGE_NOT_FOUND'
  | 'FORBIDDEN'

/** Bucket privado de las imágenes de los anuncios (P44, migración 0099). */
export const ANNOUNCEMENT_MEDIA_BUCKET = 'announcement-media'
/** Tope de imágenes por anuncio (D-10). */
export const ANNOUNCEMENT_IMAGES_MAX = 3
/** Vigencia de las URL firmadas de las imágenes. */
export const ANNOUNCEMENT_MEDIA_URL_TTL_SECONDS = 600

/** Mensajes claros para los errores del contrato de imágenes y video (D-10 a D-16). */
export const ANNOUNCEMENT_MEDIA_HINT_MESSAGES: Record<string, string> = {
  INVALID_VIDEO_ID: 'Ese enlace de YouTube no es válido.',
  IMAGES_LIMIT_REACHED: 'Un anuncio puede tener hasta 3 imágenes.',
  IMAGE_ALREADY_ADDED: 'Esa imagen ya estaba agregada al anuncio.',
  IMAGE_NOT_UPLOADED:
    'La imagen no llegó a subirse. Probá de nuevo con una conexión estable.',
  INVALID_IMAGE_PATH: 'No pudimos guardar la imagen. Probá de nuevo.',
  INVALID_IMAGE: 'Esa imagen no se puede usar. Probá con otra.',
  IMAGE_NOT_FOUND: 'Esa imagen ya no está en el anuncio.',
  ANNOUNCEMENT_ARCHIVED: 'El anuncio está archivado y ya no se puede cambiar.',
  ANNOUNCEMENT_NOT_FOUND: 'No encontramos el anuncio.',
}

/** Mensaje para mostrar de un error de imágenes o video: el del servidor, o uno propio según el `hint`. */
export function announcementMediaErrorMessage(
  error: unknown,
  fallback: string,
): string {
  if (error instanceof ApiError) {
    return (
      error.message ||
      ANNOUNCEMENT_MEDIA_HINT_MESSAGES[error.hint ?? ''] ||
      fallback
    )
  }
  return fallback
}

export const ANNOUNCEMENT_TITLE_MAX = 120
export const ANNOUNCEMENT_BODY_MAX = 2000

export const ANNOUNCEMENT_STATUS_LABELS: Record<AnnouncementStatus, string> = {
  active: 'Activo',
  expired: 'Vencido',
  archived: 'Archivado',
}

/** Una imagen de un anuncio (`announcement_images`, ordenada por `position`). */
export interface AnnouncementImage {
  id: string
  storagePath: string
  /** Miniatura; `null` si no se guardó (se usa la imagen completa). */
  thumbPath: string | null
  width: number
  height: number
  sizeBytes: number
  position: number
}

/** Lee la columna `images` (jsonb) de las vistas de anuncios. Tolera `null` y basura. */
export function parseAnnouncementImages(value: unknown): AnnouncementImage[] {
  if (!Array.isArray(value)) return []
  const images: AnnouncementImage[] = []
  for (const raw of value) {
    if (typeof raw !== 'object' || raw === null) continue
    const r = raw as Record<string, unknown>
    if (typeof r.id !== 'string' || typeof r.storage_path !== 'string') continue
    images.push({
      id: r.id,
      storagePath: r.storage_path,
      thumbPath: typeof r.thumb_path === 'string' ? r.thumb_path : null,
      width: Number(r.width ?? 0),
      height: Number(r.height ?? 0),
      sizeBytes: Number(r.size_bytes ?? 0),
      position: Number(r.position ?? 0),
    })
  }
  return images.sort((a, b) => a.position - b.position)
}

/** Una fila de `v_announcements_admin`. */
export interface AnnouncementRow {
  id: string
  title: string
  body: string
  audience: AnnouncementAudience
  /** `yyyy-MM-dd` o `null` (sin vencimiento). */
  visibleUntil: string | null
  createdAt: string
  updatedAt: string | null
  contentUpdatedAt: string
  archivedAt: string | null
  createdBy: string | null
  createdByName: string | null
  status: AnnouncementStatus
  recipientCount: number
  readCount: number
  /** Identificador de YouTube (11 caracteres) o `null`. */
  videoId: string | null
  images: AnnouncementImage[]
}

/** Una fila de `v_announcement_recipients`. */
export interface AnnouncementRecipient {
  profileId: string
  firstName: string
  lastName: string
  roles: string[]
  /** `timestamptz` o `null` si todavía no lo leyó. */
  readAt: string | null
}

export interface AnnouncementInput {
  title: string
  body: string
  audience: AnnouncementAudience
  /** `yyyy-MM-dd` o `null` para sin vencimiento. */
  visibleUntil: string | null
  /** Solo se usa con `audience === 'custom'`. */
  recipientIds: string[]
  /**
   * Video de YouTube (id de 11 caracteres) o `null`. `update_announcement`
   * reemplaza todo: sin valor quita el video, así que se manda siempre el actual.
   */
  videoId: string | null
}

type AdminViewRow = Database['public']['Views']['v_announcements_admin']['Row']

function mapRow(row: AdminViewRow): AnnouncementRow {
  return {
    id: row.id as string,
    title: row.title as string,
    body: row.body as string,
    audience: row.audience as AnnouncementAudience,
    visibleUntil: row.visible_until,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at,
    contentUpdatedAt: row.content_updated_at as string,
    archivedAt: row.archived_at,
    createdBy: row.created_by,
    createdByName: row.created_by_name,
    status: row.status as AnnouncementStatus,
    recipientCount: row.recipient_count ?? 0,
    readCount: row.read_count ?? 0,
    videoId: row.video_id ?? null,
    images: parseAnnouncementImages(row.images),
  }
}

/** Listado (ADM-AN-01). `status` filtra en el servidor; sin él trae todos. */
export async function fetchAnnouncements(
  status?: AnnouncementStatus,
): Promise<AnnouncementRow[]> {
  let query = supabase
    .from('v_announcements_admin')
    .select('*')
    .order('created_at', { ascending: false })
  if (status) {
    query = query.eq('status', status)
  }
  const { data, error } = await query
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).map(mapRow)
}

/** Detalle de uno; `null` si no existe. */
export async function fetchAnnouncement(
  id: string,
): Promise<AnnouncementRow | null> {
  const { data, error } = await supabase
    .from('v_announcements_admin')
    .select('*')
    .eq('id', id)
    .maybeSingle()
  if (error) {
    throw fromPostgrestError(error)
  }
  return data ? mapRow(data) : null
}

/** «Quién lo leyó»: destinatarios actuales con su fecha de lectura. */
export async function fetchAnnouncementRecipients(
  id: string,
): Promise<AnnouncementRecipient[]> {
  const { data, error } = await supabase
    .from('v_announcement_recipients')
    .select('profile_id, first_name, last_name, roles, read_at')
    .eq('announcement_id', id)
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).map((row) => ({
    profileId: row.profile_id as string,
    firstName: row.first_name ?? '',
    lastName: row.last_name ?? '',
    roles: row.roles ?? [],
    readAt: row.read_at,
  }))
}

/** Personas guardadas de un anuncio `custom`, para precargar la edición. */
export async function fetchAnnouncementRecipientIds(
  id: string,
): Promise<string[]> {
  const { data, error } = await supabase
    .from('announcement_recipients')
    .select('profile_id')
    .eq('announcement_id', id)
  if (error) {
    throw fromPostgrestError(error)
  }
  return (data ?? []).map((row) => row.profile_id)
}

/** Solo `custom` manda destinatarios; en el resto el servidor los limpia. */
function recipientsArg(input: AnnouncementInput): string[] | undefined {
  return input.audience === 'custom' ? input.recipientIds : undefined
}

export async function createAnnouncement(
  input: AnnouncementInput,
): Promise<string> {
  const { data, error } = await supabase.rpc('create_announcement', {
    p_title: input.title,
    p_body: input.body,
    p_audience: input.audience,
    p_visible_until: input.visibleUntil ?? undefined,
    p_recipient_ids: recipientsArg(input),
    p_video_id: input.videoId ?? undefined,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  return data.id
}

/** Reemplaza todos los campos: `visibleUntil` en `null` quita el vencimiento. */
export async function updateAnnouncement(
  id: string,
  input: AnnouncementInput,
): Promise<void> {
  const { error } = await supabase.rpc('update_announcement', {
    p_id: id,
    p_title: input.title,
    p_body: input.body,
    p_audience: input.audience,
    p_visible_until: input.visibleUntil ?? undefined,
    p_recipient_ids: recipientsArg(input),
    p_video_id: input.videoId ?? undefined,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/** Idempotente. */
export async function archiveAnnouncement(id: string): Promise<void> {
  const { error } = await supabase.rpc('archive_announcement', { p_id: id })
  if (error) {
    throw fromPostgrestError(error)
  }
}

/** Una imagen ya comprimida, lista para subir. */
export interface AnnouncementImageUpload {
  file: Blob
  thumbnail: Blob
  width: number
  height: number
}

/**
 * Sube la imagen y su miniatura a `announcement-media` en
 * `{announcement_id}/{nombre}` y la registra con `add_announcement_image`.
 * Si el registro falla, borra lo que subió.
 */
export async function uploadAnnouncementImage(
  announcementId: string,
  image: AnnouncementImageUpload,
): Promise<void> {
  const name = crypto.randomUUID()
  const path = `${announcementId}/${name}.jpg`
  const thumbPath = `${announcementId}/${name}_thumb.jpg`
  const storage = supabase.storage.from(ANNOUNCEMENT_MEDIA_BUCKET)

  const main = await storage.upload(path, image.file, {
    contentType: 'image/jpeg',
  })
  if (main.error) {
    throw new ApiError('No pudimos subir la imagen. Revisá tu conexión.', null)
  }
  const thumb = await storage.upload(thumbPath, image.thumbnail, {
    contentType: 'image/jpeg',
  })
  const hasThumb = !thumb.error

  const { error } = await supabase.rpc('add_announcement_image', {
    p_announcement_id: announcementId,
    p_storage_path: path,
    p_width: image.width,
    p_height: image.height,
    p_size_bytes: image.file.size,
    p_thumb_path: hasThumb ? thumbPath : undefined,
  })
  if (error) {
    await storage.remove(hasThumb ? [path, thumbPath] : [path])
    throw fromPostgrestError(error)
  }
}

/** Quita la imagen del anuncio y borra sus archivos de Storage. */
export async function removeAnnouncementImage(imageId: string): Promise<void> {
  const { data, error } = await supabase.rpc('remove_announcement_image', {
    p_image_id: imageId,
  })
  if (error) {
    throw fromPostgrestError(error)
  }
  const paths = [data.storage_path, data.thumb_path].filter(
    (path): path is string => Boolean(path),
  )
  if (paths.length > 0) {
    // Si el borrado falla queda un archivo huérfano sin fila: no se ve en ningún lado.
    await supabase.storage.from(ANNOUNCEMENT_MEDIA_BUCKET).remove(paths)
  }
}

/** Mapa ruta → URL firmada (el bucket es privado). Las que no se firman no aparecen. */
export async function signAnnouncementPaths(
  paths: readonly string[],
  expiresInSeconds = ANNOUNCEMENT_MEDIA_URL_TTL_SECONDS,
): Promise<Map<string, string>> {
  const unique = Array.from(new Set(paths.filter((path) => path !== '')))
  const urls = new Map<string, string>()
  if (unique.length === 0) return urls
  const { data } = await supabase.storage
    .from(ANNOUNCEMENT_MEDIA_BUCKET)
    .createSignedUrls(unique, expiresInSeconds)
  for (const item of data ?? []) {
    if (item.path && item.signedUrl && !item.error) {
      urls.set(item.path, item.signedUrl)
    }
  }
  return urls
}
