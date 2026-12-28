import { createRootRoute, createRoute, defaultStringifySearch } from "@tanstack/react-router"
import { cleanup, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { beforeEach, describe, expect, it } from "vite-plus/test"

import { getTestMessages, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"

import { createTestRouter, renderWithRouter } from "~/src/lib/testing/render/render"

import { SignUpOrderSummary } from "~/src/presentation/components/custom/auth/sign-up-order-summary"
import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/auth/sign-up-order-summary-pending"

import pricing from "~/messages/en-US/components.custom.pricing.json"
import plPricing from "~/messages/pl-PL/components.custom.pricing.json"
import { ROUTES } from "~/src/routes"

const signUpRouter = (tier: License["select"]["tier"]) => {
  const root = createRootRoute()
  const signUp = createRoute({ getParentRoute: () => root, path: ROUTES.AUTH.SIGN_UP })
  const redirect = `${ROUTES.APP.LICENSE}${defaultStringifySearch({ tier })}`

  return createTestRouter({
    path: `${ROUTES.AUTH.SIGN_UP}${defaultStringifySearch({ redirect })}`,
    routeTree: root.addChildren([signUp]),
  })
}

const listPrice = ({ locale, tier }: { readonly locale: I18n["locale"]; readonly tier: License["select"]["tier"] }): string =>
  new Intl.NumberFormat(locale, I18N.FORMATS.number.price).format(LICENSE_TEST_PRICES[tier]).replaceAll(/\s/gu, " ")

const renderSummary = ({
  locale = I18N.DEFAULT_LOCALE,
  tier,
}: {
  readonly locale?: I18n["locale"]
  readonly tier: License["select"]["tier"]
}) =>
  renderWithRouter({
    router: signUpRouter(tier),
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <SignUpOrderSummary />
      </IntlProvider>
    ),
  })

beforeEach(() => {
  stampTierPrices()
})

describe(SignUpOrderSummary, () => {
  it.each(LICENSE.TIERS)("heads the order with the name of %s, its price from Polar and its one-time period", (tier) => {
    renderSummary({ tier })

    const heading = screen.getByRole("heading", { level: 2, name: new RegExp(`^${pricing.tiers[tier].name}`, "u") })

    expect(screen.getByRole("region")).toContainElement(heading)
    expect(
      within(heading)
        .getAllByText(listPrice({ locale: I18N.DEFAULT_LOCALE, tier }))
        .at(0),
    ).toHaveAttribute(LICENSE.TIER_PRICE_SLOT.PRICE)
    expect(within(heading).getByText(pricing.tiers[tier].period)).toBeInTheDocument()
  })

  it.each(LICENSE.TIERS)("names the account as the first of the purchase steps and the price %s is paid once", (tier) => {
    renderSummary({ tier })

    const step = screen.getByText(`Step ${LICENSE.PURCHASE_STEP.ACCOUNT} of ${LICENSE.PURCHASE_STEP_COUNT}:`)
    const steps = screen.getByText(/create your account, then pay/u)

    expect(steps).toContainElement(step)
    expect(steps).toHaveTextContent(/once with Polar\.$/u)
    expect(
      within(steps)
        .getAllByText(listPrice({ locale: I18N.DEFAULT_LOCALE, tier }))
        .at(0),
    ).toHaveAttribute(LICENSE.TIER_PRICE_SLOT.PRICE)
  })

  it("links the refund window from REFUND_TERMS to the refund policy", () => {
    renderSummary({ tier: LICENSE.TIER.COMPLETE })

    const link = screen.getByRole("link", { name: nameMatching(`Full refund within ${REFUND_TERMS.WITHDRAWAL_DAYS} days`) })

    expect(link).toHaveAttribute("href", ROUTES.REFUNDS)
    expect(screen.getByText(/if you haven’t generated a project or opened a paid lesson\.$/u)).toContainElement(link)
  })

  it("formats the price and names the tier in the visitor's locale", () => {
    renderSummary({ locale: I18N.SUPPORTED_LOCALE.PL_PL, tier: LICENSE.TIER.CORE })

    const heading = screen.getByRole("heading", { level: 2, name: new RegExp(`^${plPricing.tiers.core.name}`, "u") })

    expect(
      within(heading)
        .getAllByText(listPrice({ locale: I18N.SUPPORTED_LOCALE.PL_PL, tier: LICENSE.TIER.CORE }))
        .at(0),
    ).toHaveAttribute(LICENSE.TIER_PRICE_SLOT.PRICE)

    const refund = nameMatching(`Pełny zwrot w ciągu ${REFUND_TERMS.WITHDRAWAL_DAYS} dni`)

    expect(screen.getByRole("link", { name: refund })).toHaveAttribute("href", ROUTES.REFUNDS)
  })

  it("draws its skeleton in the summary's card", () => {
    renderSummary({ tier: LICENSE.TIER.AGENCY })
    const { className } = screen.getByRole("region")

    cleanup()
    const { container } = renderWithRouter({ ui: <SignUpOrderSummaryPending /> })

    expect(container.firstElementChild).toHaveClass(className, { exact: true })
    expect(container).toHaveTextContent("")
  })
})
