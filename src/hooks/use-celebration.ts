import { useEffect } from "react"

import { triggerConfetti } from "~/src/lib/browser/confetti"

export const useCelebration = (isCelebrating: boolean): void => {
  useEffect(() => {
    if (isCelebrating) {
      triggerConfetti()
    }
  }, [isCelebrating])
}
