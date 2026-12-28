import { useSyncExternalStore } from "react"

import { useLocation } from "@tanstack/react-router"

import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"

import { holdScrollAnchoring, travelScroll, watchTravelScroll } from "~/src/lib/browser/travel-scroll"

export const useHashScroll = () => {
  const travel = useSyncExternalStore(watchTravelScroll, travelScroll, () => PAGE_MOTION.TRAVEL_SCROLL)
  const pathname = useLocation({ select: (location) => location.pathname })

  return (to: string) => (to === pathname ? { hashScrollIntoView: travel, onClickCapture: holdScrollAnchoring } : {})
}
