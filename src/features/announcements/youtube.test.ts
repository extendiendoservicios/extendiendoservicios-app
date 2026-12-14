import { describe, expect, it } from 'vitest'
import { parseYoutubeId, youtubeEmbedUrl, youtubeThumbnailUrl } from './youtube'

const ID = 'dQw4w9WgXcQ'

describe('parseYoutubeId', () => {
  it.each([
    `https://www.youtube.com/watch?v=${ID}`,
    `https://youtube.com/watch?v=${ID}&t=42s`,
    `https://www.youtube.com/watch?feature=share&v=${ID}`,
    `https://m.youtube.com/watch?v=${ID}`,
    `https://youtu.be/${ID}`,
    `https://youtu.be/${ID}?si=abc`,
    `https://www.youtube.com/shorts/${ID}`,
    `https://www.youtube.com/embed/${ID}`,
    `youtube.com/watch?v=${ID}`,
    `  https://youtu.be/${ID}  `,
  ])('extrae el id de %s', (url) => {
    expect(parseYoutubeId(url)).toBe(ID)
  })

  it.each([
    '',
    'hola',
    'https://vimeo.com/123456789',
    'https://www.facebook.com/watch?v=dQw4w9WgXcQ',
    'https://www.youtube.com/watch?v=corto',
    'https://www.youtube.com/watch',
    'https://www.youtube.com/channel/UC1234567890',
    'https://evil.com/youtube.com/watch?v=dQw4w9WgXcQ',
    'https://youtube.com.evil.com/watch?v=dQw4w9WgXcQ',
    'javascript:alert(1)',
  ])('rechaza %s', (url) => {
    expect(parseYoutubeId(url)).toBeNull()
  })

  it('arma las URL de la miniatura y del reproductor sin cookies', () => {
    expect(youtubeThumbnailUrl(ID)).toBe(
      `https://i.ytimg.com/vi/${ID}/hqdefault.jpg`,
    )
    expect(youtubeEmbedUrl(ID)).toBe(
      `https://www.youtube-nocookie.com/embed/${ID}`,
    )
  })
})
