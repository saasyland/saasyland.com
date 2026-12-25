import type { JSX } from "react"

import { useRouterState } from "@tanstack/react-router"

export const NavigationProgress = (): JSX.Element | undefined => {
  const isNavigating = useRouterState({ select: ({ status }) => status === "pending" })

  if (isNavigating) {
    return (
      <div
        aria-hidden
        className="pointer-events-none fixed inset-x-0 top-0 z-100 h-0.5 origin-left bg-ring motion-safe:animate-navigation-progress motion-reduce:animate-navigation-progress-reveal rtl:origin-right"
        data-navigation-progress
      />
    )
  }
}
