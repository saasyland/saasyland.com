import { isbot } from "isbot"
import * as zod from "zod"

export const IDLE_FALLBACK_DELAY_MS = 1000

export const PRELOAD_INTERACTION_EVENTS = ["focusin", "keydown", "pointerdown", "pointermove"] as const

const dataSaverSchema = zod.object({ connection: zod.object({ saveData: zod.literal(true) }) })

const whenIdle = (task: () => void, signal: AbortSignal): void => {
  if ("requestIdleCallback" in globalThis) {
    const handle = requestIdleCallback(task)
    signal.addEventListener("abort", () => {
      cancelIdleCallback(handle)
    })
    return
  }
  const timer = setTimeout(task, IDLE_FALLBACK_DELAY_MS)
  signal.addEventListener("abort", () => {
    clearTimeout(timer)
  })
}

const afterLoad = (task: () => void, signal: AbortSignal): void => {
  if (document.readyState === "complete") {
    task()
    return
  }
  globalThis.addEventListener("load", task, { once: true, signal })
}

const afterInteraction = (task: () => void, signal: AbortSignal): void => {
  const listeners = new AbortController()
  signal.addEventListener("abort", () => {
    listeners.abort()
  })
  const interact = (): void => {
    listeners.abort()
    task()
  }
  for (const type of PRELOAD_INTERACTION_EVENTS) {
    globalThis.addEventListener(type, interact, { capture: true, passive: true, signal: listeners.signal })
  }
}

const schedule = (preload: () => void, signal: AbortSignal): void => {
  if (dataSaverSchema.safeParse(navigator).success) {
    return
  }
  const whenLoaded = (): void => {
    afterLoad(() => {
      whenIdle(preload, signal)
    }, signal)
  }
  if (isbot(navigator.userAgent)) {
    afterInteraction(whenLoaded, signal)
    return
  }
  whenLoaded()
}

export const preloadWhenIdle = (preload: () => void): (() => void) => {
  const controller = new AbortController()
  schedule(preload, controller.signal)
  return () => {
    controller.abort()
  }
}
