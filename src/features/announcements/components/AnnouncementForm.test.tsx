import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router'
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as api from '@/api/announcements'
import { AnnouncementForm } from './AnnouncementForm'

vi.mock('@/features/employees/queries', () => ({
  useEmployeesQuery: () => ({ data: [], isLoading: false }),
}))

afterEach(() => vi.restoreAllMocks())

function renderForm() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  })
  return render(
    <QueryClientProvider client={queryClient}>
      <MemoryRouter>
        <AnnouncementForm />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

function fillRequired() {
  fireEvent.change(screen.getByLabelText('Título'), {
    target: { value: 'Feriado' },
  })
  fireEvent.change(screen.getByLabelText('Texto'), {
    target: { value: 'No hay servicio el lunes.' },
  })
}

describe('AnnouncementForm: imágenes y video opcionales', () => {
  it('se publica sin imágenes ni video, sin subir nada', async () => {
    const create = vi.spyOn(api, 'createAnnouncement').mockResolvedValue('new1')
    const upload = vi.spyOn(api, 'uploadAnnouncementImage')
    renderForm()
    fillRequired()
    fireEvent.click(screen.getByRole('button', { name: 'Publicar anuncio' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]?.[0]).toMatchObject({
      title: 'Feriado',
      videoId: null,
    })
    expect(upload).not.toHaveBeenCalled()
  })

  it('manda el id del video de YouTube al publicar', async () => {
    const create = vi.spyOn(api, 'createAnnouncement').mockResolvedValue('new1')
    renderForm()
    fillRequired()
    fireEvent.change(
      screen.getByLabelText('Agregar video de YouTube (opcional)'),
      { target: { value: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ' } },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Publicar anuncio' }))
    await waitFor(() => expect(create).toHaveBeenCalledTimes(1))
    expect(create.mock.calls[0]?.[0]).toMatchObject({ videoId: 'dQw4w9WgXcQ' })
  })

  it('con un enlace que no es de YouTube no publica', async () => {
    const create = vi.spyOn(api, 'createAnnouncement').mockResolvedValue('new1')
    renderForm()
    fillRequired()
    fireEvent.change(
      screen.getByLabelText('Agregar video de YouTube (opcional)'),
      { target: { value: 'https://vimeo.com/1' } },
    )
    fireEvent.click(screen.getByRole('button', { name: 'Publicar anuncio' }))
    expect(
      await screen.findByText('Por ahora solo se aceptan videos de YouTube'),
    ).toBeInTheDocument()
    expect(create).not.toHaveBeenCalled()
  })
})
