import type { APIRequestContext, Locator, Page } from "@playwright/test"
import assert from "node:assert/strict"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TEST_PRICES, testRegionalPrice } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import { ORDER } from "~/src/modules/order/order.constants"

import { TEST_PRODUCT_IDS } from "~/e2e/data/polar-settings"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { expectAccessibleInEveryColorScheme } from "~/e2e/fixtures/accessibility"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { licenceTier } from "~/e2e/fixtures/checkout"
import { buyLicense, payCheckout, showLicenseKey, startedCheckouts } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import { POLAR_CHECKOUT_DOUBLE, checkoutOverlay, checkoutOverlayFrame, payInCheckoutOverlay } from "~/e2e/fixtures/polar-checkout"
import { signUpAndVerify } from "~/e2e/fixtures/sign-up"
import type { BasePage } from "~/e2e/pages/base-page"
import pricingMessages from "~/messages/en-US/components.custom.pricing.json" with { type: "json" }
import purchaseEmailMessages from "~/messages/en-US/emails.purchase-confirmation-email.json" with { type: "json" }
import discountsMessages from "~/messages/en-US/pages.admin.discounts.json" with { type: "json" }
import polishPricingMessages from "~/messages/pl-PL/components.custom.pricing.json" with { type: "json" }
import polishPurchaseEmailMessages from "~/messages/pl-PL/emails.purchase-confirmation-email.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const DISCOUNT_PERCENT = 20
const PERCENT = 100
const REGIONAL_COUNTRY = "IN"
const UPGRADE_DIFFERENCE = LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE] - LICENSE_TEST_PRICES[LICENSE.TIER.CORE]

const IMMEDIATE_SUPPLY = /^You asked for immediate supply at checkout, so the right of withdrawal ended/u

const minorUnits = (amount: number): number => toMinorUnits({ amount, currency: DEFAULT_CURRENCY.CODE })

const chooseTier = async ({ name, page }: { readonly name: string; readonly page: Page }): Promise<void> => {
  await page.getByRole("button", { exact: true, name }).click()
  await expect(checkoutOverlay(page)).toBeFocused()
}

const upgradeOffer = (page: Page): Locator => page.getByRole("region", { name: "Upgrade to Complete" })

const discountField = (page: Page): Locator => checkoutOverlayFrame(page).getByLabel(POLAR_CHECKOUT_DOUBLE.DISCOUNT_CODE)

const applyDiscount = async ({ code, page }: { readonly code: string; readonly page: Page }): Promise<void> => {
  await discountField(page).fill(code)
  await checkoutOverlayFrame(page).getByRole("button", { name: POLAR_CHECKOUT_DOUBLE.APPLY }).click()
}

const expectNoDiscountField = async (page: Page): Promise<void> => {
  await expect(checkoutOverlayFrame(page).getByRole("button", { name: "Pay" })).toBeVisible()
  await expect(discountField(page)).toHaveCount(0)
}

const dropOrderAmounts = async ({ order, request }: { readonly order: string; readonly request: APIRequestContext }): Promise<void> => {
  const response = await request.get("/__test/orders/drop-amounts", { params: { order } })
  expect(response.ok()).toBe(true)
  expect(e2eZodSchemas.dropped.parse(await response.json())).toStrictEqual({ dropped: 1 })
}

const createDiscountCode = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<string> => {
  const code = `E2E${crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase()}`
  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.DISCOUNTS)

  await page.getByRole("button", { exact: true, name: discountsMessages.actions.new }).click()
  const creator = page.getByRole("dialog", { name: discountsMessages.form.title })
  await creator.getByLabel(discountsMessages.form.name).fill("Launch week")
  await creator.getByLabel(discountsMessages.form.code).fill(code)
  await creator.getByLabel(discountsMessages.form.amounts.percentage).fill(`${DISCOUNT_PERCENT}`)
  await creator.getByRole("button", { exact: true, name: discountsMessages.form.create }).click()
  await expect(creator).toBeHidden()
  await page.context().clearCookies()

  return code
}

