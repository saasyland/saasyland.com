import { PAGE_TRANSITIONS } from "~/src/modules/_core/constants/page-transitions"

import { toScriptJson } from "~/src/lib/encoding/script-json"

export const trackPageLeaving = ({ leaveEvent, returnEvent, stayEvents }: typeof PAGE_TRANSITIONS.LEAVING): void => {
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

export const pageLeavingScript = (): string => `(${trackPageLeaving.toString()})(${toScriptJson(PAGE_TRANSITIONS.LEAVING)})`

export const isPageLeaving = (): boolean => globalThis.pageIsLeaving
