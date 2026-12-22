import { LICENSE_TIER } from "~/src/modules/license/license.constants"

import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { signUpBuyer } from "~/e2e/fixtures/buyer"
import { buyLicense } from "~/e2e/fixtures/license"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const REFUND_FUNCTION = "refundOrder"

interface Box {
  height: number
  width: number
  x: number
  y: number
}

const CLOSING_ATTRIBUTE = "data-exiting"

const CLOSING = `[${CLOSING_ATTRIBUTE}]`

const BELOW_THE_TRIGGER = "bottom"

const holdTheNextClosingOverlayAtItsFirstFrame = (closingAttribute: string): void => {
  const observer = new MutationObserver((mutations) => {
    const closing = mutations
      .map(({ target }) => target)
      .find((target) => target instanceof Element && target.hasAttribute(closingAttribute))
    if (closing instanceof Element) {
      observer.disconnect()
      for (const animation of closing.getAnimations()) {
        animation.pause()
        animation.currentTime = 0
      }
    }
  })
  observer.observe(document.body, { attributeFilter: [closingAttribute], subtree: true })
}

const measureBoxes = (target: Element, closingSelector: string): Record<"list" | "target", Box> => {
  const list = document.querySelector(closingSelector)
  if (!list) {
    throw new Error("The closing list is gone")
  }

  const box = (element: Element): Box => {
    const { height, width, x, y } = element.getBoundingClientRect()

    return { height, width, x, y }
  }

  return { list: box(list), target: box(target) }
}

const releaseAnimations = (): void => {
  for (const animation of document.getAnimations()) {
    animation.play()
  }
}

test("a press on Refund while the reason list is still closing reaches Refund and keeps the chosen reason", async ({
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
  await page.getByRole("button", { exact: true, name: ordersMessages.detail.refund.open }).click()
  const dialog = page.getByRole("dialog", { name: ordersMessages.detail.refund.title })
  const reason = dialog.getByRole("button", { name: new RegExp(ordersMessages.detail.refund.reason, "u") })
  const refund = dialog.getByRole("button", { exact: true, name: ordersMessages.detail.refund.confirm })
  await expect(refund).toBeVisible()
  await page.evaluate(holdTheNextClosingOverlayAtItsFirstFrame, CLOSING_ATTRIBUTE)

  await reason.click()
  await page.getByRole("option", { exact: true, name: ordersMessages.detail.refund.reasons.satisfaction_guarantee }).click()
  const closing = page.locator(CLOSING)
  await expect(closing).toHaveCount(1)
  await expect(closing).toHaveAttribute("data-placement", BELOW_THE_TRIGGER)
  const { list, target } = await refund.evaluate(measureBoxes, CLOSING)
  const press = { x: target.x + target.width / 2, y: target.y + target.height / 2 }
  expect(press.x > list.x && press.x < list.x + list.width && press.y > list.y && press.y < list.y + list.height).toBe(true)

  const refunded = page.waitForRequest((sent) => new URL(sent.url()).pathname === refundPath)
  await page.mouse.click(press.x, press.y)
  await page.evaluate(releaseAnimations)

  await expect(reason).toContainText(ordersMessages.detail.refund.reasons.satisfaction_guarantee)
  await refunded
  await expect(dialog).toBeHidden()
})
