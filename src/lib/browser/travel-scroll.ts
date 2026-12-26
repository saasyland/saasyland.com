import { REDUCED_MOTION_QUERY, STEP_SCROLL, TRAVEL_SCROLL } from "~/src/modules/_core/constants/motion"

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

export const returnToTop = (): void => {
  holdScrollAnchoring()
  globalThis.scrollTo({ behavior: travelScroll().behavior, top: 0 })

  const heading = document.querySelector("h1")
  if (heading) {
    heading.tabIndex = -1
    heading.focus({ preventScroll: true })
  }
}
