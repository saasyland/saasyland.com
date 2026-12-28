import type { APIRequestContext, Page } from "@playwright/test"
import { API_ENDPOINT, API_ERROR } from "@saasyland/stack/api"
import assert from "node:assert/strict"

import { POLAR } from "~/src/integrations/polar/polar.constants"
import { polarDashboardUrl } from "~/src/integrations/polar/polar.utils"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { DEFAULT_CURRENCY } from "~/src/modules/_core/constants/default-currency"
import { HTTP } from "~/src/modules/_core/constants/http"
import { REFUND_TERMS } from "~/src/modules/_core/constants/refund-terms"
import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { LICENSE } from "~/src/modules/license/license.constants"
import type { License } from "~/src/modules/license/license.types"
import type { User } from "~/src/modules/user/user.types"

import { TEST_POLAR } from "~/e2e/data/polar-settings"
import { expect, test } from "~/e2e/fixtures/auth"
import { signUpBuyer, signUpVerifiedBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { getSentEmails, latestEmail } from "~/e2e/fixtures/emails"
import {
  buyLicense,
  closeDispute,
  deliverGuestOrder,
  deliverPaidOrder,
  orderLicense,
  payCheckout,
  refundOrder,
  refundPartOfOrder,
  revokeLicenseKey,
  showLicenseKey,
  signPaidOrder,
  signRefund,
  signRevocation,
  signedPurchase,
  startedCheckouts,
} from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation, isPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import { payInCheckoutOverlay } from "~/e2e/fixtures/polar-checkout"
import { deliverWebhook } from "~/e2e/fixtures/polar-webhooks"
import type { BasePage } from "~/e2e/pages/base-page"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const NON_LICENCE_PRODUCT_ID = "prod_e2e-not-a-licence"
const NO_BREAK_SPACE = "\u00A0"
const FORGED_SECRET = `${TEST_POLAR.POLAR_WEBHOOK_SECRET}-forged`
const WEBHOOK_SIGNATURE_HEADER = "webhook-signature"
const HALF = 2

const purchaseConfirmations = async ({
  email,
  request,
}: {
  readonly email: User["select"]["email"]
  readonly request: APIRequestContext
}) => {
  const emails = await getSentEmails({ recipient: email, request })

  return emails.filter((sent) => isPurchaseConfirmation(sent))
}

const emailsWithPurpose = async ({
  email,
  purpose,
  request,
}: {
  readonly email: User["select"]["email"]
  readonly purpose: string
  readonly request: APIRequestContext
}) => {
  const emails = await getSentEmails({ recipient: email, request })

  return emails.filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`))
}

const machinesInUse = ({ tier, used }: { readonly tier: License["select"]["tier"]; readonly used: number }): string =>
  `${used} of ${LICENSE.ACTIVATION_LIMITS[tier]}`

const upgradeToComplete = async ({
  appPage,
  page,
  request,
  userId,
}: {
  readonly appPage: BasePage
  readonly page: Page
  readonly request: APIRequestContext
  readonly userId: User["select"]["id"]
}): Promise<string> => {
  await appPage.open(`${ROUTES.APP.LICENSE}?tier=${LICENSE.TIER.COMPLETE}`)
  await page.getByRole("region", { name: "Upgrade to Complete" }).getByRole("button", { name: "Upgrade to Complete" }).click()
  await payInCheckoutOverlay(page)
  const [upgrade] = await startedCheckouts({ customer: userId, request })
  assert.ok(upgrade)
  const { orderId } = await payCheckout({ checkout: upgrade.id, request })
  await appPage.open(ROUTES.APP.LICENSE)
  await expect(page.getByText(machinesInUse({ tier: LICENSE.TIER.COMPLETE, used: 0 }), { exact: true })).toBeVisible()

  return orderId
}

const expectBackOnCore = async ({
  appPage,
  key,
  origin,
  page,
}: {
  readonly appPage: BasePage
  readonly origin: string
  readonly key: string
  readonly page: Page
}): Promise<void> => {
  await appPage.open(ROUTES.APP.LICENSE)
  await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
  await showLicenseKey(page)
  await expect(page.getByText(key, { exact: true })).toBeVisible()
  await expect(page.getByText(machinesInUse({ tier: LICENSE.TIER.CORE, used: 0 }), { exact: true })).toBeVisible()
  expect(
    await sendToApi({ connection: await machineConnection({ key, origin }), endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION }),
  ).toMatchObject({
    data: { license: { machineLimit: LICENSE.ACTIVATION_LIMITS[LICENSE.TIER.CORE], machinesUsed: 1, tier: LICENSE.TIER.CORE } },
    success: true,
  })
}

test.describe("licence webhooks for an order", () => {
  test("a second delivery of the same order.paid leaves one licence with its key and sends one confirmation", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { issueKey, key, redeliverPayment } = await orderLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    await issueKey()

    await redeliverPayment()

    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    expect(await purchaseConfirmations({ email, request })).toHaveLength(1)
  })

  test("a key granted before its order.paid is refused until the order arrives, and Polar's retry then attaches it", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { grantCreated, key, orderPaid } = await signedPurchase({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })

    const delivery = await deliverWebhook({ request, signedWebhook: grantCreated })
    expect(delivery.ok()).toBe(false)
    await expect(await deliverWebhook({ request, signedWebhook: orderPaid })).toBeOK()
    await expect(await deliverWebhook({ request, signedWebhook: grantCreated })).toBeOK()

    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByRole("definition").filter({ hasText: /^Complete$/u })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByText(machinesInUse({ tier: LICENSE.TIER.COMPLETE, used: 0 }), { exact: true })).toBeVisible()
  })

  test("an order.paid whose customer has no account grants nothing and emails the owner the order and its tier", async ({ request }) => {
    const email = `guest.${crypto.randomUUID()}@example.test`

    const { orderId } = await deliverGuestOrder({ guestPurchase: { email, name: "Guest Buyer", tier: LICENSE.TIER.AGENCY }, request })

    const isAlert = ({ html, idempotencyKey }: { readonly html: string; readonly idempotencyKey: string }): boolean =>
      idempotencyKey.startsWith(`${LICENSE.EMAIL_PURPOSE.UNMATCHED_ORDER_ALERT}/`) && html.includes(orderId)
    await expect
      .poll(async () => {
        const emails = await getSentEmails({ recipient: CONTACT_EMAIL, request })

        return emails.filter((sent) => isAlert(sent)).length
      })
      .toBe(1)
    const emails = await getSentEmails({ recipient: CONTACT_EMAIL, request })
    const alert = emails.find((sent) => isAlert(sent))
    assert.ok(alert)
    expect(alert.subject).toContain("Agency")
    expect(alert.html).toContain(email)
    expect(alert.html).toContain(polarDashboardUrl({ path: ["sales", orderId], server: TEST_POLAR.POLAR_SERVER }))
    expect(await getSentEmails({ recipient: email, request })).toEqual([])
  })

  test("an order.paid for a product that is not a licence grants no licence and sends no confirmation", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })

    await deliverPaidOrder({
      order: { productId: NON_LICENCE_PRODUCT_ID, tier: LICENSE.TIER.CORE, userId, withdrawalConsent: true },
      request,
    })

    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByRole("region", { name: "Get your licence" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Copy licence key" })).toHaveCount(0)
    expect(await purchaseConfirmations({ email, request })).toEqual([])
  })

  test("a Polar webhook with a missing or wrong signature is refused and changes nothing", async ({ appPage, origin, page, request }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    const order = { tier: LICENSE.TIER.CORE, userId, withdrawalConsent: true }
    const signed = signPaidOrder({ paidOrder: order })
    const unsignedHeaders = Object.fromEntries(Object.entries(signed.headers).filter(([name]) => name !== WEBHOOK_SIGNATURE_HEADER))

    const forged = await deliverWebhook({ request, signedWebhook: signPaidOrder({ paidOrder: order, secret: FORGED_SECRET }) })
    const unsigned = await deliverWebhook({ request, signedWebhook: { body: signed.body, headers: unsignedHeaders } })

    expect(forged.status()).toBe(HTTP.STATUS.FORBIDDEN)
    expect(unsigned.status()).toBe(HTTP.STATUS.FORBIDDEN)
    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByRole("region", { name: "Get your licence" })).toBeVisible()
    expect(await purchaseConfirmations({ email, request })).toEqual([])
  })

  test("without the consent, the purchase confirmation states the right of withdrawal and its period", async ({ origin, request }) => {
    const { email, userId } = await signUpBuyer(origin)

    await deliverPaidOrder({ order: { tier: LICENSE.TIER.CORE, userId, withdrawalConsent: false }, request })

    const confirmation = await expectPurchaseConfirmation({ recipient: email, request })
    expect(confirmation).toContain(
      `You can withdraw from this purchase within ${REFUND_TERMS.WITHDRAWAL_DAYS}${NO_BREAK_SPACE}days of the order date without giving a reason`,
    )
    expect(confirmation).toContain(`${ROUTES.WITHDRAWAL}"`)
    expect(confirmation).not.toContain("the right of withdrawal does not apply")
  })
})

