// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  AUTO_RETRY_BASE_MS,
  AUTO_RETRY_MAX_MS,
  useLivePosition,
} from './useLivePosition'

/** Geolocalización simulada: el test dispara lecturas y errores a mano. */
function mockGeolocation() {
  let onSuccess: PositionCallback = () => {}
  let onError: PositionErrorCallback = () => {}
  const watchPosition = vi.fn(
    (success: PositionCallback, error?: PositionErrorCallback | null) => {
      onSuccess = success
      onError = error ?? (() => {})
      return 7
    },
  )
  const clearWatch = vi.fn()
  let onFallback: PositionCallback = () => {}
  let onFallbackError: PositionErrorCallback = () => {}
  const getCurrentPosition = vi.fn(
    (success: PositionCallback, error?: PositionErrorCallback | null) => {
      onFallback = success
      onFallbackError = error ?? (() => {})
    },
  )
  vi.stubGlobal('navigator', {
    geolocation: { watchPosition, clearWatch, getCurrentPosition },
  })
  return {
    watchPosition,
    clearWatch,
    getCurrentPosition,
    emitFallback: (accuracy: number) =>
      onFallback({
        coords: { latitude: -34.6, longitude: -58.4, accuracy },
        timestamp: Date.now(),
      } as GeolocationPosition),
    failFallback: (code: number) =>
      onFallbackError({ code, message: '' } as GeolocationPositionError),
    emit: (accuracy: number, lat = -34.6, lng = -58.4) =>
      onSuccess({
        coords: { latitude: lat, longitude: lng, accuracy },
        timestamp: Date.now(),
      } as GeolocationPosition),
    fail: (code: number) =>
      onError({ code, message: '' } as GeolocationPositionError),
  }
}

