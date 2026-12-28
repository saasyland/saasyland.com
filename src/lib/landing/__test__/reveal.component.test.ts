import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { observeReveal } from "~/src/lib/landing/reveal"
import { intersectionObserver, observersOf, reportIntersectionAt } from "~/src/lib/testing/lib/intersection-observer"

const element = (): HTMLDivElement => {
  const target = document.createElement("div")
  document.body.replaceChildren(...document.body.children, target)

  return target
}

beforeEach(() => {
  vi.stubGlobal("innerHeight", 800)
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => {
    throw new Error("Reveal must use observer entries instead of forcing layout")
  })
})

afterEach(() => {
  document.body.replaceChildren()
})

describe("observe reveal", () => {
  it.each([
    { isIntersecting: true, position: "inside", top: 100 },
    { isIntersecting: false, position: "above", top: -200 },
  ])("never hides or animates an element initially $position the viewport", ({ isIntersecting, top }) => {
    const target = element()
    observeReveal(target)

    reportIntersectionAt({ isIntersecting, target, top })

    expect(target).not.toHaveAttribute("data-reveal")
    expect(intersectionObserver.unobserve).toHaveBeenCalledExactlyOnceWith(target)

    reportIntersectionAt({ isIntersecting: false, target, top: 1000 })
    reportIntersectionAt({ isIntersecting: true, target, top: 400 })

    expect(target).not.toHaveAttribute("data-reveal")
  })

  it("uses the observer viewport and falls back to the window when root bounds are unavailable", () => {
    const observerViewport = element()
    const windowViewport = element()
    observeReveal(observerViewport)
    observeReveal(windowViewport)

    reportIntersectionAt({ isIntersecting: false, rootBounds: new DOMRect(0, 0, 1000, 500), target: observerViewport, top: 600 })
    reportIntersectionAt({ isIntersecting: false, rootBounds: null, target: windowViewport, top: 900 })

    expect(observerViewport).toHaveAttribute("data-reveal", "hidden")
    expect(windowViewport).toHaveAttribute("data-reveal", "hidden")
    expect(observersOf(observerViewport)).toStrictEqual(observersOf(windowViewport))
    expect(intersectionObserver.observe).toHaveBeenCalledTimes(2)
  })
})