test.describe("licence webhooks for a refund", () => {
  test("a partial refund keeps the licence active and its key working", async ({ appPage, origin, page, request }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key, orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })

    await refundPartOfOrder({
      amount: toMinorUnits({ amount: LICENSE_TEST_PRICES[LICENSE.TIER.CORE], currency: DEFAULT_CURRENCY.CODE }) / HALF,
      orderId,
      request,
    })

    await appPage.open(ROUTES.APP.LICENSE)
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByText("This licence was refunded", { exact: false })).toHaveCount(0)
    expect(
      await sendToApi({ connection: await machineConnection({ key, origin }), endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION }),
    ).toMatchObject({ success: true })
  })

  test("a refund stops the key: the licence page says so and the CLI licence API refuses it with licenseRefunded", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key, orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const connection = await machineConnection({ key, origin })
    const activated = await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })
    assert.ok(activated.success)

    await refundOrder({ orderId, request })

    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByText("This licence was refunded, so its key no longer works.", { exact: false })).toBeVisible()
    await expect(page.getByText(key, { exact: true })).toHaveCount(0)
    expect(
      await sendToApi({ connection, endpoint: API_ENDPOINT.VALIDATE, input: { params: { activationId: activated.data.activationId } } }),
    ).toStrictEqual({
      failure: { code: API_ERROR.LICENSE_REFUNDED },
      success: false,
    })
  })

  test("a full refund emails the buyer once that the licence has ended, whether Polar's revocation of the key arrives before or after it", async ({
    origin,
    request,
  }) => {
    const { email, userId } = await signUpBuyer(origin)
    const { orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })
    const refunded = await signRefund({ orderId, request })
    const revoked = await signRevocation({ orderId, request })

    for (const webhook of [revoked, refunded, revoked, refunded]) {
      await expect(await deliverWebhook({ request, signedWebhook: webhook })).toBeOK()
    }

    const notice = await latestEmail({ expectedCount: 1, purpose: LICENSE.EMAIL_PURPOSE.REFUND_NOTICE, recipient: email, request })
    const amount = new Intl.NumberFormat(I18N.SUPPORTED_LOCALE.EN_US, { currency: DEFAULT_CURRENCY.CODE, style: "currency" }).format(
      LICENSE_TEST_PRICES[LICENSE.TIER.COMPLETE],
    )
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land Complete licence was refunded`)
    expect(notice.html).toContain(`We refunded ${amount} for order`)
    expect(notice.html).toContain(`${ROUTES.APP.LICENSE}"`)
    expect(await emailsWithPurpose({ email, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, request })).toEqual([])
  })

  test("a full refund of an upgrade puts the licence back on Core and its machine limit, the key still works, and the buyer is told", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const orderId = await upgradeToComplete({ appPage, page, request, userId })

    await refundOrder({ orderId, request })

    await expectBackOnCore({ appPage, key, origin, page })
    const notice = await latestEmail({ expectedCount: 1, purpose: LICENSE.EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE, recipient: email, request })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land upgrade to Complete was refunded`)
    expect(notice.html).toContain("Your licence is back on Core")
  })
})

test.describe("licence webhooks for a revoked key", () => {
  test("a revoked licence key marks the licence inactive, and the CLI licence API refuses the key with licenseRevoked", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key, orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.AGENCY, userId }, request })
    const connection = await machineConnection({ key, origin })
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })).toMatchObject({ success: true })

    await revokeLicenseKey({ orderId, request })

    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByText("This licence is no longer active.", { exact: false })).toBeVisible()
    await expect(page.getByText(key, { exact: true })).toHaveCount(0)
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })).toStrictEqual({
      failure: { code: API_ERROR.LICENSE_REVOKED },
      success: false,
    })
  })

  test("a revoked licence key emails the buyer once that the licence is no longer active, with the Commercial Licence", async ({
    origin,
    request,
  }) => {
    const { email, userId } = await signUpBuyer(origin)
    const { orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const revoked = await signRevocation({ orderId, request })

    for (const webhook of [revoked, revoked]) {
      await expect(await deliverWebhook({ request, signedWebhook: webhook })).toBeOK()
    }

    const notice = await latestEmail({ expectedCount: 1, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, recipient: email, request })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land Core licence is no longer active`)
    expect(notice.html).toContain(`${ROUTES.LICENCE}"`)
    expect(await emailsWithPurpose({ email, purpose: LICENSE.EMAIL_PURPOSE.REFUND_NOTICE, request })).toEqual([])
  })
})

