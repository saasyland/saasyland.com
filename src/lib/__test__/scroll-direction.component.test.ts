import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { present } from "~/src/platform/testing/lib/present"

import { watchScrollDirection } from "~/src/lib/scroll-direction"

const SCREEN_PX = 760
const SCROLL_UP_PX = 40
const JITTER_PX = 10

const scrollTo = (top: number): void => {
  vi.stubGlobal("scrollY", top)
  globalThis.dispatchEvent(new Event("scroll"))
}

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe("scroll direction", () => {
  it("reports a turn upwards and back down once the visitor travels past the threshold, ignoring jitter", () => {
    vi.stubGlobal("scrollY", 0)
    const onFlip = vi.fn<(isScrollingUp: boolean) => void>()
    const stop = watchScrollDirection(onFlip)

    scrollTo(SCREEN_PX)
    scrollTo(SCREEN_PX - JITTER_PX)

    expect(onFlip).not.toHaveBeenCalled()

    scrollTo(SCREEN_PX - SCROLL_UP_PX)

    expect(onFlip).toHaveBeenLastCalledWith(true)

    scrollTo(SCREEN_PX - SCROLL_UP_PX - JITTER_PX)
    scrollTo(SCREEN_PX - SCROLL_UP_PX)

    expect(onFlip).toHaveBeenCalledOnce()

    scrollTo(SCREEN_PX)

    expect(onFlip).toHaveBeenLastCalledWith(false)
    expect(onFlip).toHaveBeenCalledTimes(2)

    stop()
  })

  it("listens passively and stops listening when it is stopped", () => {
    const add = vi.spyOn(globalThis, "addEventListener")
    const remove = vi.spyOn(globalThis, "removeEventListener")
    const onFlip = vi.fn<(isScrollingUp: boolean) => void>()

    const stop = watchScrollDirection(onFlip)
    stop()
    scrollTo(SCREEN_PX)
    scrollTo(0)

    expect(add).toHaveBeenCalledExactlyOnceWith("scroll", expect.any(Function), { passive: true })

    const [, listener] = present(add.mock.lastCall)

    expect(remove).toHaveBeenCalledExactlyOnceWith("scroll", listener)
    expect(onFlip).not.toHaveBeenCalled()
  })
})
