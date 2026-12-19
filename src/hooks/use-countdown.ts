import { useCallback, useState, useSyncExternalStore } from "react"

import { noop } from "@tanstack/react-query"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

export interface Countdown {
  readonly remainingSeconds: number
  readonly start: (seconds: number) => void
}

const clock = { now: 0 }

const readClock = (): number => clock.now

const readServerClock = (): number => 0

export const useCountdown = (): Countdown => {
  const [endsAt, setEndsAt] = useState(0)

  const subscribe = useCallback(
    (onTick: () => void) => {
      if (endsAt <= clock.now) {
        return noop
      }

      const interval = globalThis.setInterval(() => {
        clock.now = Date.now()
        onTick()
        if (clock.now >= endsAt) {
          globalThis.clearInterval(interval)
        }
      }, MILLISECONDS_PER_SECOND)

      return () => {
        globalThis.clearInterval(interval)
      }
    },
    [endsAt],
  )

  const now = useSyncExternalStore(subscribe, readClock, readServerClock)

  const start = useCallback((seconds: number) => {
    clock.now = Date.now()
    setEndsAt(clock.now + seconds * MILLISECONDS_PER_SECOND)
  }, [])

  return { remainingSeconds: Math.max(0, Math.ceil((endsAt - now) / MILLISECONDS_PER_SECOND)), start }
}
