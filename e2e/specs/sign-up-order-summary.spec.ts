import type { Page } from "@playwright/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"

import { expect, test } from "~/e2e/fixtures/auth"
import pricing from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import signUp from "~/messages/en-US/pages.auth.sign-up.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const COMPLETE_PRICE = new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, I18N.FORMATS.number.price).format(
  LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE],
)

const COMPLETE_CHECKOUT = `${ROUTES.APP.INDEX}?tier=${LICENSE.TIER.COMPLETE}`
const COMPLETE_SIGN_UP = `${ROUTES.AUTH.SIGN_UP}?redirect=${encodeURIComponent(COMPLETE_CHECKOUT)}`

const orderSummary = (page: Page) => page.getByRole("region", { name: new RegExp(`^${pricing.tiers.complete.name}`, "u") })

test.describe("sign-up order summary", () => {
  test("a tier in the redirect sums up the order with the price from Polar in place of the description", async ({ authPage, page }) => {
    await authPage.open(COMPLETE_SIGN_UP)

    const summary = orderSummary(page)
    await expect(summary).toBeVisible()
    await expect(summary.getByRole("heading", { level: 2 })).toContainText(pricing.tiers.complete.name)
    await expect(summary.locator(".pv-regular:visible")).toHaveText([COMPLETE_PRICE, COMPLETE_PRICE])
    await expect(summary).toContainText(`then pay ${COMPLETE_PRICE} once with Polar.`, { useInnerText: true })
    await expect(summary.getByRole("link", { name: `Full refund within ${REFUND_TERMS.WITHDRAWAL_DAYS} days` })).toHaveAttribute(
      "href",
      ROUTES.REFUNDS,
    )
    await expect(page.getByText(signUp.form.description, { exact: true })).toHaveCount(0)
  })

  test("without a tier the page keeps the description", async ({ authPage, page }) => {
    await authPage.open(ROUTES.AUTH.SIGN_UP)

    await expect(authPage.heading()).toBeVisible()
    await expect(page.getByText(signUp.form.description, { exact: true })).toBeVisible()
    await expect(orderSummary(page)).toHaveCount(0)
  })
})
