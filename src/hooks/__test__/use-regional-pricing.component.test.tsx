import { act, renderHook } from "@testing-library/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { PPP_COOKIE, PPP_DECLINED } from "~/src/modules/license/license.constants"
import { chooseRegionalPricing } from "~/src/modules/license/license.regional-pricing"

import { useRegionalPricingDeclined } from "~/src/hooks/use-regional-pricing"

import { readCookie } from "~/src/lib/http/cookie"

const storedChoice = (): string | undefined => readCookie({ header: document.cookie, name: PPP_COOKIE })

describe("useRegionalPricingDeclined", () => {
  afterEach(() => {
    chooseRegionalPricing(true)
  })

  it("reads a refusal the visitor stored on an earlier visit", () => {
    document.cookie = `${PPP_COOKIE}=${PPP_DECLINED}`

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

    expect(storedChoice()).toBe(PPP_DECLINED)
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
