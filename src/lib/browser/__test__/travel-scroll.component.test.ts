import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { PAGE_MOTION } from "~/src/modules/_core/constants/page-motion"

import { holdScrollAnchoring, returnToTop, travelScroll, watchTravelScroll } from "~/src/lib/browser/travel-scroll"
import { endScroll, scrollAnchoring } from "~/src/lib/testing/lib/scroll-anchoring"

const motionPreference = ({ matches }: { readonly matches: boolean }) => {
  const preference = {
    addEventListener: vi.fn<(type: string, listener: () => void) => void>(),
    matches,
    removeEventListener: vi.fn<(type: string, listener: () => void) => void>(),
  }
  const matchMedia = vi.fn<(query: string) => typeof preference>(() => preference)
  vi.stubGlobal("matchMedia", matchMedia)

  return { matchMedia, preference }
}

afterEach(() => {
  endScroll()
  document.body.replaceChildren()
})

describe("travel scroll", () => {
  it("glides to where the visitor asked to go and asks the reduced-motion query", () => {
    const { matchMedia } = motionPreference({ matches: false })

    expect(travelScroll()).toBe(PAGE_MOTION.TRAVEL_SCROLL)
    expect(matchMedia).toHaveBeenCalledExactlyOnceWith(PAGE_MOTION.REDUCED_QUERY)
  })

  it("moves in one step when the visitor prefers reduced motion", () => {
    motionPreference({ matches: true })

    expect(travelScroll()).toBe(PAGE_MOTION.STEP_SCROLL)
  })

  it("follows a change of the motion preference until it stops watching", () => {
    const { matchMedia, preference } = motionPreference({ matches: false })
    const onChange = vi.fn<() => void>()

    const stop = watchTravelScroll(onChange)

    expect(matchMedia).toHaveBeenCalledExactlyOnceWith(PAGE_MOTION.REDUCED_QUERY)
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

describe("return to top", () => {
  it("glides to the top with scroll anchoring held and moves focus to the page heading without scrolling to it", () => {
    motionPreference({ matches: false })
    const scrollTo = vi.fn<(options: ScrollToOptions) => void>()
    vi.stubGlobal("scrollTo", scrollTo)
    const heading = document.createElement("h1")
    const focus = vi.spyOn(heading, "focus")
    document.body.replaceChildren(heading)

    returnToTop()

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ behavior: PAGE_MOTION.TRAVEL_SCROLL.behavior, top: 0 })
    expect(scrollAnchoring()).toBe("none")
    expect(heading.tabIndex).toBe(-1)
    expect(focus).toHaveBeenCalledExactlyOnceWith({ preventScroll: true })
  })

  it("leaves focus where it is on a page without a heading", () => {
    motionPreference({ matches: true })
    const scrollTo = vi.fn<(options: ScrollToOptions) => void>()
    vi.stubGlobal("scrollTo", scrollTo)
    const button = document.createElement("button")
    document.body.replaceChildren(button)
    button.focus()

    returnToTop()

    expect(scrollTo).toHaveBeenCalledExactlyOnceWith({ behavior: PAGE_MOTION.STEP_SCROLL.behavior, top: 0 })
    expect(button).toHaveFocus()
  })
})
