import { useSyncExternalStore } from "react"

import { useLocation } from "@tanstack/react-router"

import { TRAVEL_SCROLL } from "~/src/modules/_core/constants/motion"

import { holdScrollAnchoring, travelScroll, watchTravelScroll } from "~/src/lib/browser/travel-scroll"

interface HashScroll {
  readonly hashScrollIntoView?: ReturnType<typeof travelScroll>
  readonly onClickCapture?: () => void
}

export const useHashScroll = (): ((to: string) => HashScroll) => {
  const travel = useSyncExternalStore(watchTravelScroll, travelScroll, () => TRAVEL_SCROLL)
  const pathname = useLocation({ select: (location) => location.pathname })

  return (to) => (to === pathname ? { hashScrollIntoView: travel, onClickCapture: holdScrollAnchoring } : {})
}
