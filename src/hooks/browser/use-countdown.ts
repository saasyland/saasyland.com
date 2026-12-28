import { useEffect, useState } from "react"

import { TIME } from "~/src/modules/_core/constants/time"

export const useCountdown = () => {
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
    }, TIME.MILLISECONDS_PER_SECOND)

    return () => {
      globalThis.clearInterval(interval)
    }
  }, [endsAt])

  const start = (seconds: number): void => {
    const startedAt = Date.now()
    setClock({ endsAt: startedAt + seconds * TIME.MILLISECONDS_PER_SECOND, now: startedAt })
  }

  return { remainingSeconds: Math.max(0, Math.ceil((endsAt - now) / TIME.MILLISECONDS_PER_SECOND)), start }
}
