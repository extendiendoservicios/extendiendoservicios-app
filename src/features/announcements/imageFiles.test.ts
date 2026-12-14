import { describe, expect, it, vi } from 'vitest'
import { MediaError } from '@/lib/media/errors'
import type { ProcessedMedia } from '@/lib/media/types'
import {
  HEIC_MESSAGE,
  UNSUPPORTED_IMAGE_MESSAGE,
  classifyImageFile,
  prepareAnnouncementImage,
} from './imageFiles'

const media = { width: 1280 } as ProcessedMedia

describe('imágenes de anuncios', () => {
  it('clasifica los formatos', () => {
    expect(classifyImageFile({ type: 'image/jpeg', name: 'a.jpg' })).toBe('ok')
    expect(classifyImageFile({ type: 'image/png', name: 'a.png' })).toBe('ok')
    expect(classifyImageFile({ type: 'image/webp', name: 'a.webp' })).toBe('ok')
    expect(classifyImageFile({ type: 'image/heic', name: 'a.heic' })).toBe(
      'heic',
    )
    expect(classifyImageFile({ type: '', name: 'IMG_1.HEIC' })).toBe('heic')
    expect(classifyImageFile({ type: 'image/gif', name: 'a.gif' })).toBe(
      'unsupported',
    )
    expect(classifyImageFile({ type: 'application/pdf', name: 'a.pdf' })).toBe(
      'unsupported',
    )
  })

  it('comprime un JPG', async () => {
    const compress = vi.fn().mockResolvedValue(media)
    const file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })
    await expect(prepareAnnouncementImage(file, compress)).resolves.toBe(media)
  })

  it('un HEIC que el navegador no abre da el mensaje de HEIC', async () => {
    const compress = vi
      .fn()
      .mockRejectedValue(new MediaError('image_unreadable'))
    const file = new File(['x'], 'a.heic', { type: 'image/heic' })
    await expect(prepareAnnouncementImage(file, compress)).rejects.toThrow(
      HEIC_MESSAGE,
    )
  })

  it('un HEIC que el navegador sí abre se comprime a JPG', async () => {
    const compress = vi.fn().mockResolvedValue(media)
    const file = new File(['x'], 'a.heic', { type: 'image/heic' })
    await expect(prepareAnnouncementImage(file, compress)).resolves.toBe(media)
  })

  it('rechaza formatos no admitidos sin intentar comprimir', async () => {
    const compress = vi.fn()
    const file = new File(['x'], 'a.gif', { type: 'image/gif' })
    await expect(prepareAnnouncementImage(file, compress)).rejects.toThrow(
      UNSUPPORTED_IMAGE_MESSAGE,
    )
    expect(compress).not.toHaveBeenCalled()
  })
})
