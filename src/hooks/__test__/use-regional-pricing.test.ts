import { createElement } from "react"
import { renderToString } from "react-dom/server"

import { describe, expect, it } from "vite-plus/test"

import { useRegionalPricingDeclined } from "~/src/hooks/use-regional-pricing"

const Offer = () => createElement("output", null, String(useRegionalPricingDeclined()))

describe("useRegionalPricingDeclined", () => {
  it("offers regional pricing while the server renders a page, which holds no visitor's choice", () => {
    expect(renderToString(createElement(Offer))).toBe("<output>false</output>")
  })
})
