import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useState } from 'react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { AnnouncementImage } from '@/api/announcements'
import { MediaError } from '@/lib/media/errors'
import type { ProcessedMedia } from '@/lib/media/types'
import type { PreparedImage } from '@/features/announcements/imageFiles'
import { AnnouncementMediaFields } from './AnnouncementMediaFields'

beforeAll(() => {
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})
afterEach(() => vi.restoreAllMocks())

const processed = {
  file: new Blob(['a']),
  thumbnail: new Blob(['t']),
  width: 1280,
  height: 720,
} as ProcessedMedia

function Harness({
  compress,
  existing = [],
  initialVideo = '',
}: {
  compress: (file: Blob) => Promise<ProcessedMedia>
  existing?: AnnouncementImage[]
  initialVideo?: string
}) {
  const [pending, setPending] = useState<PreparedImage[]>([])
  const [removed, setRemoved] = useState<string[]>([])
  const [video, setVideo] = useState(initialVideo)
  return (
    <QueryClientProvider client={new QueryClient()}>
      <AnnouncementMediaFields
        existing={existing}
        removedIds={removed}
        onToggleRemoved={(id) =>
          setRemoved((ids) =>
            ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id],
          )
        }
        pending={pending}
        onPendingChange={setPending}
        videoInput={video}
        onVideoInputChange={setVideo}
        compress={compress}
      />
    </QueryClientProvider>
  )
}

function pick(files: File[]) {
  fireEvent.change(screen.getByTestId('announcement-image-input'), {
    target: { files },
  })
}

describe('AnnouncementMediaFields', () => {
  it('las dos secciones son opcionales y no muestran errores ni recuadros vacíos', () => {
    render(<Harness compress={vi.fn()} />)
    expect(screen.getByText('Agregar imágenes (opcional)')).toBeInTheDocument()
    expect(
      screen.getByText('Agregar video de YouTube (opcional)'),
    ).toBeInTheDocument()
    expect(screen.queryByRole('alert')).toBeNull()
    expect(document.querySelectorAll('img')).toHaveLength(0)
  })

  it('agrega una imagen comprimida y permite quitarla', async () => {
    const compress = vi.fn().mockResolvedValue(processed)
    render(<Harness compress={compress} />)
    pick([new File(['x'], 'a.jpg', { type: 'image/jpeg' })])
    expect(await screen.findByAltText('Imagen nueva 1')).toBeInTheDocument()
    fireEvent.click(
      screen.getByRole('button', { name: /Quitar imagen nueva 1/ }),
    )
    expect(screen.queryByAltText('Imagen nueva 1')).toBeNull()
  })

  it('un HEIC que no se puede abrir muestra el mensaje de HEIC', async () => {
    const compress = vi
      .fn()
      .mockRejectedValue(new MediaError('image_unreadable'))
    render(<Harness compress={compress} />)
    pick([new File(['x'], 'a.heic', { type: 'image/heic' })])
    expect(
      await screen.findByText(
        'Esta foto está en formato HEIC. Subila desde el celular o convertila a JPG',
      ),
    ).toBeInTheDocument()
  })

  it('no deja pasar de 3 imágenes', async () => {
    const compress = vi.fn().mockResolvedValue(processed)
    render(<Harness compress={compress} />)
    pick(
      [1, 2, 3, 4].map(
        (n) => new File(['x'], `${n}.jpg`, { type: 'image/jpeg' }),
      ),
    )
    await waitFor(() =>
      expect(screen.getAllByAltText(/Imagen nueva/)).toHaveLength(3),
    )
    expect(
      screen.getByText('Un anuncio puede tener hasta 3 imágenes.'),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Elegir imágenes/ }),
    ).toBeDisabled()
  })

  it('un enlace que no es de YouTube se rechaza y uno válido muestra la vista previa', () => {
    render(<Harness compress={vi.fn()} />)
    const input = screen.getByLabelText('Agregar video de YouTube (opcional)')
    fireEvent.change(input, { target: { value: 'https://vimeo.com/123' } })
    expect(
      screen.getByText('Por ahora solo se aceptan videos de YouTube'),
    ).toBeInTheDocument()
    fireEvent.change(input, {
      target: { value: 'https://youtu.be/dQw4w9WgXcQ' },
    })
    expect(
      screen.queryByText('Por ahora solo se aceptan videos de YouTube'),
    ).toBeNull()
    expect(
      screen.getByAltText('Vista previa del video').getAttribute('src'),
    ).toBe('https://i.ytimg.com/vi/dQw4w9WgXcQ/hqdefault.jpg')
    fireEvent.click(screen.getByRole('button', { name: 'Quitar video' }))
    expect(screen.queryByAltText('Vista previa del video')).toBeNull()
  })
})
