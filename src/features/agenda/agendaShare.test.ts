import { describe, expect, it } from 'vitest'
import {
  AGENDA_FORBIDDEN_DELETE_TEXT,
  agendaForbiddenText,
  isAgendaAuthor,
  sharedIndicatorText,
} from './agendaShare'

describe('indicador de compartido (AP-14)', () => {
  const people = [
    { id: 'a', name: 'Ana' },
    { id: 'j', name: 'Juan' },
  ]
  it('el autor ve con quiénes lo compartió', () => {
    expect(
      sharedIndicatorText(
        { ownerId: 'u1', ownerName: 'Yo', sharedWith: people },
        'u1',
      ),
    ).toBe('Compartido con Ana, Juan')
  })
  it('el destinatario ve de quién es', () => {
    const item = { ownerId: 'u2', ownerName: 'María', sharedWith: [people[0]!] }
    expect(isAgendaAuthor(item, 'a')).toBe(false)
    expect(sharedIndicatorText(item, 'a')).toBe('De María')
  })
  it('sin compartir no hay indicador', () => {
    expect(
      sharedIndicatorText(
        { ownerId: 'u1', ownerName: 'Yo', sharedWith: [] },
        'u1',
      ),
    ).toBeNull()
  })
  it('el FORBIDDEN usa un texto propio del front y sin la palabra pizarra', () => {
    expect(
      agendaForbiddenText({ hint: 'FORBIDDEN' }, AGENDA_FORBIDDEN_DELETE_TEXT),
    ).toBe('Solo quien lo creó puede eliminarlo. Podés quitarlo de tu agenda.')
    expect(agendaForbiddenText({ hint: 'OTRO' }, 'x')).toBeNull()
    expect(AGENDA_FORBIDDEN_DELETE_TEXT.toLowerCase()).not.toContain('pizarra')
  })
})