test.describe("checkout at the full price", () => {
  for (const tier of LICENSE.TIERS) {
    const { cta, name } = pricingMessages.tiers[tier]

    test(`a ${tier} checkout charges the full price to the signed-in account, and the ticked consent ends in an active ${tier} licence and its confirmation`, async ({
      appPage,
      authPage,
      page,
      request,
    }) => {
      const { email, userId } = await signUpAndVerify({ authPage, page, request })

      await test.step("check out at the full price and pay", async () => {
        await appPage.open(ROUTES.APP.LICENSE)
        await chooseTier({ name: cta, page })
        const [checkout] = await startedCheckouts({ customer: userId, request })
        assert.ok(checkout)
        expect(checkout).toMatchObject({
          customer_email: email,
          discount_id: null,
          external_customer_id: userId,
          locale: "en",
          product_id: TEST_PRODUCT_IDS[tier],
          total_amount: minorUnits(LICENSE_TEST_PRICES[tier]),
        })
        await payInCheckoutOverlay(page)
        await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
        await payCheckout({ checkout: checkout.id, request })
      })

      await test.step("see the active licence on the overview, in the confirmation and on the licence page", async () => {
        await expect(page.getByRole("heading", { name: "Your licence is active" })).toBeVisible()
        await expect(page.getByText(`Thank you for buying ${name}.`, { exact: false })).toBeVisible()
        const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
        expect(confirmation).toContain(purchaseEmailMessages.subject.replace("{tier}", name))
        expect(confirmation).toContain("so the right of withdrawal does not apply to this order")

        await appPage.open(ROUTES.APP.LICENSE)
        await expect(licenceTier({ name, page })).toBeVisible()
        await expect(page.getByRole("button", { name: "Copy licence key" })).toBeVisible()
        await expect(page.getByText(IMMEDIATE_SUPPLY)).toBeVisible()
      })
    })
  }

  test("a buyer on the Polish site checks out in Polish and receives the purchase confirmation in Polish", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { cta, name } = polishPricingMessages.tiers[LICENSE.TIER.CORE]
    const { email, userId } = await signUpAndVerify({ authPage, page, request })
    await appPage.open(`/pl-PL${ROUTES.APP.LICENSE}`)

    await chooseTier({ name: cta, page })

    const [checkout] = await startedCheckouts({ customer: userId, request })
    assert.ok(checkout)
    expect(checkout).toMatchObject({ locale: "pl", metadata: { [ORDER.CHECKOUT.METADATA.LOCALE]: I18N.SUPPORTED_LOCALE.PL_PL } })
    await payInCheckoutOverlay(page)
    await payCheckout({ checkout: checkout.id, request })

    const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
    expect(confirmation).toContain(polishPurchaseEmailMessages.subject.replace("{tier}", name))
    expect(confirmation).toContain('lang="pl-PL"')
    expect(confirmation).toContain(`/pl-PL${ROUTES.APP.LICENSE}`)
  })
})

test.describe("checkout at a reduced price", () => {
  test("a buyer from a regional-price country pays the whole-dollar price the cards show, or the full price after declining it", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    await page.setExtraHTTPHeaders({ [HTTP.HEADER.COUNTRY]: REGIONAL_COUNTRY })

    await test.step("check out at the regional price, without a field for a discount code", async () => {
      const price = testRegionalPrice({ country: REGIONAL_COUNTRY, price: LICENSE_TEST_PRICES[LICENSE.TIER.CORE] })
      await appPage.open(ROUTES.APP.LICENSE)
      await expect(page.getByRole("region", { name: "Get your licence" }).locator(".pv-regional:visible").first()).toHaveText(`$${price}`)
      await chooseTier({ name: "Get Core", page })

      const [checkout] = await startedCheckouts({ customer: userId, request })
      expect(checkout).toMatchObject({ allow_discount_codes: false, total_amount: minorUnits(price) })
      await expectNoDiscountField(page)
    })

    await test.step("decline the regional price and check out at the full one", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      const offer = page.getByRole("checkbox", { name: /with regional pricing\.$/u })
      await page.locator("label").filter({ has: offer }).click()
      await expect(offer).not.toBeChecked()
      await chooseTier({ name: "Get Core", page })

      const [, declined] = await startedCheckouts({ customer: userId, request })
      expect(declined).toMatchObject({
        allow_discount_codes: true,
        total_amount: minorUnits(LICENSE_TEST_PRICES[LICENSE.TIER.CORE]),
      })
      await expect(discountField(page)).toBeVisible()
    })
  })

  test("a buyer at the full price enters a discount code created in the admin on Polar's checkout and pays the discounted price", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const fullPrice = minorUnits(LICENSE_TEST_PRICES[LICENSE.TIER.CORE])
    const discounted = fullPrice - (fullPrice * DISCOUNT_PERCENT) / PERCENT
    const discountedPrice = new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, {
      currency: DEFAULT_CURRENCY.CODE,
      style: "currency",
    }).format(discounted / PERCENT)
    const code = await test.step("create a discount code in the admin", () => createDiscountCode({ appPage, page }))
    const { email, userId } = await signUpAndVerify({ authPage, page, request })

    await test.step("Polar's checkout refuses an unknown code and takes the new one", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await chooseTier({ name: "Get Core", page })
      const frame = checkoutOverlayFrame(page)
      await applyDiscount({ code: "NOSUCHCODE", page })
      await expect(frame.getByRole("alert")).toHaveText(POLAR_CHECKOUT_DOUBLE.REFUSED)
      await applyDiscount({ code: code.toLowerCase(), page })
      await expect(frame.getByText(`${POLAR_CHECKOUT_DOUBLE.TOTAL} ${discountedPrice}`)).toBeVisible()
    })

    await test.step("pay the discounted price, which the confirmation names", async () => {
      const [checkout] = await startedCheckouts({ customer: userId, request })
      assert.ok(checkout)
      expect(checkout).toMatchObject({ allow_discount_codes: true, total_amount: discounted })
      await payInCheckoutOverlay(page)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
      await payCheckout({ checkout: checkout.id, request })

      await expect(page.getByText("Thank you for buying Core.", { exact: false })).toBeVisible()
      expect(await expectPurchaseConfirmation({ recipient: email, request })).toContain(discountedPrice)
    })
  })
})

