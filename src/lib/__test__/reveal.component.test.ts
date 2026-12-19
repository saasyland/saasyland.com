import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { observeReveal } from "~/src/lib/reveal"

type Entry = Pick<IntersectionObserverEntry, "boundingClientRect" | "isIntersecting" | "rootBounds" | "target">

const observe = vi.fn<(element: Element) => void>()
const unobserve = vi.fn<(element: Element) => void>()
const observers: ((entries: Entry[]) => void)[] = []

class TestIntersectionObserver {
  constructor(callback: (entries: Entry[]) => void) {
    observers.push(callback)
  }

  observe(element: Element): void {
    observe(element)
  }

  unobserve(element: Element): void {
    unobserve(element)
  }
}

const intersect = ({
  isIntersecting,
  rootBounds = new DOMRect(0, 0, 1000, 800),
  target,
  top,
}: {
  readonly isIntersecting: boolean
  readonly rootBounds?: DOMRect | null
  readonly target: Element
  readonly top: number
}) => {
  for (const notify of observers) {
    notify([{ boundingClientRect: new DOMRect(0, top, 100, 100), isIntersecting, rootBounds, target }])
  }
}

const element = (): HTMLDivElement => {
  const target = document.createElement("div")
  document.body.replaceChildren(...document.body.children, target)

  return target
}

beforeEach(() => {
  observe.mockClear()
  unobserve.mockClear()
  vi.stubGlobal("IntersectionObserver", TestIntersectionObserver)
  vi.stubGlobal("innerHeight", 800)
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(() => {
    throw new Error("Reveal must use observer entries instead of forcing layout")
  })
})

afterEach(() => {
  document.body.replaceChildren()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("observe reveal", () => {
  it.each([
    { isIntersecting: true, position: "inside", top: 100 },
    { isIntersecting: false, position: "above", top: -200 },
  ])("never hides or animates an element initially $position the viewport", ({ isIntersecting, top }) => {
    const target = element()
    observeReveal(target)

    intersect({ isIntersecting, target, top })
    expect(target).not.toHaveAttribute("data-reveal")
    expect(unobserve).toHaveBeenCalledExactlyOnceWith(target)

    intersect({ isIntersecting: false, target, top: 1000 })
    intersect({ isIntersecting: true, target, top: 400 })
    expect(target).not.toHaveAttribute("data-reveal")
  })

  it("uses the observer viewport and falls back to the window when root bounds are unavailable", () => {
    const observerViewport = element()
    const windowViewport = element()
    observeReveal(observerViewport)
    observeReveal(windowViewport)

    intersect({ isIntersecting: false, rootBounds: new DOMRect(0, 0, 1000, 500), target: observerViewport, top: 600 })
    intersect({ isIntersecting: false, rootBounds: null, target: windowViewport, top: 900 })

    expect(observerViewport).toHaveAttribute("data-reveal", "hidden")
    expect(windowViewport).toHaveAttribute("data-reveal", "hidden")
    expect(observers).toHaveLength(1)
    expect(observe).toHaveBeenCalledTimes(2)
  })
})
