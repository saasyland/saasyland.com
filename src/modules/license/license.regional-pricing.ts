import { PPP_CHOICE_EVENT, PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.constants"

import { readCookie, serializeCookie } from "~/src/lib/http/cookie"

export const subscribeToRegionalPricingChoice = (onChange: () => void): (() => void) => {
  globalThis.addEventListener(PPP_CHOICE_EVENT, onChange)

  return () => {
    globalThis.removeEventListener(PPP_CHOICE_EVENT, onChange)
  }
}

export const isRegionalPricingDeclined = (): boolean => readCookie({ header: document.cookie, name: PPP_COOKIE }) === PPP_DECLINED

export const chooseRegionalPricing = (isSelected: boolean): void => {
  document.cookie = serializeCookie({
    name: PPP_COOKIE,
    options: { secure: globalThis.location.protocol === "https:" },
    value: isSelected ? "" : PPP_DECLINED,
  })
  globalThis.dispatchEvent(new Event(PPP_CHOICE_EVENT))
}