test.describe("licence webhooks for a payment dispute", () => {
  test("a lost payment dispute ends the licence: the licence page says so, the CLI licence API refuses the key with licenseRevoked and the buyer is told once", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key, orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })
    const connection = await machineConnection({ key, origin })
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })).toMatchObject({ success: true })

    await closeDispute({ orderId, request, status: POLAR.DISPUTE.STATUS.LOST })

    await appPage.open(ROUTES.APP.LICENSE)
    await expect(page.getByText("This licence is no longer active.", { exact: false })).toBeVisible()
    expect(await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })).toStrictEqual({
      failure: { code: API_ERROR.LICENSE_REVOKED },
      success: false,
    })
    const notice = await latestEmail({ expectedCount: 1, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, recipient: email, request })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land Complete licence is no longer active`)
  })

  test("a won payment dispute keeps the licence: the key that Polar revoked works again in the CLI, and no email goes out", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key, orderId } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })

    await closeDispute({ orderId, request, status: POLAR.DISPUTE.STATUS.WON })

    await appPage.open(ROUTES.APP.LICENSE)
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    expect(
      await sendToApi({ connection: await machineConnection({ key, origin }), endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION }),
    ).toMatchObject({ success: true })
    expect(await emailsWithPurpose({ email, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, request })).toEqual([])
  })

  test("a lost payment dispute on an upgrade puts the licence back on Core and its machine limit, the key still works, and the buyer is told once", async ({
    appPage,
    origin,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ origin, page, request })
    const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
    const orderId = await upgradeToComplete({ appPage, page, request, userId })

    await closeDispute({ orderId, request, status: POLAR.DISPUTE.STATUS.LOST })

    await expectBackOnCore({ appPage, key, origin, page })
    const notice = await latestEmail({
      expectedCount: 1,
      purpose: LICENSE.EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE,
      recipient: email,
      request,
    })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land upgrade to Complete is no longer active`)
    expect(notice.html).toContain("Your licence is back on Core")
    expect(await emailsWithPurpose({ email, purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, request })).toEqual([])
  })
})
