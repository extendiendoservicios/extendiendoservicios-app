import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api/announcements'
import type { AnnouncementImage } from '@/api/announcements'
import { AnnouncementMedia } from './AnnouncementMedia'

function image(n: number, thumb = true): AnnouncementImage {
  return {
    id: `img${n}`,
    storagePath: `a1/${n}.jpg`,
    thumbPath: thumb ? `a1/${n}_thumb.jpg` : null,
    width: 1280,
    height: 720,
    sizeBytes: 1000,
    position: n,
  }
}

function renderMedia(ui: React.ReactNode) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>{ui}</QueryClientProvider>,
  )
}

afterEach(() => vi.restoreAllMocks())

describe('AnnouncementMedia', () => {
  it('sin imágenes ni video no dibuja nada ni firma nada', () => {
    const sign = vi.spyOn(api, 'signAnnouncementPaths')
    const { container } = renderMedia(
      <AnnouncementMedia title="Aviso" images={[]} videoId={null} />,
    )
    expect(container).toBeEmptyDOMElement()
    expect(sign).not.toHaveBeenCalled()
  })

  it('firma las miniaturas (o la imagen si no hay miniatura) y no la completa', async () => {
    const sign = vi
      .spyOn(api, 'signAnnouncementPaths')
      .mockImplementation((paths) =>
        Promise.resolve(new Map(paths.map((p) => [p, `https://signed/${p}`]))),
      )
    renderMedia(
      <AnnouncementMedia
        title="Aviso"
        images={[image(0), image(1, false)]}
        videoId={null}
      />,
    )
    await waitFor(() =>
      expect(document.querySelectorAll('img')).toHaveLength(2),
    )
    const srcs = Array.from(document.querySelectorAll('img')).map((i) =>
      i.getAttribute('src'),
    )
    expect(srcs).toEqual([
      'https://signed/a1/0_thumb.jpg',
      'https://signed/a1/1.jpg',
    ])
    expect(sign).toHaveBeenCalledTimes(1)
    expect(sign).toHaveBeenCalledWith(['a1/0_thumb.jpg', 'a1/1.jpg'])
  })

  it('la imagen completa se firma recién al tocar la miniatura', async () => {
    const sign = vi
      .spyOn(api, 'signAnnouncementPaths')
      .mockImplementation((paths) =>
        Promise.resolve(new Map(paths.map((p) => [p, `https://signed/${p}`]))),
      )
    renderMedia(
      <AnnouncementMedia title="Aviso" images={[image(0)]} videoId={null} />,
    )
    const button = await screen.findByRole('button', { name: /Ver Imagen 1/ })
    fireEvent.click(button)
    await waitFor(() => expect(sign).toHaveBeenCalledWith(['a1/0.jpg']))
  })

  it('el video muestra la miniatura de YouTube y monta el reproductor solo al tocar', () => {
    renderMedia(
      <AnnouncementMedia title="Aviso" images={[]} videoId="dQw4w9WgXcQ" />,
    )
    expect(document.querySelector('iframe')).toBeNull()
    expect(document.querySelector('img')?.getAttribute('src')).toBe(
      'https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg',
    )
    fireEvent.click(screen.getByRole('button', { name: 'Ver video' }))
    const frame = document.querySelector('iframe')
    expect(frame?.getAttribute('src')).toContain(
      'https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ',
    )
    expect(frame?.getAttribute('title')).toContain('Aviso')
    expect(frame?.getAttribute('allow')).toContain('fullscreen')
  })
})
