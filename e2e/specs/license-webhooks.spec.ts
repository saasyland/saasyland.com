import assert from "node:assert/strict"

import type { APIRequestContext, Page } from "@playwright/test"
import { API_ENDPOINT, API_ERROR } from "@saasyland/stack/api"

import { LICENSE_TEST_PRICES } from "~/src/modules/license/__test__/fixtures/polar-product"
import { REFUND_TERMS } from "~/src/data/refunds"
import { POLAR_DISPUTE_STATUS } from "~/src/integrations/polar/polar.constants"
import { polarDashboardUrl } from "~/src/integrations/polar/polar.utils"
import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { toMinorUnits } from "~/src/modules/_core/utils/currency"
import { DEFAULT_CURRENCY_CODE } from "~/src/modules/_core/constants/pricing"
import { LICENSE_ACTIVATION_LIMITS, LICENSE_EMAIL_PURPOSE, LICENSE_TIER, type LicenseTier } from "~/src/modules/license/license.constants"
import { CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { TEST_POLAR } from "~/e2e/data/polar-settings"
import { expect, test } from "~/e2e/fixtures/auth"
import { signUpBuyer, signUpVerifiedBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { getSentEmails, latestEmail } from "~/e2e/fixtures/emails"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import { buyLicense, closeDispute, deliverGuestOrder, deliverPaidOrder, deliverWebhook, orderLicense, payCheckout, refundOrder, revokeLicenseKey, showLicenseKey, signedPurchase, signPaidOrder, signRefund, signRevocation, startedCheckouts } from "~/e2e/fixtures/license"
import { payInCheckoutOverlay } from "~/e2e/fixtures/polar-checkout"
import type { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

const NON_LICENCE_PRODUCT_ID = "prod_e2e-not-a-licence"
const NO_BREAK_SPACE = "\u00A0"
const FORGED_SECRET = `${TEST_POLAR.POLAR_WEBHOOK_SECRET}-forged`
const WEBHOOK_SIGNATURE_HEADER = "webhook-signature"
const HALF = 2

const isConfirmation = ({ idempotencyKey }: { idempotencyKey: string }): boolean =>
  idempotencyKey.startsWith(`${LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION}/`)

const purchaseConfirmations = async ({ email, request }: { readonly email: string; readonly request: APIRequestContext }) => (await getSentEmails({ request, recipient: email })).filter(isConfirmation)

const emailsWithPurpose = async ({ email, purpose, request }: { readonly email: string; readonly purpose: string; readonly request: APIRequestContext }) =>
  (await getSentEmails({ request, recipient: email })).filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`))

const openLicence = async ({ appPage, page }: { readonly appPage: BasePage; readonly page: Page }): Promise<void> => {
  await page.goto(ROUTES.APP.LICENSE, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
}

const machinesInUse = ({ tier, used }: { readonly tier: LicenseTier; readonly used: number }): string => `${String(used)} of ${String(LICENSE_ACTIVATION_LIMITS[tier])}`

const upgradeToComplete = async ({ appPage, page, request, userId }: { readonly appPage: BasePage; readonly page: Page; readonly request: APIRequestContext; readonly userId: string }): Promise<string> => {
  await page.goto(`${ROUTES.APP.LICENSE}?tier=${LICENSE_TIER.COMPLETE}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("region", { name: "Upgrade to Complete" }).getByRole("button", { name: "Upgrade to Complete" }).click()
  await payInCheckoutOverlay(page)
  const [upgrade] = await startedCheckouts({ request, customer: userId })
  assert(upgrade)
  const { orderId } = await payCheckout({ request, checkout: upgrade.id })
  await openLicence({ appPage, page })
  await expect(page.getByText(machinesInUse({ used: 0, tier: LICENSE_TIER.COMPLETE }), { exact: true })).toBeVisible()
  return orderId
}

const expectBackOnCore = async ({ appPage, baseURL, key, page }: { readonly appPage: BasePage; readonly baseURL: string | undefined; readonly key: string; readonly page: Page }): Promise<void> => {
  await openLicence({ appPage, page })
  await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
  await showLicenseKey(page)
  await expect(page.getByText(key, { exact: true })).toBeVisible()
  await expect(page.getByText(machinesInUse({ used: 0, tier: LICENSE_TIER.CORE }), { exact: true })).toBeVisible()
  expect(await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection: await machineConnection({ key, baseURL }) })).toMatchObject({
    data: { license: { machineLimit: LICENSE_ACTIVATION_LIMITS[LICENSE_TIER.CORE], machinesUsed: 1, tier: LICENSE_TIER.CORE } },
    success: true,
  })
}

