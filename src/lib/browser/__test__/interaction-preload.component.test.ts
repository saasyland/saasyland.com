import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { PRELOAD } from "~/src/modules/_core/constants/preload"

import { preloadAfterInteraction } from "~/src/lib/browser/interaction-preload"
import { becomeIdle, cancelIdle, requestIdle, stubIdleCallback } from "~/src/lib/testing/lib/idle-callback"

const [FIRST_INTERACTION, SECOND_INTERACTION] = PRELOAD.INTERACTION_EVENTS

const waits: AbortController[] = []

const schedule = (preload: () => void): (() => void) => {
  const waiting = new AbortController()
  waits.push(waiting)
  preloadAfterInteraction({ preload, signal: waiting.signal })

  return () => {
    waiting.abort()
  }
}

const setReadyState = (state: DocumentReadyState): void => {
  vi.spyOn(document, "readyState", "get").mockReturnValue(state)
}

const finishLoading = (): void => {
  setReadyState("complete")
  globalThis.dispatchEvent(new Event("load"))
}

const interact = (type: (typeof PRELOAD.INTERACTION_EVENTS)[number] = FIRST_INTERACTION): void => {
  document.body.dispatchEvent(new Event(type, { bubbles: true }))
}

beforeEach(() => {
  stubIdleCallback()
})

afterEach(() => {
  for (const waiting of waits.splice(0)) {
    waiting.abort()
  }
})

describe("a page nothing has interacted with", () => {
  it("preloads nothing once it has loaded and is idle, as in a Lighthouse run or a crawler's render", () => {
    const preload = vi.fn<() => void>()
    setReadyState("loading")

    schedule(preload)
    finishLoading()
    becomeIdle()

    expect(requestIdle).not.toHaveBeenCalled()
    expect(preload).not.toHaveBeenCalled()
  })
})

describe("a page that has loaded", () => {
  it("preloads only once the browser reports that it is idle after the first interaction", () => {
    const preload = vi.fn<() => void>()
    setReadyState("complete")

    schedule(preload)
    interact()

    expect(requestIdle).toHaveBeenCalledOnce()
    expect(preload).not.toHaveBeenCalled()

    becomeIdle()

    expect(preload).toHaveBeenCalledOnce()
  })

  it("cancels the idle callback when the caller stops waiting", () => {
    const preload = vi.fn<() => void>()
    setReadyState("complete")

    const stop = schedule(preload)
    interact()
    stop()

    becomeIdle()

    expect(cancelIdle).toHaveBeenCalledOnce()
    expect(preload).not.toHaveBeenCalled()
  })
})

describe("a page that is still loading", () => {
  it("waits for the load event after an interaction before it waits for idle", () => {
    const preload = vi.fn<() => void>()
    setReadyState("interactive")

    schedule(preload)
    interact()

    expect(requestIdle).not.toHaveBeenCalled()

    finishLoading()

    expect(requestIdle).toHaveBeenCalledOnce()

    becomeIdle()

    expect(preload).toHaveBeenCalledOnce()
  })

  it("schedules nothing after the load event when the caller stopped waiting before it", () => {
    const preload = vi.fn<() => void>()
    setReadyState("loading")

    const stop = schedule(preload)
    interact()
    stop()
    finishLoading()

    expect(requestIdle).not.toHaveBeenCalled()
    expect(preload).not.toHaveBeenCalled()
  })
})

describe("a browser without requestIdleCallback", () => {
  beforeEach(() => {
    vi.unstubAllGlobals()
    vi.useFakeTimers({ toFake: ["clearTimeout", "setTimeout"] })
    setReadyState("complete")
  })

  it("preloads a fixed delay after the first interaction on a page that has loaded", () => {
    const preload = vi.fn<() => void>()

    schedule(preload)
    interact()

    expect("requestIdleCallback" in globalThis).toBe(false)

    vi.advanceTimersByTime(PRELOAD.IDLE_FALLBACK_DELAY_MS - 1)

    expect(preload).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)

    expect(preload).toHaveBeenCalledOnce()
  })

  it("clears the timer when the caller stops waiting", () => {
    const preload = vi.fn<() => void>()

    const stop = schedule(preload)
    interact()
    stop()
    vi.advanceTimersByTime(PRELOAD.IDLE_FALLBACK_DELAY_MS)

    expect(preload).not.toHaveBeenCalled()
  })
})

describe("a visitor who has turned on data saver", () => {
  it("never preloads, after an interaction, the load event or once the browser is idle", () => {
    const preload = vi.fn<() => void>()
    vi.stubGlobal("navigator", { connection: { saveData: true } })
    setReadyState("loading")

    schedule(preload)
    interact()
    finishLoading()

    expect(requestIdle).not.toHaveBeenCalled()
    expect(preload).not.toHaveBeenCalled()
  })

  it("still preloads for a visitor whose connection does not save data", () => {
    const preload = vi.fn<() => void>()
    vi.stubGlobal("navigator", { connection: { saveData: false } })
    setReadyState("complete")

    schedule(preload)
    interact()
    becomeIdle()

    expect(preload).toHaveBeenCalledOnce()
  })
})

describe("the first interaction", () => {
  beforeEach(() => {
    setReadyState("complete")
  })

  it.each(PRELOAD.INTERACTION_EVENTS)("starts the preloads once the browser is idle after a %s", (type) => {
    const preload = vi.fn<() => void>()

    schedule(preload)
    interact(type)

    expect(preload).not.toHaveBeenCalled()

    becomeIdle()

    expect(preload).toHaveBeenCalledOnce()
  })

  it("stops the listeners, so later interactions schedule nothing more", () => {
    const preload = vi.fn<() => void>()

    schedule(preload)
    interact(FIRST_INTERACTION)
    interact(SECOND_INTERACTION)
    becomeIdle()

    expect(requestIdle).toHaveBeenCalledOnce()
    expect(preload).toHaveBeenCalledOnce()
  })

  it("schedules nothing when the caller stopped waiting before it", () => {
    const preload = vi.fn<() => void>()

    schedule(preload)()
    interact(FIRST_INTERACTION)

    expect(requestIdle).not.toHaveBeenCalled()
  })
})