test.describe("checkout of an upgrade", () => {
  test("a Core owner who picks Complete pays the difference and keeps the key, now with Complete's machines", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })

    await test.step("open the upgrade from the licence page, at the difference between the prices", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await showLicenseKey(page)
      await expect(page.getByText(key, { exact: true })).toBeVisible()
      await page.getByRole("link", { name: "Upgrade to Complete" }).click()

      await expect(page).toHaveURL(`${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}`)
      await expect(upgradeOffer(page)).toBeVisible()
      await expect(upgradeOffer(page).getByText(`$${UPGRADE_DIFFERENCE}`, { exact: true })).toBeVisible()
      await expect(upgradeOffer(page).getByText("Your key stays the same and then activates up to 5 machines instead of 3.")).toBeVisible()
      await expectAccessibleInEveryColorScheme(page)
    })

    await test.step("pay the difference, and be thanked for Complete and never for Core", async () => {
      await upgradeOffer(page).getByRole("button", { name: "Upgrade to Complete" }).click()
      await expect(checkoutOverlay(page)).toBeFocused()
      const [upgrade] = await startedCheckouts({ customer: userId, request })
      assert.ok(upgrade)
      expect(upgrade).toMatchObject({ allow_discount_codes: false, total_amount: minorUnits(UPGRADE_DIFFERENCE) })
      await expectNoDiscountField(page)
      const sawCoreThanks = await appPage.watchForText("Thank you for buying Core.")
      await payInCheckoutOverlay(page)
      await expect(page).toHaveURL(`/app?checkoutId=${upgrade.id}&tier=${LICENSE.TIER.COMPLETE}`)
      await expect(page.getByRole("heading", { name: "Payment received" })).toBeVisible()
      await expect(upgradeOffer(page)).toHaveCount(0)

      await payCheckout({ checkout: upgrade.id, request })

      await expect(page.getByText("Thank you for buying Complete.", { exact: false })).toBeVisible()
      expect(await sawCoreThanks()).toBe(false)
    })

    await test.step("find the same key on the licence page with Complete's machines", async () => {
      await appPage.open(ROUTES.APP.LICENSE)
      await expect(licenceTier({ name: "Complete", page })).toBeVisible()
      await showLicenseKey(page)
      await expect(page.getByText(key, { exact: true })).toBeVisible()
      await expect(page.getByText("0 of 5", { exact: true })).toBeVisible()
      await expect(page.getByRole("link", { name: "Upgrade to Agency" })).toBeVisible()
      await expect(page.getByRole("link", { name: "Upgrade to Complete" })).toHaveCount(0)
    })
  })

  test("a Core owner whose order was copied before the copy kept its amounts is offered the same upgrade price, read from Polar", async ({
    appPage,
    authPage,
    page,
    request,
  }) => {
    const { userId } = await signUpAndVerify({ authPage, page, request })
    const { orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    await dropOrderAmounts({ order: orderId, request })

    await appPage.open(`${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}`)
    await expect(upgradeOffer(page).getByText(`$${UPGRADE_DIFFERENCE}`, { exact: true })).toBeVisible()

    await upgradeOffer(page).getByRole("button", { name: "Upgrade to Complete" }).click()
    await expect(checkoutOverlay(page)).toBeFocused()
    const [upgrade] = await startedCheckouts({ customer: userId, request })
    expect(upgrade).toMatchObject({ total_amount: minorUnits(UPGRADE_DIFFERENCE) })
  })
})
