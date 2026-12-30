import { describe, expect, it, vi } from "vite-plus/test"

import { isPageScrollingUp, watchScrollDirection } from "~/src/lib/browser/scroll-direction"

const SCREEN_PX = 760
const SCROLL_UP_PX = 40
const JITTER_PX = 10

const scrollTo = (top: number): void => {
  vi.stubGlobal("scrollY", top)
  globalThis.dispatchEvent(new Event("scroll"))
}

describe("scroll direction", () => {
  it("reports a turn upwards and back down once the visitor travels past the threshold, ignoring jitter", () => {
    vi.stubGlobal("scrollY", 0)
    const onChange = vi.fn<() => void>()
    const stop = watchScrollDirection(onChange)

    scrollTo(SCREEN_PX)
    scrollTo(SCREEN_PX - JITTER_PX)

    expect(onChange).not.toHaveBeenCalled()

    scrollTo(SCREEN_PX - SCROLL_UP_PX)

    expect(isPageScrollingUp()).toBe(true)

    scrollTo(SCREEN_PX - SCROLL_UP_PX - JITTER_PX)
    scrollTo(SCREEN_PX - SCROLL_UP_PX)

    expect(onChange).toHaveBeenCalledOnce()

    scrollTo(SCREEN_PX)

    expect(isPageScrollingUp()).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(2)

    stop()
  })

  it("listens passively and stops listening when it is stopped", () => {
    const add = vi.spyOn(globalThis, "addEventListener")
    const remove = vi.spyOn(globalThis, "removeEventListener")
    const onChange = vi.fn<() => void>()

    const stop = watchScrollDirection(onChange)
    stop()
    scrollTo(SCREEN_PX)
    scrollTo(0)

    expect(add).toHaveBeenCalledExactlyOnceWith("scroll", expect.any(Function), { passive: true })
    expect(remove).toHaveBeenCalledExactlyOnceWith("scroll", add.mock.calls[0]?.[1])
    expect(onChange).not.toHaveBeenCalled()
  })

  it("starts over once it is stopped, so the next page does not open as if the visitor were scrolling up", () => {
    vi.stubGlobal("scrollY", SCREEN_PX)
    const stop = watchScrollDirection(vi.fn<() => void>())
    scrollTo(0)

    expect(isPageScrollingUp()).toBe(true)

    stop()

    expect(isPageScrollingUp()).toBe(false)
  })
})
