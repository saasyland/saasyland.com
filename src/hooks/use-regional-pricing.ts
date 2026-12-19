import { useSyncExternalStore } from "react"

import { PPP_CHOICE_EVENT, PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.pricing"

import { readCookie, serializeCookie } from "~/src/lib/cookie"

const subscribeToChoice = (onChange: () => void): (() => void) => {
  globalThis.addEventListener(PPP_CHOICE_EVENT, onChange)

  return () => {
    globalThis.removeEventListener(PPP_CHOICE_EVENT, onChange)
  }
}

const isDeclinedInBrowser = (): boolean => readCookie({ header: document.cookie, name: PPP_COOKIE }) === PPP_DECLINED

const isDeclinedOnServer = (): boolean => false

export const useRegionalPricingDeclined = (): boolean => useSyncExternalStore(subscribeToChoice, isDeclinedInBrowser, isDeclinedOnServer)

export const chooseRegionalPricing = (isSelected: boolean): void => {
  document.cookie = serializeCookie({
    name: PPP_COOKIE,
    options: { secure: globalThis.location.protocol === "https:" },
    value: isSelected ? "" : PPP_DECLINED,
  })
  globalThis.dispatchEvent(new Event(PPP_CHOICE_EVENT))
}
