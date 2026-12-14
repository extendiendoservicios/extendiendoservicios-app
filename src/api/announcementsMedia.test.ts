import { describe, expect, it } from 'vitest'
import { parseAnnouncementImages } from './announcements'

describe('parseAnnouncementImages', () => {
  it('ordena por posición y tolera la miniatura ausente', () => {
    const images = parseAnnouncementImages([
      {
        id: 'b',
        storage_path: 'a/b.jpg',
        thumb_path: null,
        position: 1,
        width: 10,
        height: 5,
        size_bytes: 9,
      },
      {
        id: 'a',
        storage_path: 'a/a.jpg',
        thumb_path: 'a/a_t.jpg',
        position: 0,
        width: 10,
        height: 5,
        size_bytes: 9,
      },
    ])
    expect(images.map((i) => i.id)).toEqual(['a', 'b'])
    expect(images[0]?.thumbPath).toBe('a/a_t.jpg')
    expect(images[1]?.thumbPath).toBeNull()
  })

  it('con null o basura devuelve una lista vacía', () => {
    expect(parseAnnouncementImages(null)).toEqual([])
    expect(parseAnnouncementImages([1, null, { id: 3 }])).toEqual([])
  })
})
