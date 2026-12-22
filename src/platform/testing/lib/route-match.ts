import type { AnyRouteMatch, AnyRouter } from "@tanstack/react-router"

export const leafRouteMatch = (router: AnyRouter): AnyRouteMatch | undefined => {
  const [leaf] = router.state.matches.toReversed()

  return leaf
}
