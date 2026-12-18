import type { APIRequestContext, Page } from "@playwright/test"
import { API_ENDPOINT, API_ERROR } from "@saasyland/stack/api"

import { LICENSE_EMAIL_PURPOSE, LICENSE_TIER } from "~/src/modules/license/license.constants"
import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { BUYER_NAME, signUpBuyer } from "~/e2e/fixtures/buyer"
import { CLI_ACTIVATION, machineConnection, sendToApi } from "~/e2e/fixtures/cli-api"
import { signInAsAdmin } from "~/e2e/fixtures/course-admin"
import { getSentEmails } from "~/e2e/fixtures/emails"
import { expectPurchaseConfirmation } from "~/e2e/fixtures/license-emails"
import { buyLicense, deliverGuestOrder } from "~/e2e/fixtures/license"
import type { BasePage } from "~/e2e/pages"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import dashboardMessages from "~/messages/en-US/dashboard.license.json" with { type: "json" }
import usersMessages from "~/messages/en-US/pages.admin.users.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }

const [admin] = TEST_ACCOUNTS
const { assign: assignCopy } = dashboardMessages.unlicensedOrders
const { actions: actionCopy } = licenseMessages

const sentWith = async ({ purpose, recipient, request }: { readonly purpose: string; readonly recipient: string; readonly request: APIRequestContext }): Promise<number> =>
  (await getSentEmails({ request, recipient })).filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`)).length

const openProfile = async ({ appPage, page, userId }: { readonly appPage: BasePage; readonly page: Page; readonly userId: string }) => {
  await page.goto(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  return page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, name: licenseMessages.title }) })
}

const licenceStatus = ({ card, page }: { readonly card: ReturnType<Page["locator"]>; readonly page: Page }) =>
  card.locator("dl > div").filter({ has: page.getByText(licenseMessages.details.status, { exact: true }) }).locator("dd")

const auditRow = async ({ action, appPage, page, search }: { readonly action: string; readonly appPage: BasePage; readonly page: Page; readonly search: string }) => {
  await page.goto(ROUTES.ADMIN.USERS.AUDIT_LOG, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("searchbox", { name: auditLogMessages.search }).fill(search)
  const row = page.getByRole("row").filter({ hasText: action })
  await expect(row).toHaveCount(1)
  await expect(row).toContainText(admin.name)
  return row
}

test("the admin assigns a paid order that matches no account to the buyer's account: the key Polar issued works in the CLI, the buyer gets the purchase confirmation and the audit log names the admin and the order", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(baseURL)
  const guest = { email: `guest.${crypto.randomUUID()}@example.test`, name: "Guest Buyer", tier: LICENSE_TIER.CORE }
  const { key, orderId } = await deliverGuestOrder({ request, guestPurchase: guest })

  await signInAsAdmin({ page, authPage })
  await appPage.waitForAppReady()
  const row = page.getByRole("listitem").filter({ has: page.getByRole("link", { exact: true, name: `Open order ${orderId} in Polar` }) })
  const menu = row.getByRole("button", { name: assignCopy.menu.replace("{order}", orderId) })
  await appPage.waitForHydration(menu)
  await menu.click()
  await page.getByRole("menuitem", { name: assignCopy.open }).click()
  const dialog = page.getByRole("dialog", { name: assignCopy.title })
  await dialog.getByRole("combobox", { name: assignCopy.account }).fill(email)
  await page.getByRole("option").filter({ hasText: email }).click()
  await dialog.getByRole("button", { exact: true, name: assignCopy.confirm }).click()
  await expect(page.getByText(assignCopy.success.replace("{name}", BUYER_NAME).replace("{email}", email))).toBeVisible()
  await expect(dialog).toBeHidden()
  await expect(row).toHaveCount(0)

  expect(await sendToApi({ endpoint: API_ENDPOINT.LICENSE, input: {}, connection: await machineConnection({ key, baseURL }) })).toMatchObject({
    data: { license: { tier: LICENSE_TIER.CORE } },
    success: true,
  })
  await expectPurchaseConfirmation({ request, recipient: email })
  const card = await openProfile({ appPage, page, userId })
  await expect(licenceStatus({ page, card })).toHaveText(licenseMessages.status.active)
  const assigned = await auditRow({ appPage, page, search: orderId, action: auditLogMessages.actions["assign-licence"] })
  await expect(assigned).toContainText(`${auditLogMessages.table.targets.order}${orderId}`)
})

test("the admin finds the account that holds a licence key by pasting the whole key into the users search", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(baseURL)
  const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.COMPLETE, userId } })

  await signInAsAdmin({ page, authPage })
  await page.goto(ROUTES.ADMIN.USERS.ALL, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("searchbox", { name: usersMessages.table.search }).fill(key)

  const rows = page.getByRole("table").locator("tbody tr")
  await expect(rows).toHaveCount(1)
  await expect(rows).toContainText(email)
})

test("the admin sends the purchase confirmation again from the buyer's profile, and the audit log names the admin", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(baseURL)
  await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
  await expectPurchaseConfirmation({ request, recipient: email })

  await signInAsAdmin({ page, authPage })
  const card = await openProfile({ appPage, page, userId })
  const resend = card.getByRole("button", { exact: true, name: actionCopy.resend })
  await appPage.waitForHydration(resend)
  await resend.click()
  await expect(page.getByText(actionCopy.resent.replace("{email}", email))).toBeVisible()

  await expect.poll(() => sentWith({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.PURCHASE_CONFIRMATION })).toBe(2)
  await auditRow({ appPage, page, search: email, action: auditLogMessages.actions["resend-purchase-confirmation"] })
})

test("the admin revokes a licence from the buyer's profile: the card says it is revoked, the CLI refuses the key with licenseRevoked, the buyer is told by email and the audit log names the admin", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { email, userId } = await signUpBuyer(baseURL)
  const { key } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.AGENCY, userId } })
  const connection = await machineConnection({ key, baseURL })
  expect(await sendToApi({ endpoint: API_ENDPOINT.ACTIVATE, input: CLI_ACTIVATION, connection })).toMatchObject({ success: true })

  await signInAsAdmin({ page, authPage })
  const card = await openProfile({ appPage, page, userId })
  const revoke = card.getByRole("button", { exact: true, name: actionCopy.revoke })
  await appPage.waitForHydration(revoke)
  await revoke.click()
  const confirmation = page.getByRole("alertdialog", { name: actionCopy.revokeDialog.title })
  await confirmation.getByRole("button", { exact: true, name: actionCopy.revokeDialog.confirm }).click()
  await expect(page.getByText(actionCopy.revoked.replace("{email}", email))).toBeVisible()
  await expect(licenceStatus({ page, card })).toHaveText(licenseMessages.status.revoked)
  await expect(card.getByRole("button", { name: actionCopy.revoke })).toHaveCount(0)

  expect(await sendToApi({ endpoint: API_ENDPOINT.LICENSE, input: {}, connection })).toStrictEqual({ failure: { code: API_ERROR.LICENSE_REVOKED }, success: false })
  await expect.poll(() => sentWith({ request, recipient: email, purpose: LICENSE_EMAIL_PURPOSE.REVOCATION_NOTICE })).toBe(1)
  await auditRow({ appPage, page, search: email, action: auditLogMessages.actions["revoke-licence"] })
})
