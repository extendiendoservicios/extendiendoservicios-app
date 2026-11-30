/**
 * Paleta fija de 32 colores por cliente (y por observación del calendario del
 * empleado). `clients.calendar_color` guarda el índice (0–31) y la base lo
 * asigna sola al crear el cliente. Los índices 0–11 son los 12 clásicos de
 * P24.8 (opción B de la maqueta «color por cliente») y los 12–31 son los 20 de
 * la Agenda (P39, PC-02), en su orden: los 10 saturados y después sus 10
 * pasteles. Los hex de la Agenda se toman de `agendaColors.ts`, sin duplicarlos.
 *
 * Fondo y texto salen del tono base como en la maqueta
 * (`color-mix(tono 16 % con blanco)` y `color-mix(tono 62 % con negro)`), pero
 * se calculan acá para no depender de `color-mix` y poder probar el contraste
 * AA (4,5:1) en un test. La app no tiene tema oscuro (solo el de alto
 * contraste, también sobre blanco), así que el par sirve para ambos.
 *
 * Ninguno se parece al rojo de «Sin cubrir» ni al verde de «Finalizado»; el
 * oliva y el turquesa quedan lejos del verde de estado (#2e7d32) por tono y
 * claridad, y el estado va aparte en un puntito.
 */
import { AGENDA_COLORS } from '@/features/agenda/agendaColors'

/** Grupo del selector: los 12 clásicos, o los 10 saturados / 10 pasteles de la Agenda. */
export type ClientColorGroup = 'classic' | 'saturated' | 'pastel'

export interface ClientColor {
  index: number
  /** Nombre accesible, para el selector y la leyenda. */
  name: string
  /** Tono base (muestra del selector; en los clásicos, también puntito y borde). */
  hex: string
  group: ClientColorGroup
  /**
   * Tono con el que se arman el texto y el puntito del chip. Es el mismo `hex`,
   * salvo en los pasteles, que usan el saturado del que salen (un pastel no
   * alcanza contraste como texto ni como puntito).
   */
  tone: string
}

/** Cantidad de colores de la paleta (índices 0 a `CLIENT_COLOR_COUNT - 1`). */
export const CLIENT_COLOR_COUNT = 32

const CLASSIC_COLORS: readonly Omit<ClientColor, 'group' | 'tone'>[] = [
  { index: 0, name: 'Azul', hex: '#3f6fd8' },
  { index: 1, name: 'Violeta', hex: '#8a56c4' },
  { index: 2, name: 'Naranja', hex: '#e07b22' },
  { index: 3, name: 'Magenta', hex: '#d2477f' },
  { index: 4, name: 'Oliva', hex: '#6f9a1f' },
  { index: 5, name: 'Celeste', hex: '#1f9bc9' },
  { index: 6, name: 'Mostaza', hex: '#b8921a' },
  { index: 7, name: 'Marrón', hex: '#9a6b3f' },
  { index: 8, name: 'Índigo', hex: '#4a4fb8' },
  { index: 9, name: 'Pizarra', hex: '#5f7388' },
  { index: 10, name: 'Turquesa', hex: '#1d9a8f' },
  { index: 11, name: 'Rosa', hex: '#e0679a' },
]

/** Nombres de la Agenda que ya existen entre los clásicos: llevan «vivo». */
const CLASSIC_NAMES = new Set(CLASSIC_COLORS.map((color) => color.name))

function agendaClientColor(index: number): ClientColor {
  const color = AGENDA_COLORS[index - 12]!
  const pastel = index >= 22
  const base = pastel ? AGENDA_COLORS[index - 22]! : color
  const name =
    !pastel && CLASSIC_NAMES.has(color.name) ? `${color.name} vivo` : color.name
  return {
    index,
    name,
    hex: color.hex,
    group: pastel ? 'pastel' : 'saturated',
    tone: base.hex,
  }
}

