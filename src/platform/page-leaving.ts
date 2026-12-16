import { toScriptJson } from "~/src/lib/script-json"

export interface PageLeaving {
  readonly leaveEvent: string
  readonly stayEvents: readonly string[]
}

export const PAGE_LEAVING: PageLeaving = {
  leaveEvent: "beforeunload",
  stayEvents: ["pageshow", "pointerdown", "keydown"],
}

export const trackPageLeaving = ({ leaveEvent, stayEvents }: PageLeaving): void => {
  globalThis.pageIsLeaving = false

  addEventListener(leaveEvent, () => {
    globalThis.pageIsLeaving = true
  })

  for (const stayEvent of stayEvents) {
    addEventListener(
      stayEvent,
      (event) => {
        if (!(event instanceof PageTransitionEvent) || event.persisted) {
          globalThis.pageIsLeaving = false
        }
      },
      true,
    )
  }
}

export const pageLeavingScript = (): string => `(${trackPageLeaving.toString()})(${toScriptJson(PAGE_LEAVING)})`

export const isPageLeaving = (): boolean => globalThis.pageIsLeaving ?? false
