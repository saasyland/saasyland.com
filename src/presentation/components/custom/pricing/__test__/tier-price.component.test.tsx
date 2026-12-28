import { render, screen } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE } from "~/src/modules/license/license.constants"

import { TierPrice } from "~/src/presentation/components/custom/pricing/tier-price"
import { TierPriceInHours } from "~/src/presentation/components/custom/pricing/tier-price-in-hours"

const renderPrices = (locale: typeof I18N.SUPPORTED_LOCALE.EN_US | typeof I18N.SUPPORTED_LOCALE.PL_PL = I18N.SUPPORTED_LOCALE.EN_US) =>
  render(
    <IntlProvider locale={locale} messages={{}} timeZone={I18N.DEFAULT_TIMEZONE}>
      <ul>
        {LICENSE.TIERS.map((tier) => (
          <li key={tier}>
            <TierPrice tier={tier} />
          </li>
        ))}
        <li>
          <TierPriceInHours tier={LICENSE.TIER.CORE} />
        </li>
      </ul>
    </IntlProvider>,
  )

describe(TierPrice, () => {
  it.each([I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL] as const)(
    "prints every tier's price from the page's Polar prices, formatted for %s",
    (locale) => {
      stampTierPrices()
      renderPrices(locale)

      expect(screen.getAllByRole("listitem").map((item) => item.textContent.replaceAll(/\s/gu, " "))).toStrictEqual([
        ...LICENSE.TIERS.map((tier) =>
          new Intl.NumberFormat(locale, I18N.FORMATS.number.price).format(LICENSE_TEST_PRICES[tier]).replaceAll(/\s/gu, " "),
        ),
        new Intl.NumberFormat(locale, { style: "unit", unit: "hour", unitDisplay: "long" }).format(2),
      ])
    },
  )

  it("leaves each slot empty, for the Worker to fill, on a page without prices", () => {
    renderPrices()

    expect(screen.getAllByRole("listitem").map((item) => item.textContent)).toStrictEqual(["", "", "", ""])
    expect(document.querySelector(`[${LICENSE.TIER_PRICE_SLOT.PRICE}="${LICENSE.TIER.CORE}"]`)).toBeInTheDocument()
    expect(document.querySelector(`[${LICENSE.TIER_PRICE_SLOT.HOURS}="${LICENSE.TIER.CORE}"]`)).toBeInTheDocument()
  })
})
