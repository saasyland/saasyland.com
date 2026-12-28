import { PRELOAD } from "~/src/modules/_core/constants/preload"
import { browserZodSchemas } from "~/src/modules/_core/zod/browser"

const whenIdle = ({ signal, task }: { readonly signal: AbortSignal; readonly task: () => void }): void => {
  if ("requestIdleCallback" in globalThis) {
    const handle = requestIdleCallback(task)
    signal.addEventListener("abort", () => {
      cancelIdleCallback(handle)
    })

    return
  }

  const timer = setTimeout(task, PRELOAD.IDLE_FALLBACK_DELAY_MS)
  signal.addEventListener("abort", () => {
    clearTimeout(timer)
  })
}

const afterLoad = ({ signal, task }: { readonly signal: AbortSignal; readonly task: () => void }): void => {
  if (document.readyState === "complete") {
    task()

    return
  }

  globalThis.addEventListener("load", task, { once: true, signal })
}

const afterInteraction = ({ signal, task }: { readonly signal: AbortSignal; readonly task: () => void }): void => {
  const listeners = new AbortController()
  signal.addEventListener("abort", () => {
    listeners.abort()
  })
  const interact = (): void => {
    listeners.abort()
    task()
  }
  for (const type of PRELOAD.INTERACTION_EVENTS) {
    globalThis.addEventListener(type, interact, { capture: true, passive: true, signal: listeners.signal })
  }
}

const schedule = ({ preload, signal }: { readonly preload: () => void; readonly signal: AbortSignal }): void => {
  if (browserZodSchemas.dataSaver.safeParse(navigator).success) {
    return
  }

  afterInteraction({
    signal,

    task: () => {
      afterLoad({
        signal,

        task: () => {
          whenIdle({ signal, task: preload })
        },
      })
    },
  })
}

export const preloadAfterInteraction = (preload: () => void): (() => void) => {
  const controller = new AbortController()
  schedule({ preload, signal: controller.signal })

  return () => {
    controller.abort()
  }
}
