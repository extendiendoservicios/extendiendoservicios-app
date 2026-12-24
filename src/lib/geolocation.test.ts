import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  getCurrentPositionSafe,
  searchPositionWithFallback,
} from './geolocation'

/**
 * `geolocation.ts` (ATT-006): las cuatro situaciones de ADR-009. Ninguna
 * puede rechazar la promesa — `record_check_in`/`record_check_out` (P13.3)
 * siempre tienen que poder seguir sin ubicación.
 */

describe('getCurrentPositionSafe', () => {
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('devuelve las coordenadas cuando el navegador responde', async () => {
    const getCurrentPosition = vi.fn((success: PositionCallback) =>
      success({
        coords: {
          latitude: -34.6,
          longitude: -58.4,
          accuracy: 12,
        },
      } as GeolocationPosition),
    )
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })

    const result = await getCurrentPositionSafe()

    expect(result).toEqual({ lat: -34.6, lng: -58.4, accuracyM: 12 })
  })

  it('devuelve null si el navegador no tiene geolocalización', async () => {
    vi.stubGlobal('navigator', {})

    const result = await getCurrentPositionSafe()

    expect(result).toBeNull()
  })

  it('devuelve null si la persona niega el permiso', async () => {
    const getCurrentPosition = vi.fn(
      (_success: PositionCallback, error: PositionErrorCallback) =>
        error({ code: 1, message: 'denegado' } as GeolocationPositionError),
    )
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })

    const result = await getCurrentPositionSafe()

    expect(result).toBeNull()
  })

  it('devuelve null si no responde antes del timeout propio', async () => {
    vi.useFakeTimers()
    // Nunca llama a ninguno de los dos callbacks: simula un navegador que se
    // queda esperando para siempre.
    const getCurrentPosition = vi.fn()
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })

    const promise = getCurrentPositionSafe(1_000)
    await vi.advanceTimersByTimeAsync(1_000)

    await expect(promise).resolves.toBeNull()
  })

  it('devuelve null si la llamada a la API lanza de forma síncrona', async () => {
    const getCurrentPosition = vi.fn(() => {
      throw new Error('falla rara del navegador')
    })
    vi.stubGlobal('navigator', { geolocation: { getCurrentPosition } })

    const result = await getCurrentPositionSafe()

    expect(result).toBeNull()
  })
})

describe('searchPositionWithFallback (P45.4, D-18a)', () => {
  type Ok = PositionCallback
  type Err = PositionErrorCallback

  const reading = (accuracy: number) =>
    ({
      coords: { latitude: -34.6, longitude: -58.4, accuracy },
    }) as GeolocationPosition

  function stubGeo() {
    const handlers: { watch?: [Ok, Err]; current?: [Ok, Err] } = {}
    const clearWatch = vi.fn()
    vi.stubGlobal('navigator', {
      geolocation: {
        watchPosition: vi.fn((ok: Ok, err: Err) => {
          handlers.watch = [ok, err]
          return 7
        }),
        getCurrentPosition: vi.fn((ok: Ok, err: Err) => {
          handlers.current = [ok, err]
        }),
        clearWatch,
      },
    })
    return { handlers, clearWatch }
  }

  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('resuelve en el acto con una lectura precisa y limpia la escucha', async () => {
    const { handlers, clearWatch } = stubGeo()
    const search = searchPositionWithFallback()
    handlers.watch![0](reading(20))
    expect(await search.promise).toEqual({
      lat: -34.6,
      lng: -58.4,
      accuracyM: 20,
    })
    expect(clearWatch).toHaveBeenCalledWith(7)
  })

  it('con solo una lectura imprecisa espera al plazo y usa la mejor', async () => {
    vi.useFakeTimers()
    const { handlers } = stubGeo()
    const search = searchPositionWithFallback(15_000)
    handlers.current![0](reading(900))
    handlers.watch![0](reading(400))
    handlers.current![0](reading(700))
    await vi.advanceTimersByTimeAsync(14_999)
    let done = false
    void search.promise.then(() => (done = true))
    await Promise.resolve()
    expect(done).toBe(false)
    await vi.advanceTimersByTimeAsync(1)
    expect(await search.promise).toMatchObject({ accuracyM: 400 })
  })

  it('«skip» resuelve ya con la mejor lectura, o null si no hay ninguna', async () => {
    const { handlers } = stubGeo()
    const a = searchPositionWithFallback()
    handlers.current![0](reading(500))
    a.skip()
    expect(await a.promise).toMatchObject({ accuracyM: 500 })

    stubGeo()
    const b = searchPositionWithFallback()
    b.skip()
    expect(await b.promise).toBeNull()
  })

  it('si las dos búsquedas fallan resuelve null sin esperar el plazo', async () => {
    const { handlers } = stubGeo()
    const search = searchPositionWithFallback()
    handlers.watch![1]({ code: 1 } as GeolocationPositionError)
    handlers.current![1]({ code: 1 } as GeolocationPositionError)
    expect(await search.promise).toBeNull()
  })

  it('dos avisos «sin señal» del GPS no cortan la búsqueda de Wi-Fi/antenas', async () => {
    vi.useFakeTimers()
    const { handlers } = stubGeo()
    const search = searchPositionWithFallback(15_000)
    let done = false
    void search.promise.then(() => (done = true))
    const noSignal = { code: 2 } as GeolocationPositionError
    handlers.watch![1](noSignal)
    handlers.watch![1](noSignal)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(done).toBe(false)
    // La otra fuente responde con una lectura imprecisa: se usa al vencer el plazo.
    handlers.current![0](reading(600))
    await vi.advanceTimersByTimeAsync(14_000)
    expect(await search.promise).toMatchObject({ accuracyM: 600 })
  })

  it('corta cuando fallan las dos fuentes por falta de señal', async () => {
    const { handlers } = stubGeo()
    const search = searchPositionWithFallback()
    handlers.watch![1]({ code: 2 } as GeolocationPositionError)
    handlers.current![1]({ code: 3 } as GeolocationPositionError)
    expect(await search.promise).toBeNull()
  })

  it('una fuente que se recupera deja de contar como fallida', async () => {
    vi.useFakeTimers()
    const { handlers } = stubGeo()
    const search = searchPositionWithFallback(15_000)
    let done = false
    void search.promise.then(() => (done = true))
    handlers.watch![1]({ code: 2 } as GeolocationPositionError)
    handlers.watch![0](reading(500))
    handlers.current![1]({ code: 3 } as GeolocationPositionError)
    await vi.advanceTimersByTimeAsync(1_000)
    expect(done).toBe(false)
  })

  it('el permiso negado corta enseguida, sin esperar a la otra fuente', async () => {
    const { handlers } = stubGeo()
    const search = searchPositionWithFallback()
    handlers.watch![1]({ code: 1 } as GeolocationPositionError)
    expect(await search.promise).toBeNull()
  })

  it('nunca rechaza: sin API o con throw síncrono devuelve null', async () => {
    vi.stubGlobal('navigator', {})
    expect(await searchPositionWithFallback().promise).toBeNull()
    vi.stubGlobal('navigator', {
      geolocation: {
        watchPosition: () => {
          throw new Error('x')
        },
        getCurrentPosition: () => {
          throw new Error('y')
        },
        clearWatch: vi.fn(),
      },
    })
    expect(await searchPositionWithFallback().promise).toBeNull()
  })
})
