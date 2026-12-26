import { screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { expect, it, vi } from "vite-plus/test"

import { formattedText, getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { READ_OUTCOME } from "~/src/modules/_core/constants/outcome"
import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import type { getUpgradePrice } from "~/src/modules/license/use-cases/get-upgrade-price"

import { renderWithRouter } from "~/src/lib/testing/lib/render"

import { UpgradeOffer } from "~/src/presentation/components/custom/app/license/upgrade-offer"

import pricingMessages from "~/messages/en-US/components.custom.pricing.json"
import pagesLicenseMessages from "~/messages/en-US/pages.license.json"

const upgradePriceMock = vi.hoisted(() => vi.fn<() => ReturnType<typeof getUpgradePrice>>())

vi.mock(import("~/src/modules/license/use-cases/get-upgrade-price"), async (importOriginal) => {
  const actual = await importOriginal()

  return { ...actual, upgradePriceQuery: (input) => ({ ...actual.upgradePriceQuery(input), queryFn: upgradePriceMock }) }
})

const { upgrade: copy } = pagesLicenseMessages

it("says the upgrade price could not be worked out, without a checkout, when its price cannot be read", async () => {
  upgradePriceMock.mockResolvedValue({ outcome: READ_OUTCOME.UNAVAILABLE })
  renderWithRouter({
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale="en-US" messages={getTestMessages("en-US")} timeZone={I18N.DEFAULT_TIMEZONE}>
        <UpgradeOffer tier={LICENSE_TIER.COMPLETE} />
      </IntlProvider>
    ),
  })

  const card = await screen.findByRole("region", {
    name: formattedText({ message: copy.title, values: { tier: pricingMessages.tiers.complete.name } }),
  })

  expect(within(card).getByRole("status")).toHaveTextContent(copy.unavailable)
  expect(within(card).queryByRole("button")).toBeNull()
})
