/**
 * `src/lib/geolocation.ts` (ATT-006, ADR-009, P-067, P-091): pide la
 * posición del dispositivo para el registro de inicio y fin del empleado
 * (y, después, para SUP-04 del supervisor). La regla no negociable es la
 * de `08_Fases_y_Backlog.md` para esta vía: "el registro tiene que
 * funcionar aunque el empleado niegue la ubicación" — por eso esta función
 * NUNCA rechaza (`reject`) ni lanza: si el navegador no tiene la API, si la
 * persona niega el permiso, si falla por cualquier otro motivo o si no
 * responde a tiempo, devuelve `null` y quien llama sigue adelante sin
 * coordenadas (P-067: "si el empleado la concede, se guardan latitud,
 * longitud y precisión (...) el registro funciona igual sin ubicación").
 *
 * Solo tiene sentido llamarla después del consentimiento (EMP-06,
 * `profiles.location_consent_at`): eso lo decide quien la use (la pantalla
 * de fichar, P13.3), no esta función — acá solo vive el pedido a la API del
 * navegador con un timeout razonable, sin conocer nada del consentimiento.
 *
 * Valores de `timeoutMs`/`enableHighAccuracy` (decisión menor, el plan no
 * fija números): 6 segundos y alta precisión. Es un valor de compromiso
 * para GPS de celulares Android en interiores (donde el primer `fix` de
 * alta precisión puede tardar) sin demorar de más un registro que, de
 * última, no depende de la ubicación para nada.
 */

/** Coordenadas que devuelve el navegador, ya con nombres en `camelCase` para el resto de la app. */
export interface GeolocationCoords {
  lat: number
  lng: number
  accuracyM: number
}

const DEFAULT_TIMEOUT_MS = 6_000

/**
 * Pide la posición actual una sola vez. Devuelve `null` sin lanzar nunca:
 * ni por falta de la API, por permiso denegado, por error del sensor ni por
 * demora — las cuatro situaciones de "sin ubicación" de `ADR-009`.
 */
export function getCurrentPositionSafe(
  timeoutMs: number = DEFAULT_TIMEOUT_MS,
): Promise<GeolocationCoords | null> {
  return new Promise((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null)
      return
    }

    let settled = false
    const finish = (result: GeolocationCoords | null) => {
      if (settled) return
      settled = true
      resolve(result)
    }

    // Timeout propio, además del `timeout` de la propia API: algunos
    // navegadores (sobre todo si el permiso quedó en un estado raro) nunca
    // llaman a ninguno de los dos callbacks — con esto el registro no queda
    // esperando para siempre.
    const timer = setTimeout(() => finish(null), timeoutMs)

    try {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          clearTimeout(timer)
          finish({
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracyM: position.coords.accuracy,
          })
        },
        () => {
          // Permiso denegado, posición no disponible o timeout de la propia
          // API (`PERMISSION_DENIED`, `POSITION_UNAVAILABLE`, `TIMEOUT`):
          // en los tres casos, sin ubicación, sin bloquear.
          clearTimeout(timer)
          finish(null)
        },
        {
          enableHighAccuracy: true,
          timeout: timeoutMs,
          maximumAge: 0,
        },
      )
    } catch {
      // Un `throw` síncrono es raro (algún navegador viejo con la API mal
      // implementada), pero si pasa tampoco tiene que romper el registro.
      clearTimeout(timer)
      finish(null)
    }
  })
}

/** P45.4 (D-18a): plazo total de la búsqueda de la jornada del coordinador. */
export const PERSISTENT_POSITION_TOTAL_MS = 15_000

/** Precisión con la que ya no vale la pena seguir esperando (metros). */
const GOOD_ENOUGH_ACCURACY_M = 100

export interface PositionSearch {
  /** Nunca rechaza: las mejores coordenadas que se consiguieron o `null`. */
  promise: Promise<GeolocationCoords | null>
  /** «Registrar sin esperar»: resuelve ya con la mejor lectura que haya (o `null`). */
  skip: () => void
}