test.describe("licence webhooks", () => {
  test("a second delivery of the same order.paid leaves one licence with its key and sends one confirmation", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { issueKey, key, redeliverPayment } = await orderLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    await issueKey()

    await redeliverPayment()

    await openLicence({ appPage, page })
    await expect(page.getByRole("definition").filter({ hasText: /^Core$/u })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    expect(await purchaseConfirmations({ request, email })).toHaveLength(1)
  })

  test("a key granted before its order.paid is refused until the order arrives, and Polar's retry then attaches it", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { grantCreated, key, orderPaid } = await signedPurchase({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })

    expect((await deliverWebhook({ request, signedWebhook: grantCreated })).ok()).toBe(false)
    expect((await deliverWebhook({ request, signedWebhook: orderPaid })).ok()).toBe(true)
    expect((await deliverWebhook({ request, signedWebhook: grantCreated })).ok()).toBe(true)

    await openLicence({ appPage, page })
    await expect(page.getByRole("definition").filter({ hasText: /^Complete$/u })).toBeVisible()
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByText(machinesInUse({ used: 0, tier: LICENSE_TIER.COMPLETE }), { exact: true })).toBeVisible()
  })

  test("an order.paid whose customer has no account grants nothing and emails the owner the order and its tier", async ({ request }) => {
    const email = `guest.${crypto.randomUUID()}@example.test`

    const { orderId } = await deliverGuestOrder({ request, guestPurchase: { email, name: "Guest Buyer", tier: LICENSE_TIER.AGENCY } })

    const isAlert = ({ html, idempotencyKey }: { html: string; idempotencyKey: string }): boolean =>
      idempotencyKey.startsWith(`${LICENSE_EMAIL_PURPOSE.UNMATCHED_ORDER_ALERT}/`) && html.includes(orderId)
    await expect.poll(async () => (await getSentEmails({ request, recipient: CONTACT_EMAIL })).filter(isAlert).length).toBe(1)
    const [alert] = (await getSentEmails({ request, recipient: CONTACT_EMAIL })).filter(isAlert)
    assert(alert !== undefined)
    expect(alert.subject).toContain("Agency")
    expect(alert.html).toContain(email)
    expect(alert.html).toContain(polarDashboardUrl({ server: TEST_POLAR.POLAR_SERVER, path: ["sales", orderId] }))
    expect(await getSentEmails({ request, recipient: email })).toEqual([])
  })

  test("an order.paid for a product that is not a licence grants no licence and sends no confirmation", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })

    await deliverPaidOrder({ request, order: { productId: NON_LICENCE_PRODUCT_ID, tier: LICENSE_TIER.CORE, userId, withdrawalConsent: true } })

    await openLicence({ appPage, page })
    await expect(page.getByRole("region", { name: "Get your licence" })).toBeVisible()
    await expect(page.getByRole("button", { name: "Copy licence key" })).toHaveCount(0)
    expect(await purchaseConfirmations({ request, email })).toEqual([])
  })

  test("a Polar webhook with a missing or wrong signature is refused and changes nothing", async ({ appPage, baseURL, page, request }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const order = { tier: LICENSE_TIER.CORE, userId, withdrawalConsent: true }
    const signed = signPaidOrder({ paidOrder: order })
    const unsignedHeaders = Object.fromEntries(Object.entries(signed.headers).filter(([name]) => name !== WEBHOOK_SIGNATURE_HEADER))

    const forged = await deliverWebhook({ request, signedWebhook: signPaidOrder({ paidOrder: order, secret: FORGED_SECRET }) })
    const unsigned = await deliverWebhook({ request, signedWebhook: { body: signed.body, headers: unsignedHeaders } })

    expect(forged.status()).toBe(HTTP_STATUS.FORBIDDEN)
    expect(unsigned.status()).toBe(HTTP_STATUS.FORBIDDEN)
    await openLicence({ appPage, page })
    await expect(page.getByRole("region", { name: "Get your licence" })).toBeVisible()
    expect(await purchaseConfirmations({ request, email })).toEqual([])
  })

  test("without the consent, the purchase confirmation states the right of withdrawal and its period", async ({ baseURL, request }) => {
    const { email, userId } = await signUpBuyer(baseURL)

    await deliverPaidOrder({ request, order: { tier: LICENSE_TIER.CORE, userId, withdrawalConsent: false } })

    const confirmation = await expectPurchaseConfirmation({ request, recipient: email })
    expect(confirmation).toContain(
      `You can withdraw from this purchase within ${String(REFUND_TERMS.WITHDRAWAL_DAYS)}${NO_BREAK_SPACE}days of the order date without giving a reason`,
    )
    expect(confirmation).toContain(`${ROUTES.WITHDRAWAL}"`)
    expect(confirmation).not.toContain("the right of withdrawal does not apply")
  })

  test("a partial refund keeps the licence active and its key working", async ({ appPage, baseURL, page, request }) => {
    const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key, orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })

    await refundOrder({ request, orderId, amount: toMinorUnits({ amount: LICENSE_TEST_PRICES[LICENSE_TIER.CORE], currency: DEFAULT_CURRENCY_CODE }) / HALF })

    await openLicence({ appPage, page })
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    await expect(page.getByText("This licence was refunded", { exact: false })).toHaveCount(0)
    expect(await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection: await machineConnection({ key, baseURL }) })).toMatchObject({ success: true })
  })

  test("a refund stops the key: the licence page says so and the CLI licence API refuses it with licenseRefunded", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key, orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    const connection = await machineConnection({ key, baseURL })
    const activated = await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection })
    assert(activated.success)

    await refundOrder({ request, orderId })

    await openLicence({ appPage, page })
    await expect(page.getByText("This licence was refunded, so its key no longer works.", { exact: false })).toBeVisible()
    await expect(page.getByText(key, { exact: true })).toHaveCount(0)
    expect(await sendToApi({ endpoint: API_ENDPOINT.VALIDATE, input: { params: { activationId: activated.data.activationId } }, connection })).toStrictEqual({
      failure: { code: API_ERROR.LICENSE_REFUNDED },
      success: false,
    })
  })

  test("a revoked licence key marks the licence inactive, and the CLI licence API refuses the key with licenseRevoked", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key, orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.AGENCY, userId } })
    const connection = await machineConnection({ key, baseURL })
    expect(await sendToApi({ endpoint: API_ENDPOINT.LICENSE, input: {}, connection })).toMatchObject({ success: true })

    await revokeLicenseKey({ request, orderId })

    await openLicence({ appPage, page })
    await expect(page.getByText("This licence is no longer active.", { exact: false })).toBeVisible()
    await expect(page.getByText(key, { exact: true })).toHaveCount(0)
    expect(await sendToApi({ endpoint: API_ENDPOINT.LICENSE, input: {}, connection })).toStrictEqual({
      failure: { code: API_ERROR.LICENSE_REVOKED },
      success: false,
    })
  })

  test("a full refund emails the buyer once that the licence has ended, whether Polar's revocation of the key arrives before or after it", async ({
    baseURL,
    request,
  }) => {
    const { email, userId } = await signUpBuyer(baseURL)
    const { orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })
    const refunded = await signRefund({ request, orderId })
    const revoked = await signRevocation({ request, orderId })

    for (const webhook of [revoked, refunded, revoked, refunded]) {
      expect((await deliverWebhook({ request, signedWebhook: webhook })).ok()).toBe(true)
    }

    const notice = await latestEmail({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.REFUND_NOTICE, expectedCount: 1 })
    const amount = new Intl.NumberFormat("en-US", { currency: DEFAULT_CURRENCY_CODE, style: "currency" }).format(
      LICENSE_TEST_PRICES[LICENSE_TIER.COMPLETE],
    )
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land Complete licence was refunded`)
    expect(notice.html).toContain(`We refunded ${amount} for order`)
    expect(notice.html).toContain(`${ROUTES.APP.LICENSE}"`)
    expect(await emailsWithPurpose({ request, email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toEqual([])
  })

  test("a revoked licence key emails the buyer once that the licence is no longer active, with the Commercial Licence", async ({
    baseURL,
    request,
  }) => {
    const { email, userId } = await signUpBuyer(baseURL)
    const { orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    const revoked = await signRevocation({ request, orderId })

    for (const webhook of [revoked, revoked]) {
      expect((await deliverWebhook({ request, signedWebhook: webhook })).ok()).toBe(true)
    }

    const notice = await latestEmail({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE, expectedCount: 1 })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land Core licence is no longer active`)
    expect(notice.html).toContain(`${ROUTES.LICENCE}"`)
    expect(await emailsWithPurpose({ request, email, purpose: LICENSE_EMAIL_PURPOSE.REFUND_NOTICE })).toEqual([])
  })

  test("a lost payment dispute ends the licence: the licence page says so, the CLI licence API refuses the key with licenseRevoked and the buyer is told once", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key, orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })
    const connection = await machineConnection({ key, baseURL })
    expect(await sendToApi({ endpoint: API_ENDPOINT.LICENSE, input: {}, connection })).toMatchObject({ success: true })

    await closeDispute({ request, orderId, status: POLAR_DISPUTE_STATUS.LOST })

    await openLicence({ appPage, page })
    await expect(page.getByText("This licence is no longer active.", { exact: false })).toBeVisible()
    expect(await sendToApi({ endpoint: API_ENDPOINT.LICENSE, input: {}, connection })).toStrictEqual({
      failure: { code: API_ERROR.LICENSE_REVOKED },
      success: false,
    })
    const notice = await latestEmail({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE, expectedCount: 1 })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land Complete licence is no longer active`)
  })

  test("a won payment dispute keeps the licence: the key that Polar revoked works again in the CLI, and no email goes out", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key, orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })

    await closeDispute({ request, orderId, status: POLAR_DISPUTE_STATUS.WON })

    await openLicence({ appPage, page })
    await showLicenseKey(page)
    await expect(page.getByText(key, { exact: true })).toBeVisible()
    expect(await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection: await machineConnection({ key, baseURL }) })).toMatchObject({ success: true })
    expect(await emailsWithPurpose({ request, email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toEqual([])
  })

  test("a full refund of an upgrade puts the licence back on Core and its machine limit, the key still works, and the buyer is told", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    const orderId = await upgradeToComplete({ appPage, page, request, userId })

    await refundOrder({ request, orderId })

    await expectBackOnCore({ appPage, page, key, baseURL })
    const notice = await latestEmail({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.UPGRADE_REFUND_NOTICE, expectedCount: 1 })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land upgrade to Complete was refunded`)
    expect(notice.html).toContain("Your licence is back on Core")
  })

  test("a lost payment dispute on an upgrade puts the licence back on Core and its machine limit, the key still works, and the buyer is told once", async ({
    appPage,
    baseURL,
    page,
    request,
  }) => {
    const { email, userId } = await signUpVerifiedBuyer({ page, request, baseURL })
    const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
    const orderId = await upgradeToComplete({ appPage, page, request, userId })

    await closeDispute({ request, orderId, status: POLAR_DISPUTE_STATUS.LOST })

    await expectBackOnCore({ appPage, page, key, baseURL })
    const notice = await latestEmail({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.UPGRADE_REVOCATION_NOTICE, expectedCount: 1 })
    expect(notice.subject).toBe(`Your SaaSy${NO_BREAK_SPACE}Land upgrade to Complete is no longer active`)
    expect(notice.html).toContain("Your licence is back on Core")
    expect(await emailsWithPurpose({ request, email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toEqual([])
  })
})
