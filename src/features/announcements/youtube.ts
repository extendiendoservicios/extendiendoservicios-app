/**
 * Enlaces de YouTube de los anuncios (P44, D-13 y D-14): extrae el
 * identificador de 11 caracteres de los formatos habituales y arma las URL
 * de la miniatura y del reproductor sin cookies.
 */

const VIDEO_ID_PATTERN = /^[A-Za-z0-9_-]{11}$/

export const YOUTUBE_ONLY_MESSAGE =
  'Por ahora solo se aceptan videos de YouTube'

const YOUTUBE_HOSTS = new Set([
  'youtube.com',
  'www.youtube.com',
  'm.youtube.com',
  'music.youtube.com',
])

/** `true` si es un identificador de video válido (11 caracteres). */
export function isYoutubeVideoId(value: string): boolean {
  return VIDEO_ID_PATTERN.test(value)
}

/**
 * Devuelve el id del video de un enlace de YouTube (`watch?v=`, `youtu.be/`,
 * `/shorts/`, `/embed/`, `/live/`, también desde `m.youtube.com`) o `null` si
 * no es un enlace de YouTube con un id válido.
 */
export function parseYoutubeId(input: string): string | null {
  const text = input.trim()
  if (text === '') return null
  const withProtocol = /^[a-z][a-z0-9+.-]*:\/\//i.test(text)
    ? text
    : `https://${text}`
  let url: URL
  try {
    url = new URL(withProtocol)
  } catch {
    return null
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null
  const host = url.hostname.toLowerCase()
  let candidate: string | null = null
  if (host === 'youtu.be' || host === 'www.youtu.be') {
    candidate = url.pathname.split('/')[1] ?? null
  } else if (YOUTUBE_HOSTS.has(host)) {
    const [first, second] = url.pathname.split('/').filter(Boolean)
    if (first === 'watch') {
      candidate = url.searchParams.get('v')
    } else if (
      first === 'shorts' ||
      first === 'embed' ||
      first === 'live' ||
      first === 'v'
    ) {
      candidate = second ?? null
    }
  }
  return candidate && isYoutubeVideoId(candidate) ? candidate : null
}

/** Miniatura de YouTube (la CSP permite `i.ytimg.com`). */
export function youtubeThumbnailUrl(videoId: string): string {
  return `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`
}

/** Reproductor sin cookies. */
export function youtubeEmbedUrl(videoId: string): string {
  return `https://www.youtube-nocookie.com/embed/${videoId}`
}

/** Enlace corto para precargar el campo al editar. */
export function youtubeWatchUrl(videoId: string): string {
  return `https://youtu.be/${videoId}`
}
