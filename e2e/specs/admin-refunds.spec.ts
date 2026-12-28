import { licenceStatus, openLicenceCard } from "~/e2e/fixtures/admin-licence"
import { expect, test } from "~/e2e/fixtures/auth"
import { deliverOrderRefunded } from "~/e2e/fixtures/license"
import { openRefundDialog, refundFunctionPath } from "~/e2e/fixtures/refund"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import auditLogMessages from "~/messages/en-US/pages.admin.users.audit-log.json" with { type: "json" }
import licenseMessages from "~/messages/en-US/pages.admin.users.license.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const { refund: copy } = ordersMessages.detail

test("the admin refunds an order from its page in Polar, the audit log names the admin and the order, and once Polar reports the full refund the buyer's licence is marked refunded", async ({
  appPage,
  origin,
  page,
  request,
}) => {
  const { dialog, orderId, userId } = await openRefundDialog({ appPage, origin, page, request })
  await dialog.getByRole("button", { name: new RegExp(copy.reason, "u") }).click()
  await page.getByRole("option", { exact: true, name: copy.reasons.satisfaction_guarantee }).click()
  await dialog.getByLabel(copy.comment).fill("Asked by email within the refund window")
  await dialog.getByRole("button", { exact: true, name: copy.confirm }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { exact: true, name: copy.open })).toHaveCount(0)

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
  const refundPath = await refundFunctionPath()
  const { dialog } = await openRefundDialog({ appPage, origin, page, request })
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

  const refundResponse = page.waitForResponse((response) => new URL(response.url()).pathname === refundPath)
  await dialog.getByRole("button", { exact: true, name: copy.confirm }).click()
  const answeredResponse = await refundResponse
  expect(answeredResponse.ok()).toBe(true)
  await expect(dialog).toBeHidden()
  await expect(page.getByRole("button", { exact: true, name: copy.open })).toHaveCount(0)
})
