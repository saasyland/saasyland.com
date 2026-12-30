import { useCallback, useState, useSyncExternalStore } from "react"

import { TIME } from "~/src/modules/_core/constants/time"

import { watchClockUntil } from "~/src/lib/browser/clock"

export const useCountdown = () => {
  const [end, setEnd] = useState(0)

  const watchClock = useCallback((onTick: () => void) => watchClockUntil({ end, onTick }), [end])
  const secondsLeft = (): number => Math.max(0, Math.ceil((end - Date.now()) / TIME.MILLISECONDS_PER_SECOND))

  return {
    remainingSeconds: useSyncExternalStore(watchClock, secondsLeft, secondsLeft),

    start: (seconds: number) => {
      setEnd(Date.now() + seconds * TIME.MILLISECONDS_PER_SECOND)
    },
  }
}
