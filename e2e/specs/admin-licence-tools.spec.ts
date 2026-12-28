import type { APIRequestContext, Page } from "@playwright/test"
import { API_ENDPOINT, API_ERROR } from "@saasyland/stack/api"

import { LICENSE } from "~/src/modules/license/license.constants"

import { TEST_ADMIN } from "~/e2e/data/accounts"
import { licenceStatus, openLicenceCard, revokeLicence } from "~/e2e/fixtures/admin-licence"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { BUYER_NAME, signUpBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { getSentEmails } from "~/e2e/fixtures/emails"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { buyLicense, deliverGuestOrder } from "~/e2e/fixtures/license"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import type { BasePage } from "~/e2e/pages/base-page"
import dashboardMessages from "~/messages/en-US/dashboard.license.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { assign: assignCopy } = dashboardMessages.unlicensedOrders
const { actions: actionCopy } = licenseMessages

const sentWith = async ({
  purpose,
  recipient,
  request,
}: {
  readonly purpose: string
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<number> => {
  const emails = await getSentEmails({ recipient, request })

  return emails.filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`)).length
}

const auditRow = async ({
  action,
  appPage,
  page,
  search,
}: {
  readonly action: string
  readonly appPage: BasePage
  readonly page: Page
  readonly search: string
}) => {
  await appPage.open(ROUTES.ADMIN.USERS.AUDIT_LOG)
  await page.getByRole("searchbox", { name: auditLogMessages.search }).fill(search)
  const row = page.getByRole("row").filter({ hasText: action })
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(TEST_ADMIN.name)

  return row
}

test("the admin assigns a paid order that matches no account to the buyer's account: the key Polar issued works in the CLI, the buyer gets the purchase confirmation and the audit log names the admin and the order", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(origin)
  const guest = { email: `guest.${crypto.randomUUID()}@example.test`, name: "Guest Buyer", tier: LICENSE.TIER.CORE }
  const { key, orderId } = await deliverGuestOrder({ guestPurchase: guest, request })

  await test.step("assign the order to the buyer's account from the dashboard", async () => {
    await signInAsAdmin(page)
    await appPage.waitForAppReady()
    const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { exact: true, name: `Open order ${orderId} in Polar` }) })
    const menu = row.getByRole("button", { name: assignCopy.menu.replace("{order}", orderId) })
    await waitForHydration(menu)
    await menu.click()
    await page.getByRole("menuitem", { name: assignCopy.open }).click()
    const dialog = page.getByRole("dialog", { name: assignCopy.title })
    await dialog.getByRole("combobox", { name: assignCopy.account }).fill(email)
    await page.getByRole("option").filter({ hasText: email }).click()
    await dialog.getByRole("button", { exact: true, name: assignCopy.confirm }).click()
    await expect(page.getByText(assignCopy.success.replace("{name}", BUYER_NAME).replace("{email}", email))).toBeVisible()
    await expect(dialog).toBeHidden()
    await expect(row).toHaveCount(0)
  })

  await test.step("the key works, the buyer has the confirmation, and the profile and the audit log show the licence", async () => {
    expect(
      await sendToApi({ connection: await machineConnection({ key, origin }), endpoint: API_ENDPOINT.LICENSE, input: {} }),
    ).toMatchObject({
      data: { license: { tier: LICENSE.TIER.CORE } },
      success: true,
    })
    await expectPurchaseConfirmation({ recipient: email, request })
    const card = await openLicenceCard({ appPage, page, userId })
    await expect(licenceStatus({ card, page })).toHaveText(licenseMessages.status.active)
    const assigned = await auditRow({ action: auditLogMessages.actions["assign-licence"], appPage, page, search: orderId })
    await expect(assigned).toContainText(`${auditLogMessages.table.targets.order}${orderId}`)
  })
})

test("the admin finds the account that holds a licence key by pasting the whole key into the users search", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(origin)
  const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.COMPLETE, userId }, request })

  await signInAsAdmin(page)
  await appPage.open(ROUTES.ADMIN.USERS.ALL)
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(key)

  const rows = page.getByRole("table").locator("tbody tr")
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(email)
})

test("the admin sends the purchase confirmation again from the buyer's profile, and the audit log names the admin", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(origin)
  await buyLicense({ purchase: { tier: LICENSE.TIER.CORE, userId }, request })
  await expectPurchaseConfirmation({ recipient: email, request })

  await signInAsAdmin(page)
  const card = await openLicenceCard({ appPage, page, userId })
  const resend = card.getByRole("button", { exact: true, name: actionCopy.resend })
  await waitForHydration(resend)
  await resend.click()
  await expect(page.getByText(actionCopy.resent.replace("{email}", email))).toBeVisible()

  await expect.poll(() => sentWith({ purpose: LICENSE.EMAIL_PURPOSE.PURCHASE_CONFIRMATION, recipient: email, request })).toBe(2)
  await auditRow({ action: auditLogMessages.actions["resend-purchase-confirmation"], appPage, page, search: email })
})

test("the admin revokes a licence from the buyer's profile: the card says it is revoked, the CLI refuses the key with licenseRevoked, the buyer is told by email and the audit log names the admin", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(origin)
  const { key } = await buyLicense({ purchase: { tier: LICENSE.TIER.AGENCY, userId }, request })
  const connection = await machineConnection({ key, origin })
  expect(await sendToApi({ connection, endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION })).toMatchObject({ success: true })

  await signInAsAdmin(page)
  const card = await openLicenceCard({ appPage, page, userId })
  await revokeLicence({ card, page })
  await expect(page.getByText(actionCopy.revoked.replace("{email}", email))).toBeVisible()
  await expect(licenceStatus({ card, page })).toHaveText(licenseMessages.status.revoked)
  await expect(card.getByRole("button", { name: actionCopy.revoke })).toHaveCount(0)

  expect(await sendToApi({ connection, endpoint: API_ENDPOINT.LICENSE, input: {} })).toStrictEqual({
    failure: { code: API_ERROR.LICENSE_REVOKED },
    success: false,
  })
  await expect.poll(() => sentWith({ purpose: LICENSE.EMAIL_PURPOSE.REVOCATION_NOTICE, recipient: email, request })).toBe(1)
  await auditRow({ action: auditLogMessages.actions["revoke-licence"], appPage, page, search: email })
})
