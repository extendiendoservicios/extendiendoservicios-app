import { fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { at, makeAssignment } from '@/features/dashboard/fixtures'
import { buildAttendanceEntries } from '@/features/attendance/detailSheet'
import { makeWorkday } from '@/features/geo/coordinatorFixtures'
import { AttendanceDetailSheet } from './AttendanceDetailSheet'

vi.mock('@/features/settings/queries', () => ({
  useCompanySettingsQuery: () => ({
    data: {
      name: 'Extendiendo Servicios',
      logoPath: 'logo.png',
      supportPhone: '11 5555-0000',
    },
  }),
}))

vi.mock('@/features/attendance/queries', () => ({
  useAssignedNamesByShiftQuery: () => ({
    data: { s1: ['Ana Pérez', 'Luz Gómez'] },
  }),
}))

vi.mock('@/features/auth/useBranding', () => ({
  brandingLogoUrl: (path: string) => `https://example.test/branding/${path}`,
}))

afterEach(() => {
  vi.restoreAllMocks()
})

const entries = buildAttendanceEntries([
  makeAssignment({
    id: 'a1',
    shiftDate: '2026-09-28',
    clientName: 'Logística Central',
    siteName: 'Munro',
    checkInAt: at('08:01'),
    checkOutAt: at('12:00'),
    workedMinutes: 239,
  }),
])

function renderSheet(onClose = vi.fn()) {
  render(
    <AttendanceDetailSheet
      person={{
        name: 'Carlos Medina',
        employeeNumber: 19,
        roleLabels: ['Empleado'],
        signerLabel: 'Empleado',
      }}
      from="2026-09-01"
      to="2026-09-30"
      entries={entries}
      issuedAt={new Date('2026-10-08T17:05:00Z')}
      onClose={onClose}
    />,
  )
  return onClose
}

describe('AttendanceDetailSheet (AJ-06)', () => {
  it('muestra membrete, datos de la persona, tabla, total y los dos espacios de firma', () => {
    renderSheet()

    expect(
      screen.getByRole('heading', { name: 'Detalle de asistencia' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Extendiendo Servicios')).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Logo de/ })).toHaveAttribute(
      'src',
      'https://example.test/branding/logo.png',
    )
    expect(
      screen.getByText(/Emitido el 8 de octubre de 2026, 14:05/),
    ).toBeInTheDocument()
    expect(screen.getByText('Carlos Medina')).toBeInTheDocument()
    expect(screen.getByText('Logística Central')).toBeInTheDocument()
    expect(screen.getAllByText('3 h 59 min').length).toBe(2) // fila y total
    expect(screen.getByText('Total del período')).toBeInTheDocument()
    expect(screen.getByText('Responsable (administración)')).toBeInTheDocument()
    expect(screen.getByText('Empleado', { selector: 'p' })).toBeInTheDocument()
    expect(
      screen.getByText(
        'Las partes prestan conformidad con el detalle de horas, licencias e inasistencias consignado.',
      ),
    ).toBeInTheDocument()
  })

  it('imprime con window.print() y cierra con el botón o con Escape', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => undefined)
    const onClose = renderSheet()

    fireEvent.click(
      screen.getByRole('button', { name: /Imprimir o guardar como PDF/ }),
    )
    expect(print).toHaveBeenCalledTimes(1)

    fireEvent.click(screen.getByRole('button', { name: 'Cerrar' }))
    fireEvent.keyDown(document, { key: 'Escape' })
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('persona con dos roles: una sección por rol, cada una con su total, y la suma al final (CJ-34)', () => {
    render(
      <AttendanceDetailSheet
        person={{
          name: 'Sofía Ruiz',
          employeeNumber: 7,
          roleLabels: ['Empleado', 'Coordinador'],
          signerLabel: 'Empleado y coordinador',
        }}
        from="2026-10-01"
        to="2026-10-31"
        entries={entries}
        workdays={[
          makeWorkday({
            autoClosed: true,
            autoCloseWarning: true,
            workedMinutes: 480,
          }),
        ]}
        issuedAt={new Date('2026-10-23T17:05:00Z')}
        onClose={vi.fn()}
      />,
    )

    expect(
      screen.getByRole('heading', { name: 'Detalle de asistencia y jornadas' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Turnos como empleado' }),
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Jornadas como coordinador' }),
    ).toBeInTheDocument()
    expect(screen.getByText('Total como empleado')).toBeInTheDocument()
    expect(screen.getByText('Total como coordinador')).toBeInTheDocument()
    // 3 h 59 min como empleado + 8 h como coordinador.
    expect(
      screen.getByText('Total general (empleado y coordinador)'),
    ).toBeInTheDocument()
    expect(screen.getByText('11 h 59 min')).toBeInTheDocument()
    // La jornada marcada y la supervisión en sus columnas, con el personal supervisado.
    expect(
      screen.getByText(/Jornada · Cerrada automáticamente/),
    ).toBeInTheDocument()
    expect(screen.getByText('Supervisión')).toBeInTheDocument()
    expect(screen.getByText('Logística Central · Munro')).toBeInTheDocument()
    expect(screen.getByText('Ana Pérez, Luz Gómez')).toBeInTheDocument()
    expect(screen.getByText('45 min')).toBeInTheDocument()
    expect(screen.getByText(/está incluida en la jornada/)).toBeInTheDocument()
    expect(screen.queryByText(/informativo/)).not.toBeInTheDocument()
    // El pie de firmas existente.
    expect(screen.getByText('Responsable (administración)')).toBeInTheDocument()
  })

  it('con turnos asignados sin trabajar: pie de tres renglones y nota al pie (P36)', () => {
    render(
      <AttendanceDetailSheet
        person={{
          name: 'Carlos Medina',
          employeeNumber: 19,
          roleLabels: ['Empleado'],
          signerLabel: 'Empleado',
        }}
        from="2026-09-01"
        to="2026-09-30"
        entries={buildAttendanceEntries([
          makeAssignment({
            id: 'p1',
            shiftDate: '2026-09-30',
            endsAt: '2026-09-30T12:00:00-03:00',
          }),
        ])}
        issuedAt={new Date('2026-09-30T14:00:00Z')}
        onClose={vi.fn()}
      />,
    )

    expect(screen.getByText('Horas trabajadas')).toBeInTheDocument()
    expect(
      screen.getByText('Asignadas sin trabajar (previstas)'),
    ).toBeInTheDocument()
    expect(screen.getByText('Total estimado del período')).toBeInTheDocument()
    expect(screen.getByText('Asignado, sin trabajar')).toBeInTheDocument()
    expect(screen.getByText(/todavía no se realizaron/)).toBeInTheDocument()
  })
})
