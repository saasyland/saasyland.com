import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"

const ANCHORING = "overflow-anchor"

export const travelScroll = () =>
  globalThis.matchMedia(PAGE_MOTION.REDUCED_QUERY).matches ? PAGE_MOTION.STEP_SCROLL : PAGE_MOTION.TRAVEL_SCROLL

export const watchTravelScroll = (onChange: () => void): (() => void) => {
  const motion = globalThis.matchMedia(PAGE_MOTION.REDUCED_QUERY)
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
