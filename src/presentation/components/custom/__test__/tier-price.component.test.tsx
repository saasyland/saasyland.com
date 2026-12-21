import { cleanup, render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, describe, expect, it } from "vite-plus/test"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE_TIER, LICENSE_TIERS } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"

import { TierPrice } from "~/src/presentation/components/custom/tier-price"
import { TierPriceInHours } from "~/src/presentation/components/custom/tier-price-in-hours"

const renderPrices = (locale: "en-US" | "pl-PL" = "en-US") =>
  render(
    <IntlProvider locale={locale} messages={{}} timeZone="UTC">
      <ul>
        {LICENSE_TIERS.map((tier) => (
          <li key={tier}>
            <TierPrice tier={tier} />
          </li>
        ))}
        <li>
          <TierPriceInHours tier={LICENSE_TIER.CORE} />
        </li>
      </ul>
    </IntlProvider>,
  )

afterEach(cleanup)

describe("TierPrice", () => {
  it.each(["en-US", "pl-PL"] as const)("prints every tier's price from the page's Polar prices, formatted for %s", (locale) => {
    stampTierPrices()
    renderPrices(locale)

    expect(screen.getAllByRole("listitem").map((item) => item.textContent.replaceAll(/\s/gu, " "))).toStrictEqual([
      ...LICENSE_TIERS.map((tier) =>
        new Intl.NumberFormat(locale, CURRENCY_FORMAT).format(LICENSE_TEST_PRICES[tier]).replaceAll(/\s/gu, " "),
      ),
      new Intl.NumberFormat(locale, { style: "unit", unit: "hour", unitDisplay: "long" }).format(2),
    ])
  })

  it("leaves each slot empty, for the Worker to fill, on a page without prices", () => {
    renderPrices()

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(["", "", "", ""])
    expect(document.querySelector(`[${TIER_PRICE_SLOT.PRICE}="${LICENSE_TIER.CORE}"]`)).toBeInTheDocument()
    expect(document.querySelector(`[${TIER_PRICE_SLOT.HOURS}="${LICENSE_TIER.CORE}"]`)).toBeInTheDocument()
  })
})
