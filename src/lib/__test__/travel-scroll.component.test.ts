import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { endScroll, scrollAnchoring } from "~/src/platform/testing/lib/scroll-anchoring"

import { REDUCED_MOTION_QUERY, STEP_SCROLL, TRAVEL_SCROLL } from "~/src/presentation/theme/motion"

import { holdScrollAnchoring, travelScroll, watchTravelScroll } from "~/src/lib/travel-scroll"

const motionPreference = ({ matches }: { readonly matches: boolean }) => {
  const preference = {
    addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
    matches,
    removeEventListener: vi.fn<(type: string, listener: () => void) => void>(),
  }
  const matchMedia = vi.fn((_query: string) => preference)
  vi.stubGlobal("matchMedia", matchMedia)

  return { matchMedia, preference }
}

afterEach(() => {
  endScroll()
  vi.unstubAllGlobals()
})

describe("travel scroll", () => {
  it("glides to where the visitor asked to go and asks the reduced-motion query", () => {
    const { matchMedia } = motionPreference({ matches: false })

    expect(travelScroll()).toBe(TRAVEL_SCROLL)
    expect(matchMedia).toHaveBeenCalledExactlyOnceWith(REDUCED_MOTION_QUERY)
  })

  it("moves in one step when the visitor prefers reduced motion", () => {
    motionPreference({ matches: true })

    expect(travelScroll()).toBe(STEP_SCROLL)
  })

  it("follows a change of the motion preference until it stops watching", () => {
    const { matchMedia, preference } = motionPreference({ matches: false })
    const onChange = vi.fn<() => void>()

    const stop = watchTravelScroll(onChange)

    expect(matchMedia).toHaveBeenCalledExactlyOnceWith(REDUCED_MOTION_QUERY)
    expect(preference.addEventListener).toHaveBeenCalledExactlyOnceWith("change", onChange)
    expect(preference.removeEventListener).not.toHaveBeenCalled()

    stop()

    expect(preference.removeEventListener).toHaveBeenCalledExactlyOnceWith("change", onChange)
  })
})

describe("scroll anchoring during a glide", () => {
  it("is off from the start of a glide until the scroll ends", () => {
    holdScrollAnchoring()

    expect(scrollAnchoring()).toBe("none")

    endScroll()

    expect(scrollAnchoring()).toBe("")
  })

  it("comes back at the first scroll end after any number of glides and is held again by the next one", () => {
    holdScrollAnchoring()
    holdScrollAnchoring()
    endScroll()

    expect(scrollAnchoring()).toBe("")

    holdScrollAnchoring()

    expect(scrollAnchoring()).toBe("none")
  })
})
