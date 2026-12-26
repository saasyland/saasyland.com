import { PAGE_LEAVING } from "~/src/modules/_core/constants/navigation"

import { toScriptJson } from "~/src/lib/encoding/script-json"

export const trackPageLeaving = ({ leaveEvent, returnEvent, stayEvents }: typeof PAGE_LEAVING): void => {
  globalThis.pageIsLeaving = false

  globalThis.addEventListener(leaveEvent, () => {
    globalThis.pageIsLeaving = true
  })
  globalThis.addEventListener(
    returnEvent,
    (event) => {
      if (event instanceof PageTransitionEvent && event.persisted) {
        globalThis.pageIsLeaving = false
      }
    },
    true,
  )

  for (const event of stayEvents) {
    globalThis.addEventListener(
      event,
      () => {
        globalThis.pageIsLeaving = false
      },
      true,
    )
  }
}

export const pageLeavingScript = (): string => `(${trackPageLeaving.toString()})(${toScriptJson(PAGE_LEAVING)})`

export const isPageLeaving = (): boolean => globalThis.pageIsLeaving
