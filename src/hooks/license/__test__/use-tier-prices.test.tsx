import { createElement } from "react"
import { renderToString } from "react-dom/server"

import { describe, expect, it } from "vite-plus/test"

import { useTierPrices } from "~/src/hooks/license/use-tier-prices"

const Prices = () => createElement("output", null, useTierPrices()?.currency ?? "none")

describe(useTierPrices, () => {
  it("knows no prices while the server renders a page, so the Worker fills its slots", () => {
    const page = createElement(Prices)

    expect(renderToString(page)).toBe("<output>none</output>")
  })
})
