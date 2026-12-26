import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { IDLE_FALLBACK_DELAY_MS, PRELOAD_INTERACTION_EVENTS } from "~/src/modules/_core/constants/preload"

import { preloadAfterInteraction } from "~/src/lib/browser/interaction-preload"

const IDLE_HANDLE = 7

const [FIRST_INTERACTION, SECOND_INTERACTION] = PRELOAD_INTERACTION_EVENTS

const idleCallbacks: IdleRequestCallback[] = []
const requestIdle = vi.fn<(callback: IdleRequestCallback) => number>((callback) => {
  idleCallbacks.push(callback)

  return IDLE_HANDLE
})
const cancelIdle = vi.fn<(handle: number) => void>()
const stops: (() => void)[] = []

const schedule = (preload: () => void): (() => void) => {
  const stop = preloadAfterInteraction(preload)
  stops.push(stop)

  return stop
}

const runIdleCallbacks = (): void => {
  for (const callback of idleCallbacks.splice(0)) {
    callback({ didTimeout: false, timeRemaining: () => 0 })
  }
}

const setReadyState = (state: DocumentReadyState): void => {
  vi.spyOn(document, "readyState", "get").mockReturnValue(state)
}

const finishLoading = (): void => {
  setReadyState("complete")
  globalThis.dispatchEvent(new Event("load"))
}

const interact = (type: (typeof PRELOAD_INTERACTION_EVENTS)[number] = FIRST_INTERACTION): void => {
  document.body.dispatchEvent(new Event(type, { bubbles: true }))
}

beforeEach(() => {
  idleCallbacks.length = 0
  vi.clearAllMocks()
  vi.stubGlobal("requestIdleCallback", requestIdle)
  vi.stubGlobal("cancelIdleCallback", cancelIdle)
})

afterEach(() => {
  for (const stop of stops.splice(0)) {
    stop()
  }

  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  vi.useRealTimers()
})

describe("a page nothing has interacted with", () => {
  it("preloads nothing once it has loaded and is idle, as in a Lighthouse run or a crawler's render", () => {
    const preload = vi.fn<() => void>()
    setReadyState("loading")

    schedule(preload)
    finishLoading()
    runIdleCallbacks()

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

    runIdleCallbacks()

    expect(preload).toHaveBeenCalledOnce()
  })

  it("cancels the idle callback when the caller stops waiting", () => {
    const preload = vi.fn<() => void>()
    setReadyState("complete")

    const stop = schedule(preload)
    interact()
    stop()

    expect(cancelIdle).toHaveBeenCalledWith(IDLE_HANDLE)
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

    runIdleCallbacks()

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
    vi.useFakeTimers()
    setReadyState("complete")
  })

  it("preloads a fixed delay after the first interaction on a page that has loaded", () => {
    const preload = vi.fn<() => void>()

    schedule(preload)
    interact()

    expect("requestIdleCallback" in globalThis).toBe(false)

    vi.advanceTimersByTime(IDLE_FALLBACK_DELAY_MS - 1)

    expect(preload).not.toHaveBeenCalled()

    vi.advanceTimersByTime(1)

    expect(preload).toHaveBeenCalledOnce()
  })

  it("clears the timer when the caller stops waiting", () => {
    const preload = vi.fn<() => void>()

    const stop = schedule(preload)
    interact()
    stop()
    vi.advanceTimersByTime(IDLE_FALLBACK_DELAY_MS)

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
    runIdleCallbacks()

    expect(preload).toHaveBeenCalledOnce()
  })
})

describe("the first interaction", () => {
  beforeEach(() => {
    setReadyState("complete")
  })

  it.each(PRELOAD_INTERACTION_EVENTS)("starts the preloads once the browser is idle after a %s", (type) => {
    const preload = vi.fn<() => void>()

    schedule(preload)
    interact(type)

    expect(preload).not.toHaveBeenCalled()

    runIdleCallbacks()

    expect(preload).toHaveBeenCalledOnce()
  })

  it("stops the listeners, so later interactions schedule nothing more", () => {
    const preload = vi.fn<() => void>()

    schedule(preload)
    interact(FIRST_INTERACTION)
    interact(SECOND_INTERACTION)
    runIdleCallbacks()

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
