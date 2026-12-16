import { LICENSE_TIER } from "~/src/modules/license/license.constants"
import { ROUTES } from "~/src/routes"
import { expect, test } from "~/e2e/fixtures/auth"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { signInAsAdmin } from "~/e2e/fixtures/course-admin"
import { buyLicense } from "~/e2e/fixtures/license"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }

const { refund: copy } = ordersMessages.detail

const REFUND_FUNCTION = "refundOrder"

const CLOSING = "[data-exiting]"

const holdClosingAnimations = (): void => {
  document.addEventListener("animationstart", ({ target }) => {
    if (target instanceof Element && target.matches("[data-exiting]")) {
      for (const animation of target.getAnimations()) {
        animation.pause()
      }
    }
  })
}

const releaseAnimations = (): void => {
  for (const animation of document.getAnimations()) {
    animation.play()
  }
}

test("a press on Refund while the reason list is still closing reaches Refund and keeps the chosen reason", async ({
  appPage,
  authPage,
  baseURL,
  page,
  request,
}) => {
  const { userId } = await signUpBuyer(baseURL)
  const { orderId } = await buyLicense(request, { tier: LICENSE_TIER.CORE, userId })
  const refundPath = `${SERVER_FUNCTION_PATH}${(await builtServerFunction(REFUND_FUNCTION)).id}`
  await signInAsAdmin(page, authPage)
  await page.goto(`${ROUTES.ADMIN.ORDERS}/${orderId}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  await appPage.waitForAppReady()
  await page.getByRole("button", { exact: true, name: copy.open }).click()
  const dialog = page.getByRole("dialog", { name: copy.title })
  const reason = dialog.getByRole("button", { name: new RegExp(copy.reason, "u") })
  const refund = dialog.getByRole("button", { exact: true, name: copy.confirm })
  await expect(refund).toBeVisible()
  await page.evaluate(holdClosingAnimations)

  await reason.click()
  await page.getByRole("option", { exact: true, name: copy.reasons.satisfaction_guarantee }).click()
  const closing = page.locator(CLOSING)
  await expect(closing).toHaveCount(1)
  const list = await closing.boundingBox()
  const target = await refund.boundingBox()
  if (list === null || target === null) throw new Error("The closing list or Refund has no box")
  const press = { x: target.x + target.width / 2, y: target.y + target.height / 2 }
  expect(press.x > list.x && press.x < list.x + list.width && press.y > list.y && press.y < list.y + list.height).toBe(true)

  const refunded = page.waitForRequest((sent) => new URL(sent.url()).pathname === refundPath)
  await page.mouse.click(press.x, press.y)
  await page.evaluate(releaseAnimations)

  await expect(reason).toContainText(copy.reasons.satisfaction_guarantee)
  await refunded
  await expect(dialog).toBeHidden()
})
