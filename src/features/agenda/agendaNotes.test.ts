import { describe, expect, it } from 'vitest'
import { ApiError } from '@/api/errors'
import {
  NOTE_ERROR_DATE_RANGE,
  NOTE_ERROR_TIME_RANGE,
  agendaNoteErrorText,
  formatNoteWhen,
  validateNoteWhen,
} from './agendaNotes'
import { agendaNoteWhenSchema } from './schemas'

const none = { remindFrom: null, remindTo: null, timeFrom: null, timeTo: null }

describe('línea de fecha y horario de la nota (D-04)', () => {
  it('un día con horario', () => {
    expect(
      formatNoteWhen({
        remindFrom: '2026-12-15',
        remindTo: '2026-12-15',
        timeFrom: '09:00',
        timeTo: '11:00',
      }),
    ).toBe('Mar 15 dic · 9:00–11:00')
  })

  it('un rango', () => {
    expect(
      formatNoteWhen({
        ...none,
        remindFrom: '2026-12-15',
        remindTo: '2026-12-20',
      }),
    ).toBe('15 dic → 20 dic')
  })

  it('solo «desde», con y sin hora de inicio', () => {
    expect(formatNoteWhen({ ...none, remindFrom: '2026-12-15' })).toBe(
      'Desde 15 dic',
    )
    expect(
      formatNoteWhen({ ...none, remindFrom: '2026-12-15', timeFrom: '08:30' }),
    ).toBe('Desde 15 dic · 8:30')
  })

  it('solo horario y sin nada', () => {
    expect(
      formatNoteWhen({ ...none, timeFrom: '14:00', timeTo: '16:00' }),
    ).toBe('14:00–16:00')
    expect(formatNoteWhen(none)).toBeNull()
  })
})

describe('validación de fechas y horario', () => {
  it('acepta todo vacío y combinaciones correctas', () => {
    expect(validateNoteWhen(none)).toBeNull()
    expect(
      validateNoteWhen({
        remindFrom: '2026-12-15',
        remindTo: '2026-12-15',
        timeFrom: '09:00',
        timeTo: '09:01',
      }),
    ).toBeNull()
    expect(validateNoteWhen({ ...none, timeFrom: '09:00' })).toBeNull()
  })

  it('«hasta» no puede ser anterior a «desde» y exige «desde»', () => {
    expect(
      validateNoteWhen({
        ...none,
        remindFrom: '2026-12-15',
        remindTo: '2026-12-14',
      }),
    ).toBe(NOTE_ERROR_DATE_RANGE)
    expect(validateNoteWhen({ ...none, remindTo: '2026-12-14' })).toMatch(
      /elegí también «desde»/,
    )
  })

  it('la hora «a» exige la «de» y es posterior', () => {
    expect(validateNoteWhen({ ...none, timeTo: '10:00' })).toMatch(
      /cargá también la hora «de»/,
    )
    expect(
      validateNoteWhen({ ...none, timeFrom: '10:00', timeTo: '10:00' }),
    ).toBe(NOTE_ERROR_TIME_RANGE)
  })

  it('el esquema zod aplica las mismas reglas', () => {
    expect(agendaNoteWhenSchema.safeParse(none).success).toBe(true)
    const bad = agendaNoteWhenSchema.safeParse({
      ...none,
      timeFrom: '10:00',
      timeTo: '09:00',
    })
    expect(bad.success).toBe(false)
    expect(
      agendaNoteWhenSchema.safeParse({ ...none, remindFrom: '15/12/2026' })
        .success,
    ).toBe(false)
  })
})

describe('errores del servidor', () => {
  it('traduce INVALID_DATE_RANGE e INVALID_TIME_RANGE y muestra el resto tal cual', () => {
    expect(
      agendaNoteErrorText(new ApiError('x', 'INVALID_DATE_RANGE'), 'f'),
    ).toBe(NOTE_ERROR_DATE_RANGE)
    expect(
      agendaNoteErrorText(new ApiError('x', 'INVALID_TIME_RANGE'), 'f'),
    ).toBe(NOTE_ERROR_TIME_RANGE)
    expect(
      agendaNoteErrorText(new ApiError('Sin permiso', 'FORBIDDEN'), 'f'),
    ).toBe('Sin permiso')
    expect(agendaNoteErrorText(new Error('red'), 'No pudimos')).toBe(
      'No pudimos',
    )
  })
})