/**
 * Búsqueda de posición con respaldo (P45.4, D-18a), para la jornada del
 * coordinador. Pide alta precisión (GPS) y, a la vez, una lectura de baja
 * precisión (Wi-Fi o antenas), que con mal tiempo o bajo techo llega cuando
 * el GPS no. Se queda con la mejor lectura:
 * - resuelve apenas llega una de precisión suficiente (<= 100 m);
 * - si no, espera hasta `totalMs` (15 s) y devuelve la mejor que haya, aunque
 *   sea imprecisa;
 * - si ya fallaron las dos búsquedas (permiso negado, sin señal), devuelve
 *   `null` sin esperar el plazo;
 * - `skip()` resuelve en el acto con lo que haya.
 * Mantiene el contrato de `getCurrentPositionSafe`: la promesa nunca rechaza
 * y siempre limpia sus temporizadores y la escucha del GPS.
 */
export function searchPositionWithFallback(
  totalMs: number = PERSISTENT_POSITION_TOTAL_MS,
): PositionSearch {
  let skipNow: () => void = () => undefined
  const promise = new Promise<GeolocationCoords | null>((resolve) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      resolve(null)
      return
    }
    const geolocation = navigator.geolocation

    let best: GeolocationCoords | null = null
    let watchId: number | null = null
    let settled = false
    // Una falla por fuente (GPS y Wi-Fi/antenas): watchPosition puede avisar
    // «sin señal» varias veces y eso no debe cortar la otra búsqueda.
    const failed = { watch: false, current: false }
    const started = { watch: false, current: false }
    const timer = setTimeout(() => finish(), totalMs)

    function finish() {
      if (settled) return
      settled = true
      clearTimeout(timer)
      try {
        if (watchId !== null) geolocation.clearWatch(watchId)
      } catch {
        // Sin limpieza posible: no rompe el registro.
      }
      resolve(best)
    }
    skipNow = finish

    const onReading = (position: GeolocationPosition) => {
      if (settled) return
      const reading: GeolocationCoords = {
        lat: position.coords.latitude,
        lng: position.coords.longitude,
        accuracyM: position.coords.accuracy,
      }
      if (!best || reading.accuracyM <= best.accuracyM) best = reading
      if (best.accuracyM <= GOOD_ENOUGH_ACCURACY_M) finish()
    }
    const readingFrom =
      (source: 'watch' | 'current') => (position: GeolocationPosition) => {
        // Una fuente que se recupera deja de contar como fallida.
        failed[source] = false
        onReading(position)
      }
    const errorFrom =
      (source: 'watch' | 'current') => (error?: GeolocationPositionError) => {
        if (settled) return
        // Permiso negado: ninguna fuente va a andar, no hay nada que esperar.
        if (error?.code === 1) {
          finish()
          return
        }
        failed[source] = true
        // Fallaron todas las fuentes que arrancaron: tampoco hay que esperar.
        const sources = (['watch', 'current'] as const).filter(
          (key) => started[key],
        )
        if (sources.length > 0 && sources.every((key) => failed[key])) finish()
      }

    started.watch = true
    try {
      watchId = geolocation.watchPosition(
        readingFrom('watch'),
        errorFrom('watch'),
        {
          enableHighAccuracy: true,
          maximumAge: 0,
          timeout: totalMs,
        },
      )
    } catch {
      started.watch = false
      // Sin GPS: sigue el respaldo.
    }
    started.current = true
    try {
      geolocation.getCurrentPosition(
        readingFrom('current'),
        errorFrom('current'),
        {
          enableHighAccuracy: false,
          maximumAge: 60_000,
          timeout: totalMs,
        },
      )
    } catch {
      started.current = false
      // Sin respaldo: sigue solo el GPS.
    }
    if (!started.watch && !started.current) finish()
  })
  return { promise, skip: () => skipNow() }
}
