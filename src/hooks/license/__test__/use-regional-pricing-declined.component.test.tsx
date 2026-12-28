import { act, renderHook } from "@testing-library/react"
import { describe, expect, it } from "vite-plus/test"

import { LICENSE } from "~/src/modules/license/license.constants"
import { chooseRegionalPricing } from "~/src/modules/license/license.pricing"

import { useRegionalPricingDeclined } from "~/src/hooks/license/use-regional-pricing-declined"

import { writeCookie } from "~/src/lib/browser/write-cookie"
import { readCookie } from "~/src/lib/http/cookie"

const storedChoice = (): string | undefined => readCookie({ header: document.cookie, name: LICENSE.PPP.COOKIE })

describe(useRegionalPricingDeclined, () => {
  it("reads a refusal the visitor stored on an earlier visit", () => {
    writeCookie({ name: LICENSE.PPP.COOKIE, value: LICENSE.PPP.DECLINED })

    const { result } = renderHook(() => useRegionalPricingDeclined())

    expect(result.current).toBe(true)
  })

  it("stores each choice in the cookie and shows it in every reader at once", () => {
    const first = renderHook(() => useRegionalPricingDeclined())
    const second = renderHook(() => useRegionalPricingDeclined())

    expect([first.result.current, second.result.current]).toStrictEqual([false, false])

    act(() => {
      chooseRegionalPricing(false)
    })

    expect(storedChoice()).toBe(LICENSE.PPP.DECLINED)
    expect([first.result.current, second.result.current]).toStrictEqual([true, true])

    act(() => {
      chooseRegionalPricing(true)
    })

    expect(storedChoice()).toBe("")
    expect([first.result.current, second.result.current]).toStrictEqual([false, false])

    first.unmount()
    act(() => {
      chooseRegionalPricing(false)
    })

    expect(second.result.current).toBe(true)
  })
})
