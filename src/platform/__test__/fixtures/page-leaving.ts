import { onTestFinished, vi } from "vite-plus/test"

import { PAGE_LEAVING, trackPageLeaving } from "~/src/platform/page-leaving"

export const startPageLeaving = (): void => {
  const listen = vi.spyOn(globalThis, "addEventListener")
  trackPageLeaving(PAGE_LEAVING)
  const listeners = [...listen.mock.calls]
  listen.mockRestore()

  onTestFinished(() => {
    for (const listener of listeners) {
      globalThis.removeEventListener(...listener)
    }

    Reflect.deleteProperty(globalThis, "pageIsLeaving")
  })
}

export const leavePage = (): void => {
  globalThis.dispatchEvent(new Event("beforeunload"))
}

export const restorePage = (): void => {
  globalThis.dispatchEvent(new PageTransitionEvent("pageshow", { persisted: true }))
}

export const showPage = (): void => {
  globalThis.dispatchEvent(new PageTransitionEvent("pageshow"))
}
