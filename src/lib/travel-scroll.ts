import { REDUCED_MOTION_QUERY, STEP_SCROLL, TRAVEL_SCROLL } from "~/src/presentation/theme/motion"

type TravelScroll = typeof STEP_SCROLL | typeof TRAVEL_SCROLL

const ANCHORING = "overflow-anchor"

export const travelScroll = (): TravelScroll => (globalThis.matchMedia(REDUCED_MOTION_QUERY).matches ? STEP_SCROLL : TRAVEL_SCROLL)

export const watchTravelScroll = (onChange: () => void): (() => void) => {
  const motion = globalThis.matchMedia(REDUCED_MOTION_QUERY)
  motion.addEventListener("change", onChange)

  return () => {
    motion.removeEventListener("change", onChange)
  }
}

const releaseScrollAnchoring = (): void => {
  document.documentElement.style.removeProperty(ANCHORING)
}

export const holdScrollAnchoring = (): void => {
  document.documentElement.style.setProperty(ANCHORING, "none")
  globalThis.addEventListener("scrollend", releaseScrollAnchoring, { once: true })
}
