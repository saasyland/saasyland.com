import { expect, test } from "~/e2e/fixtures/auth"
import { boxOf } from "~/e2e/fixtures/box"
import { openRefundDialog, refundFunctionPath } from "~/e2e/fixtures/refund"
import ordersMessages from "~/messages/en-US/pages.admin.orders.json" with { type: "json" }

const { refund: copy } = ordersMessages.detail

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
  const refundPath = await refundFunctionPath()
  const { dialog } = await openRefundDialog({ appPage, origin, page, request })
  const reason = dialog.getByRole("button", { name: new RegExp(copy.reason, "u") })
  const refund = dialog.getByRole("button", { exact: true, name: copy.confirm })
  await expect(refund).toBeVisible()
  await page.evaluate(holdTheNextClosingOverlayAtItsFirstFrame, CLOSING_ATTRIBUTE)

  await reason.click()
  await page.getByRole("option", { exact: true, name: copy.reasons.satisfaction_guarantee }).click()
  const closing = page.locator(CLOSING)
  await expect(closing).toHaveCount(1)
  await expect(closing).toHaveAttribute("data-placement", BELOW_THE_TRIGGER)
  const [list, target] = await Promise.all([boxOf(closing), boxOf(refund)])
  const press = { x: target.x + target.width / 2, y: target.y + target.height / 2 }
  expect(press.x > list.x && press.x < list.x + list.width && press.y > list.y && press.y < list.y + list.height).toBe(true)

  const refunded = page.waitForRequest((sent) => new URL(sent.url()).pathname === refundPath)
  await page.mouse.click(press.x, press.y)
  await page.evaluate(releaseAnimations)

  await expect(reason).toContainText(copy.reasons.satisfaction_guarantee)
  await refunded
  await expect(dialog).toBeHidden()
})
