import { noop } from "@tanstack/react-query"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { observeScrollProgress } from "~/src/lib/browser/scroll-progress"
import { reportSizes, resizeObserver } from "~/src/lib/testing/lib/resize-observer"

const supports = vi.fn<(condition: string) => boolean>()
const scrollTo = (position: number): void => {
  vi.stubGlobal("scrollY", position)
  globalThis.dispatchEvent(new Event("scroll"))
}

beforeEach(() => {
  vi.spyOn(CSS, "supports").mockImplementation(supports)
  vi.stubGlobal("innerHeight", 800)
})

describe("scroll progress", () => {
  it("leaves the bar to the stylesheet where the browser has scroll timelines", () => {
    supports.mockReturnValue(true)

    expect(observeScrollProgress(document.createElement("div"))).toBe(noop)
    expect(resizeObserver.observe).not.toHaveBeenCalled()
  })

  it("scales the bar with the scroll position until it stops", () => {
    supports.mockReturnValue(false)
    const bar = document.createElement("div")

    const stop = observeScrollProgress(bar)

    expect(resizeObserver.observe).toHaveBeenCalledExactlyOnceWith(document.body)

    reportSizes({ sizes: [{ height: 1800 }], target: document.body })
    scrollTo(500)

    expect(bar.style.transform).toBe("scaleX(0.5)")

    stop()
    scrollTo(1000)

    expect(bar.style.transform).toBe("scaleX(0.5)")
    expect(resizeObserver.disconnect).toHaveBeenCalledOnce()
  })
})
