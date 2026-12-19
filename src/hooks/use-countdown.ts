import { useCallback, useEffect, useState } from "react"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

export interface Countdown {
  readonly remainingSeconds: number
  readonly start: (seconds: number) => void
}

export const useCountdown = (): Countdown => {
  const [clock, setClock] = useState({ endsAt: 0, now: 0 })
  const { endsAt, now } = clock

  useEffect(() => {
    if (endsAt <= Date.now()) {
      return
    }

    const interval = globalThis.setInterval(() => {
      const tick = Date.now()
      setClock((earlier) => ({ ...earlier, now: tick }))
      if (tick >= endsAt) {
        globalThis.clearInterval(interval)
      }
    }, MILLISECONDS_PER_SECOND)

    return () => {
      globalThis.clearInterval(interval)
    }
  }, [endsAt])

  const start = useCallback((seconds: number) => {
    const startedAt = Date.now()
    setClock({ endsAt: startedAt + seconds * MILLISECONDS_PER_SECOND, now: startedAt })
  }, [])

  return { remainingSeconds: Math.max(0, Math.ceil((endsAt - now) / MILLISECONDS_PER_SECOND)), start }
}
