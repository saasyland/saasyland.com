import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { LICENSE } from "~/src/modules/license/license.constants"
import { chooseRegionalPricing, isRegionalPricingDeclined, subscribeToRegionalPricingChoice } from "~/src/modules/license/license.pricing"

import { readCookie } from "~/src/lib/http/cookie"

const storedChoice = (): string | undefined => readCookie({ header: document.cookie, name: LICENSE.PPP.COOKIE })

describe("regional pricing choice", () => {
  afterEach(() => {
    chooseRegionalPricing(true)
  })

  it("stores each choice in the cookie, reads it back and tells every subscriber", () => {
    const onChange = vi.fn<() => void>()
    const unsubscribe = subscribeToRegionalPricingChoice(onChange)

    expect(isRegionalPricingDeclined()).toBe(false)

    chooseRegionalPricing(false)

    expect(storedChoice()).toBe(LICENSE.PPP.DECLINED)
    expect(isRegionalPricingDeclined()).toBe(true)
    expect(onChange).toHaveBeenCalledOnce()

    chooseRegionalPricing(true)

    expect(storedChoice()).toBe("")
    expect(isRegionalPricingDeclined()).toBe(false)
    expect(onChange).toHaveBeenCalledTimes(2)

    unsubscribe()
    chooseRegionalPricing(false)

    expect(onChange).toHaveBeenCalledTimes(2)
  })
})
