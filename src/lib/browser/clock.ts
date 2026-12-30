import { noop } from "@tanstack/react-query"

import { TIME } from "~/src/modules/_core/constants/time"

export const watchClockUntil = ({ end, onTick }: { readonly end: number; readonly onTick: () => void }): (() => void) => {
  if (Date.now() < end) {
    const ticking = setInterval(() => {
      if (Date.now() >= end) {
        clearInterval(ticking)
      }

      onTick()
    }, TIME.MILLISECONDS_PER_SECOND)

    return () => {
      clearInterval(ticking)
    }
  }

  return noop
}
