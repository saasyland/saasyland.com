import { useEffect, useEffectEvent } from "react"

import { useRouter } from "@tanstack/react-router"

import { preloadAfterInteraction } from "~/src/lib/interaction-preload"

export const usePreloadAfterInteraction = (preload: () => void): void => {
  const router = useRouter()
  const run = useEffectEvent(preload)

  useEffect(() => {
    const arm = (): (() => void) =>
      preloadAfterInteraction(() => {
        run()
      })
    let disarm = arm()
    const stopListening = router.subscribe("onResolved", () => {
      disarm()
      disarm = arm()
    })

    return () => {
      stopListening()
      disarm()
    }
  }, [router])
}