export const CLIENT_COLORS: readonly ClientColor[] = [
  ...CLASSIC_COLORS.map((color) => ({
    ...color,
    group: 'classic' as const,
    tone: color.hex,
  })),
  ...Array.from({ length: 20 }, (_, i) => agendaClientColor(i + 12)),
]

/** Los grupos del selector, en orden: «Clásicos» (12) y «Agenda» (saturados y después pasteles). */
export const CLIENT_COLOR_GROUPS: readonly {
  id: 'classic' | 'agenda'
  title: string
  colors: readonly ClientColor[]
}[] = [
  {
    id: 'classic',
    title: 'Clásicos',
    colors: CLIENT_COLORS.filter((color) => color.group === 'classic'),
  },
  {
    id: 'agenda',
    title: 'Agenda',
    colors: CLIENT_COLORS.filter((color) => color.group !== 'classic'),
  },
]

function parseHex(hex: string): [number, number, number] {
  return [
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  ]
}

function toHex(rgb: number[]): string {
  return `#${rgb
    .map((channel) => Math.round(channel).toString(16).padStart(2, '0'))
    .join('')}`
}

/** Mezcla `base` (proporción `share`) con `other` (blanco o negro). */
function mix(base: string, share: number, other: number): string {
  return toHex(parseHex(base).map((c) => c * share + other * (1 - share)))
}

/** Contraste mínimo del texto del chip (AA) y del puntito (elementos gráficos). */
export const MIN_TEXT_CONTRAST = 4.5
export const MIN_DOT_CONTRAST = 3

function channelLuminance(value: number): number {
  const channel = value / 255
  return channel <= 0.03928
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4
}

/** Relación de contraste (WCAG 2.x) entre dos colores `#rrggbb`. */
export function chipContrast(hexA: string, hexB: string): number {
  const luminance = (hex: string) => {
    const [r, g, b] = parseHex(hex).map(channelLuminance) as [
      number,
      number,
      number,
    ]
    return 0.2126 * r + 0.7152 * g + 0.0722 * b
  }
  const a = luminance(hexA)
  const b = luminance(hexB)
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05)
}

/** Mezcla `tone` con negro, desde `startShare`, hasta que contraste `min` con `background`. */
function darkenUntil(
  tone: string,
  startShare: number,
  background: string,
  min: number,
): string {
  let share = startShare
  let result = mix(tone, share, 0)
  while (chipContrast(result, background) < min && share > 0) {
    share = Math.max(0, share - 0.02)
    result = mix(tone, share, 0)
  }
  return result
}

export interface ClientChipColors {
  /** Fondo del chip. */
  background: string
  /** Texto del chip. */
  color: string
  /** Tono base. */
  dot: string
}

export function getClientColor(
  index: number | null | undefined,
): ClientColor | null {
  if (index == null) {
    return null
  }
  return CLIENT_COLORS[index] ?? null
}

/** Colores del chip de un cliente, o `null` si el índice no es válido. */
export function clientChipColors(
  index: number | null | undefined,
): ClientChipColors | null {
  const color = getClientColor(index)
  if (!color) {
    return null
  }
  if (color.group === 'classic') {
    return {
      background: mix(color.hex, 0.16, 255),
      color: mix(color.hex, 0.62, 0),
      dot: color.hex,
    }
  }
  // Colores de la Agenda (P39, PC-05): los saturados llevan el fondo claro de
  // siempre (16 % del tono) y los pasteles, su propio color como fondo. El
  // texto parte del 62 % del tono sobre negro y se oscurece de a poco hasta
  // llegar a 4,5:1 (AA); el puntito parte del tono y se oscurece hasta 3:1
  // contra el fondo (contraste de elementos gráficos, AA).
  const background =
    color.group === 'pastel' ? color.hex : mix(color.hex, 0.16, 255)
  return {
    background,
    color: darkenUntil(color.tone, 0.62, background, MIN_TEXT_CONTRAST),
    dot: darkenUntil(color.tone, 1, background, MIN_DOT_CONTRAST),
  }
}
