import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { ROUTES } from "~/src/routes"
import { expect, test } from "~/e2e/fixtures/auth"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { signInAsAdmin } from "~/e2e/fixtures/course-admin"
import { buyLicense, deliverOrderRefunded } from "~/e2e/fixtures/license"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }

const { refund: copy } = ordersMessages.detail

const REFUND_FUNCTION = "refundOrder"

test("the admin refunds an order from its page in Polar, the audit log names the admin and the order, and once Polar reports the full refund the buyer's licence is marked refunded", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { userId } = await signUpBuyer(baseURL)
  const { orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })

  await signInAsAdmin({ page, authPage })
  await page.goto(`${ROUTES.ADMIN.ORDERS}/${orderId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("button", { exact: true, name: copy.open }).click()
  const dialog = page.getByRole("dialog", { name: copy.title })
  await dialog.getByRole("button", { name: new RegExp(copy.reason, "u") }).click()
  await page.getByRole("option", { exact: true, name: copy.reasons.satisfaction_guarantee }).click()
  await dialog.getByLabel(copy.comment).fill("Asked by email within the refund window")
  await dialog.getByRole("button", { exact: true, name: copy.confirm }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { exact: true, name: copy.open })).toHaveCount(0)

  await page.goto(ROUTES.ADMIN.USERS.AUDIT_LOG, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("searchbox", { name: auditLogMessages.search }).fill(orderId)
  const refunded = page.getByRole("row").filter({ hasText: orderId })
  await expect(refunded).toContainText(auditLogMessages.actions.refund)
  await expect(refunded).toContainText(`${auditLogMessages.table.targets.order}${orderId}`)

  await deliverOrderRefunded({ request, orderId })

  await page.goto(`${ROUTES.ADMIN.USERS.INDEX}/${userId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  const licence = page.locator("[data-slot=card]").filter({ has: page.getByRole("heading", { exact: true, name: licenseMessages.title }) })
  const status = licence.locator("dl > div").filter({ has: page.getByText(licenseMessages.details.status, { exact: true }) }).locator("dd")
  await expect(status).toHaveText(licenseMessages.status.refunded)
})

test("a refund whose answer is lost on the way back is not made twice when the admin presses Refund again", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { userId } = await signUpBuyer(baseURL)
  const { orderId } = await buyLicense({ request, purchase: { tier: LICENSE_TIER.CORE, userId } })
  const refundPath = `${SERVER_FUNCTION_PATH}${(await builtServerFunction(REFUND_FUNCTION)).id}`

  await signInAsAdmin({ page, authPage })
  await page.goto(`${ROUTES.ADMIN.ORDERS}/${orderId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("button", { exact: true, name: copy.open }).click()
  const dialog = page.getByRole("dialog", { name: copy.title })
  const lost = page.waitForEvent("requestfailed", (sent) => new URL(sent.url()).pathname === refundPath)
  await page.route(
    (url) => url.pathname === refundPath,
    async (route) => {
      await route.fetch()
      await route.abort("connectionfailed")
    },
    { times: 1 },
  )
  await dialog.getByRole("button", { exact: true, name: copy.confirm }).click()
  await lost
  await expect(dialog).toBeVisible()

  const answered = page.waitForResponse((answer) => new URL(answer.url()).pathname === refundPath)
  await dialog.getByRole("button", { exact: true, name: copy.confirm }).click()
  expect((await answered).ok()).toBe(true)
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { exact: true, name: copy.open })).toHaveCount(0)
})
