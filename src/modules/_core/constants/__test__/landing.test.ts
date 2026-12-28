import { describe, expect, it } from "vite-plus/test"

import { LANDING } from "~/src/modules/_core/constants/landing"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"

import landing from "~/messages/en-US/pages.landing.json"

describe("the product cases", () => {
  it("lists each product case once, with copy in English, and links only the ones whose waitlist is open to their own host", () => {
    const linked = LANDING.PRODUCT_CASES.filter((product) => product.status === LANDING.PRODUCT_CASE_STATUS.WAITLIST)

    expect(new Set(LANDING.PRODUCT_CASES.map(({ name }) => name)).size).toBe(LANDING.PRODUCT_CASES.length)
    expect(LANDING.PRODUCT_CASES.map(({ id }) => id)).toStrictEqual(Object.keys(landing.cases.items))
    expect(Object.keys(landing.cases.status).toSorted(codeUnitOrder)).toStrictEqual(
      Object.values(LANDING.PRODUCT_CASE_STATUS).toSorted(codeUnitOrder),
    )

    for (const { name, url } of linked) {
      expect(new URL(url).host).toBe(name)
    }
  })
})
