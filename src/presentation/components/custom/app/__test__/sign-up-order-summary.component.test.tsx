import { cleanup, screen, within } from "@testing-library/react"
import { IntlProvider } from "use-intl/react"
import { afterEach, beforeEach, describe, expect, it } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { getTestMessages, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { CURRENCY_FORMAT } from "~/src/modules/_core/constants/pricing"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { stampTierPrices } from "~/src/modules/license/__test__/fixtures/tier-prices"
import { LICENSE_TIER, LICENSE_TIERS, type LicenseTier } from "~/src/modules/license/license.constants"
import { TIER_PRICE_SLOT } from "~/src/modules/license/license.pricing"

import { PURCHASE_STEP, PURCHASE_STEP_COUNT } from "~/src/data/license"
import { REFUND_TERMS } from "~/src/data/refunds"

import { SignUpOrderSummary } from "~/src/presentation/components/custom/app/sign-up-order-summary"
import { SignUpOrderSummaryPending } from "~/src/presentation/components/custom/app/sign-up-order-summary-pending"

import pricing from "~/messages/en-US/components.custom.pricing.json"
import plPricing from "~/messages/pl-PL/components.custom.pricing.json"
import { ROUTES } from "~/src/routes"

const tierRedirect = (tier: LicenseTier): string => `${ROUTES.APP.INDEX}?${new URLSearchParams({ tier }).toString()}`

const listPrice = ({ locale, tier }: { readonly locale: SupportedLocale; readonly tier: LicenseTier }): string =>
  new Intl.NumberFormat(locale, CURRENCY_FORMAT).format(LICENSE_TEST_PRICES[tier]).replaceAll(/\s/gu, " ")

const renderSummary = ({ locale = I18N.DEFAULT_LOCALE, tier }: { readonly locale?: SupportedLocale; readonly tier: LicenseTier }) =>
  renderWithRouter({
    ui: (
      <IntlProvider formats={I18N.FORMATS} locale={locale} messages={getTestMessages(locale)} timeZone={I18N.DEFAULT_TIMEZONE}>
        <SignUpOrderSummary redirect={tierRedirect(tier)} />
      </IntlProvider>
    ),
  })

beforeEach(() => {
  stampTierPrices()
})

afterEach(cleanup)

describe("SignUpOrderSummary", () => {
  it.each(LICENSE_TIERS)("heads the order with the name of %s, its price from Polar and its one-time period", (tier) => {
    renderSummary({ tier })

    const heading = screen.getByRole("heading", { level: 2, name: new RegExp(`^${pricing.tiers[tier].name}`, "u") })

    expect(screen.getByRole("region")).toContainElement(heading)
    expect(
      within(heading)
        .getAllByText(listPrice({ locale: I18N.DEFAULT_LOCALE, tier }))
        .at(0),
    ).toHaveAttribute(TIER_PRICE_SLOT.PRICE)
    expect(within(heading).getByText(pricing.tiers[tier].period)).toBeInTheDocument()
  })

  it.each(LICENSE_TIERS)("names the account as the first of the purchase steps and the price %s is paid once", (tier) => {
    renderSummary({ tier })

    const step = screen.getByText(`Step ${String(PURCHASE_STEP.ACCOUNT)} of ${String(PURCHASE_STEP_COUNT)}:`)
    const steps = screen.getByText(/create your account, then pay/u)

    expect(steps).toContainElement(step)
    expect(steps).toHaveTextContent(/once with Polar\.$/u)
    expect(
      within(steps)
        .getAllByText(listPrice({ locale: I18N.DEFAULT_LOCALE, tier }))
        .at(0),
    ).toHaveAttribute(TIER_PRICE_SLOT.PRICE)
  })

  it("links the refund window from REFUND_TERMS to the refund policy", () => {
    renderSummary({ tier: LICENSE_TIER.COMPLETE })

    const link = screen.getByRole("link", { name: nameMatching(`Full refund within ${String(REFUND_TERMS.WITHDRAWAL_DAYS)} days`) })

    expect(link).toHaveAttribute("href", ROUTES.REFUNDS)
    expect(screen.getByText(/if you haven’t generated a project or opened a paid lesson\.$/u)).toContainElement(link)
  })

  it("formats the price and names the tier in the visitor's locale", () => {
    renderSummary({ locale: "pl-PL", tier: LICENSE_TIER.CORE })

    const heading = screen.getByRole("heading", { level: 2, name: new RegExp(`^${plPricing.tiers.core.name}`, "u") })

    expect(
      within(heading)
        .getAllByText(listPrice({ locale: "pl-PL", tier: LICENSE_TIER.CORE }))
        .at(0),
    ).toHaveAttribute(TIER_PRICE_SLOT.PRICE)

    const refund = nameMatching(`Pełny zwrot w ciągu ${String(REFUND_TERMS.WITHDRAWAL_DAYS)} dni`)

    expect(screen.getByRole("link", { name: refund })).toHaveAttribute("href", ROUTES.REFUNDS)
  })

  it("draws its skeleton in the summary's card", () => {
    renderSummary({ tier: LICENSE_TIER.AGENCY })
    const { className } = screen.getByRole("region")

    cleanup()
    const { container } = renderWithRouter({ ui: <SignUpOrderSummaryPending /> })

    expect(container.firstElementChild).toHaveClass(className, { exact: true })
    expect(container).toHaveTextContent("")
  })
})