describe('useLivePosition', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.useRealTimers()
  })

  it('no pide nada si enabled es falso', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition({ enabled: false }))
    expect(geo.watchPosition).not.toHaveBeenCalled()
    expect(result.current.state).toBe('idle')
    expect(result.current.position).toBeNull()
  })

  it('pasa de esperando a mejorando a lista y se queda con la mejor precisión', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() =>
      useLivePosition({ targetAccuracyM: 150 }),
    )
    expect(geo.watchPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: true }),
    )
    expect(result.current.state).toBe('waiting')

    act(() => geo.emit(400))
    expect(result.current.state).toBe('improving')
    expect(result.current.accuracyM).toBe(400)

    act(() => geo.emit(90))
    expect(result.current.state).toBe('ready')
    expect(result.current.accuracyM).toBe(90)

    // Una lectura peor no pisa la mejor, pero sí queda como última.
    act(() => geo.emit(300))
    expect(result.current.position?.accuracyM).toBe(90)
    expect(result.current.latest?.accuracyM).toBe(300)
    expect(result.current.state).toBe('ready')
  })

  it('permiso denegado: estado denied', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => geo.fail(1))
    expect(result.current.state).toBe('denied')
  })

  it('sin señal: unavailable; si después llega una lectura, se recupera', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => geo.fail(2))
    expect(result.current.state).toBe('unavailable')
    act(() => geo.emit(20))
    expect(result.current.state).toBe('ready')
  })

  it('un error pasajero con una lectura ya hecha no tira el estado', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => geo.emit(500))
    act(() => geo.fail(3))
    expect(result.current.state).toBe('improving')
  })

  it('sin API de geolocalización: unavailable, sin lanzar', () => {
    vi.stubGlobal('navigator', {})
    const { result } = renderHook(() => useLivePosition())
    expect(result.current.state).toBe('unavailable')
  })

  it('cuenta el tiempo transcurrido', () => {
    mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => {
      vi.advanceTimersByTime(5000)
    })
    expect(result.current.elapsedMs).toBeGreaterThanOrEqual(5000)
  })

  it('«Esperar mejor señal»: corre 30 s y vence', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => geo.emit(400))
    expect(result.current.wait).toBe('idle')

    act(() => result.current.startWait())
    expect(result.current.wait).toBe('running')
    expect(result.current.waitRemainingMs).toBe(30_000)

    act(() => {
      vi.advanceTimersByTime(10_000)
    })
    expect(result.current.wait).toBe('running')
    expect(result.current.waitRemainingMs).toBeLessThanOrEqual(20_000)

    act(() => {
      vi.advanceTimersByTime(20_000)
    })
    expect(result.current.wait).toBe('expired')
    expect(result.current.waitRemainingMs).toBe(0)
  })

  it('la espera se corta sola si la precisión llega a lista', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => geo.emit(400))
    act(() => result.current.startWait())
    act(() => geo.emit(60))
    expect(result.current.wait).toBe('idle')
  })

  it('hace clearWatch al desmontar y al apagar enabled', () => {
    const geo = mockGeolocation()
    const { rerender, unmount } = renderHook(
      ({ enabled }) => useLivePosition({ enabled }),
      { initialProps: { enabled: true } },
    )
    rerender({ enabled: false })
    expect(geo.clearWatch).toHaveBeenCalledWith(7)

    rerender({ enabled: true })
    unmount()
    expect(geo.clearWatch).toHaveBeenCalledTimes(2)
  })

  it('respaldo: a los 8 s sin lecturas pide una de baja precisión y la usa', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => {
      vi.advanceTimersByTime(7_900)
    })
    expect(geo.getCurrentPosition).not.toHaveBeenCalled()
    act(() => {
      vi.advanceTimersByTime(200)
    })
    expect(geo.getCurrentPosition).toHaveBeenCalledWith(
      expect.any(Function),
      expect.any(Function),
      expect.objectContaining({ enableHighAccuracy: false }),
    )
    act(() => geo.emitFallback(800))
    expect(result.current.position?.accuracyM).toBe(800)
    expect(result.current.state).toBe('improving')
    // Si después llega una de alta precisión, queda la mejor.
    act(() => geo.emit(40))
    expect(result.current.position?.accuracyM).toBe(40)
  })

  it('respaldo: no se pide si ya llegó una lectura de alta precisión', () => {
    const geo = mockGeolocation()
    renderHook(() => useLivePosition())
    act(() => geo.emit(300))
    act(() => {
      vi.advanceTimersByTime(9_000)
    })
    expect(geo.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('respaldo: no se pide si ya se negó el permiso', () => {
    const geo = mockGeolocation()
    renderHook(() => useLivePosition())
    act(() => geo.fail(1))
    act(() => {
      vi.advanceTimersByTime(9_000)
    })
    expect(geo.getCurrentPosition).not.toHaveBeenCalled()
  })

  it('lastErrorCode guarda el último error y se borra con una lectura', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    expect(result.current.lastErrorCode).toBeNull()
    act(() => geo.fail(3))
    expect(result.current.lastErrorCode).toBe(3)
    act(() => geo.fail(2))
    expect(result.current.lastErrorCode).toBe(2)
    act(() => geo.fail(1))
    expect(result.current.lastErrorCode).toBe(1)
    // Un error del respaldo no pisa el «sin permiso».
    act(() => geo.failFallback(3))
    expect(result.current.lastErrorCode).toBe(1)
    act(() => geo.emit(30))
    expect(result.current.lastErrorCode).toBeNull()
  })

  it('retry reinicia la búsqueda desde cero', () => {
    const geo = mockGeolocation()
    const { result } = renderHook(() => useLivePosition())
    act(() => geo.fail(2))
    expect(result.current.state).toBe('unavailable')
    expect(geo.watchPosition).toHaveBeenCalledTimes(1)

    act(() => result.current.retry())
    expect(geo.clearWatch).toHaveBeenCalledWith(7)
    expect(geo.watchPosition).toHaveBeenCalledTimes(2)
    expect(result.current.state).toBe('waiting')
    expect(result.current.lastErrorCode).toBeNull()
    act(() => geo.emit(25))
    expect(result.current.state).toBe('ready')
  })

  describe('reintento automático (P45.4, D-18)', () => {
    it('ante falta de señal (2) reintenta solo con espera creciente y conserva el código', () => {
      const geo = mockGeolocation()
      const { result } = renderHook(() => useLivePosition())
      expect(geo.watchPosition).toHaveBeenCalledTimes(1)

      act(() => geo.fail(2))
      expect(result.current.state).toBe('unavailable')
      expect(result.current.lastErrorCode).toBe(2)

      act(() => {
        vi.advanceTimersByTime(AUTO_RETRY_BASE_MS - 1)
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(1)
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(2)
      // Sin parpadeo: el aviso y el código siguen hasta que llegue una lectura.
      expect(result.current.state).toBe('unavailable')
      expect(result.current.lastErrorCode).toBe(2)

      // Segundo fallo: la espera se duplica.
      act(() => geo.fail(3))
      expect(result.current.lastErrorCode).toBe(3)
      act(() => {
        vi.advanceTimersByTime(AUTO_RETRY_BASE_MS * 2 - 1)
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(2)
      act(() => {
        vi.advanceTimersByTime(1)
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(3)

      // Llega una lectura: se limpia el error y no se reintenta más.
      act(() => geo.emit(30))
      expect(result.current.state).toBe('ready')
      expect(result.current.lastErrorCode).toBeNull()
      act(() => {
        vi.advanceTimersByTime(AUTO_RETRY_MAX_MS * 2)
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(3)
    })

    it('con el permiso negado no reintenta', () => {
      const geo = mockGeolocation()
      const { result } = renderHook(() => useLivePosition())
      act(() => geo.fail(1))
      act(() => {
        vi.advanceTimersByTime(AUTO_RETRY_MAX_MS * 3)
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(1)
      expect(result.current.state).toBe('denied')
    })

    it('no pierde una lectura buena si la búsqueda falla después', () => {
      const geo = mockGeolocation()
      const { result } = renderHook(() => useLivePosition())
      act(() => geo.emit(40))
      act(() => geo.fail(3))
      act(() => {
        vi.advanceTimersByTime(AUTO_RETRY_BASE_MS)
      })
      expect(result.current.position?.accuracyM).toBe(40)
      expect(result.current.state).toBe('ready')
    })

    it('reintenta enseguida al volver a primer plano o recuperar la conexión', () => {
      const geo = mockGeolocation()
      renderHook(() => useLivePosition())
      act(() => geo.fail(2))
      expect(geo.watchPosition).toHaveBeenCalledTimes(1)

      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(2)

      act(() => geo.fail(2))
      act(() => {
        window.dispatchEvent(new Event('online'))
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(3)
    })

    it('sin fallos no reintenta al volver a primer plano', () => {
      const geo = mockGeolocation()
      renderHook(() => useLivePosition())
      act(() => {
        document.dispatchEvent(new Event('visibilitychange'))
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(1)
    })

    it('al desmontar cancela el reintento y quita los escuchas', () => {
      const geo = mockGeolocation()
      const { unmount } = renderHook(() => useLivePosition())
      act(() => geo.fail(2))
      unmount()
      act(() => {
        vi.advanceTimersByTime(AUTO_RETRY_MAX_MS * 2)
        window.dispatchEvent(new Event('online'))
      })
      expect(geo.watchPosition).toHaveBeenCalledTimes(1)
    })
  })
})
