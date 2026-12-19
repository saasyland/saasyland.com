import { noop } from "@tanstack/react-query"
import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { observeScrollProgress } from "~/src/lib/scroll-progress"

const supports = vi.fn<(condition: string) => boolean>()
const disconnect = vi.fn<() => void>()
const observe = vi.fn<(element: Element) => void>()
const measurements: ((entries: readonly { readonly contentRect: Pick<DOMRectReadOnly, "height"> }[]) => void)[] = []

const TestResizeObserver = vi.fn(function resizeObserver(
  this: Pick<ResizeObserver, "disconnect" | "observe">,
  callback: (typeof measurements)[number],
) {
  measurements.push(callback)
  this.disconnect = disconnect
  this.observe = observe
})

const scrollTo = (position: number): void => {
  vi.stubGlobal("scrollY", position)
  globalThis.dispatchEvent(new Event("scroll"))
}

beforeEach(() => {
  measurements.length = 0
  vi.spyOn(CSS, "supports").mockImplementation(supports)
  vi.stubGlobal("ResizeObserver", TestResizeObserver)
  vi.stubGlobal("innerHeight", 800)
})

afterEach(() => {
  vi.clearAllMocks()
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("scroll progress", () => {
  it("leaves the bar to the stylesheet where the browser has scroll timelines", () => {
    supports.mockReturnValue(true)

    expect(observeScrollProgress(document.createElement("div"))).toBe(noop)
    expect(TestResizeObserver).not.toHaveBeenCalled()
  })

  it("scales the bar with the scroll position until it stops", () => {
    supports.mockReturnValue(false)
    const bar = document.createElement("div")

    const stop = observeScrollProgress(bar)
    expect(observe).toHaveBeenCalledExactlyOnceWith(document.body)
    measurements[0]?.([{ contentRect: { height: 1800 } }])
    scrollTo(500)
    expect(bar.style.transform).toBe("scaleX(0.5)")

    stop()
    scrollTo(1000)
    expect(bar.style.transform).toBe("scaleX(0.5)")
    expect(disconnect).toHaveBeenCalledOnce()
  })
})
