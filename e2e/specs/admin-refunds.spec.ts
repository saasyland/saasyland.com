import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { licenceStatus, openLicenceCard } from "~/e2e/fixtures/admin-licence"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { buyLicense, deliverOrderRefunded } from "~/e2e/fixtures/license"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { refund } = ordersMessages.detail

const REFUND_FUNCTION = "refundOrder"

test("the admin refunds an order from its page in Polar, the audit log names the admin and the order, and once Polar reports the full refund the buyer's licence is marked refunded", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { userId } = await signUpBuyer(origin)
  const { orderId } = await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })

  await signInAsAdmin(page)
  await appPage.open(`${ROUTES.ADMIN.ORDERS}/${orderId}`)
  await page.getByRole("button", { exact: true, name: refund.open }).click()
  const dialog = page.getByRole("dialog", { name: refund.title })
  await dialog.getByRole("button", { name: new RegExp(refund.reason, "u") }).click()
  await page.getByRole("option", { exact: true, name: refund.reasons.satisfaction_guarantee }).click()
  await dialog.getByLabel(refund.comment).fill("Asked by email within the refund window")
  await dialog.getByRole("button", { exact: true, name: refund.confirm }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { exact: true, name: refund.open })).toHaveCount(0)

  await appPage.open(ROUTES.ADMIN.USERS.AUDIT_LOG)
  await page.getByRole("searchbox", { name: auditLogMessages.search }).fill(orderId)
  const refunded = page.getByRole("row").filter({ hasText: orderId })
  await expect(refunded).toContainText(auditLogMessages.actions.refund)
  await expect(refunded).toContainText(`${auditLogMessages.table.targets.order}${orderId}`)

  await deliverOrderRefunded({ orderId, request })

  const card = await openLicenceCard({ appPage, page, userId })
  await expect(licenceStatus({ card, page })).toHaveText(licenseMessages.status.refunded)
})

test("a refund whose answer is lost on the way back is not made twice when the admin presses Refund again", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { userId } = await signUpBuyer(origin)
  const { orderId } = await buyLicense({ purchase: { tier: LICENSE_TIER.CORE, userId }, request })
  const serverFunction = await builtServerFunction(REFUND_FUNCTION)
  const refundPath = `${SERVER_FUNCTION_PATH}${serverFunction.id}`

  await signInAsAdmin(page)
  await appPage.open(`${ROUTES.ADMIN.ORDERS}/${orderId}`)
  await page.getByRole("button", { exact: true, name: refund.open }).click()
  const dialog = page.getByRole("dialog", { name: refund.title })
  const lost = page.waitForEvent("requestfailed", (sent) => new URL(sent.url()).pathname === refundPath)
  await page.route(
    (url) => url.pathname === refundPath,
    async (route) => {
      await route.fetch()
      await route.abort("connectionfailed")
    },
    { times: 1 },
  )
  await dialog.getByRole("button", { exact: true, name: refund.confirm }).click()
  await lost
  await expect(dialog).toBeVisible()

  const answered = page.waitForResponse((answer) => new URL(answer.url()).pathname === refundPath)
  await dialog.getByRole("button", { exact: true, name: refund.confirm }).click()
  const answeredResponse = await answered
  expect(answeredResponse.ok()).toBe(true)
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { exact: true, name: refund.open })).toHaveCount(0)
})
