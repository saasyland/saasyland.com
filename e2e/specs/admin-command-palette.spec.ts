import type { Page } from "@playwright/test"

import { TEST_BUYER_ORDERS, TEST_ORDER_BUYER } from "~/e2e/data/payments"
import { expect, signInAsAdmin, test } from "~/e2e/fixtures/auth"
import { CLIENT_SCRIPT } from "~/e2e/fixtures/client-scripts"
import { paintFrames } from "~/e2e/fixtures/frames"
import { waitForHydration } from "~/e2e/fixtures/hydration"
import { pressShortcut } from "~/e2e/fixtures/shortcuts"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"
import copy from "~/messages/en-US/components.custom.command-palette.json" with { type: "json" }
import authNavigation from "~/messages/en-US/navigation.auth.json" with { type: "json" }
import coursesNavigation from "~/messages/en-US/navigation.courses.json" with { type: "json" }
import paymentsNavigation from "~/messages/en-US/navigation.payments.json" with { type: "json" }

const [paidOrder] = TEST_BUYER_ORDERS

const PLATFORMS = [
  { modifier: "⌘", platform: "macOS", userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)" },
  { modifier: "Ctrl", platform: "Windows", userAgent: "Mozilla/5.0 (Windows NT 10.0; Win64; x64)" },
] as const

const PALETTE_KEYS = "ControlOrMeta+k"

const openedPalette = async (page: Page) => {
  const palette = page.getByRole("dialog", { name: copy.admin.title })
  await expect(palette.getByRole("searchbox", { name: copy.admin.placeholder })).toBeFocused()

  return palette
}

const openPalette = async (page: Page) => {
  await pressShortcut({ keys: PALETTE_KEYS, page })

  return openedPalette(page)
}

test("an administrator finds a user by email and an order by its ID from the command palette and opens each", async ({ page }) => {
  await signInAsAdmin(page)

  await test.step("find the user by email and open their profile", async () => {
    const palette = await openPalette(page)
    await page.keyboard.type(TEST_ORDER_BUYER.email)
    const users = palette.getByRole("group", { name: authNavigation.search.users })
    const buyer = users.getByRole("menuitem", { name: new RegExp(TEST_ORDER_BUYER.name, "u") })
    await expect(buyer).toContainText(TEST_ORDER_BUYER.email)
    await expect(palette.getByRole("group", { name: paymentsNavigation.search.orders }).getByRole("menuitem")).not.toHaveCount(0)
    await buyer.click()
    await expect(page).toHaveURL(new RegExp(`/admin/users/${TEST_ORDER_BUYER.id}$`, "u"))
    await expect(page.getByRole("heading", { level: 2, name: TEST_ORDER_BUYER.name })).toBeVisible()
    await expect(palette).toBeHidden()
  })

  await test.step("find the order by its ID below the recent result and open it with the keyboard", async () => {
    const reopened = await openPalette(page)
    await expect(reopened.getByRole("group", { name: copy.groups.recent }).getByRole("menuitem").first()).toContainText(
      TEST_ORDER_BUYER.name,
    )
    await page.keyboard.type(paidOrder.id)
    const order = reopened.getByRole("group", { name: paymentsNavigation.search.orders }).getByRole("menuitem")
    await expect(order).toHaveCount(1)
    await expect(order).toContainText(paidOrder.id)
    await page.keyboard.press("ArrowDown")
    await page.keyboard.press("Enter")
    await expect(page).toHaveURL(new RegExp(`/admin/orders/${paidOrder.id}$`, "u"))
    await expect(page.getByText(paidOrder.id, { exact: true })).toBeVisible()
    await expect(reopened).toBeHidden()
  })

  await test.step("open the palette again and close it with Escape", async () => {
    await openPalette(page)
    await page.keyboard.press("Escape")
    await expect(page.getByRole("dialog", { name: copy.admin.title })).toBeHidden()
  })
})

const REOPENINGS = [
  { frames: 0, label: coursesNavigation.admin.courses, path: /\/admin\/courses$/u },
  { frames: 3, label: paymentsNavigation.admin.orders, path: /\/admin\/orders$/u },
  { frames: 6, label: coursesNavigation.admin.courses, path: /\/admin\/courses$/u },
  { frames: 9, label: paymentsNavigation.admin.orders, path: /\/admin\/orders$/u },
] as const

test("the command palette opens fresh however soon the shortcut follows a result it opened", async ({ page }) => {
  await signInAsAdmin(page)

  for (const { frames, label, path } of REOPENINGS) {
    const palette = await openPalette(page)
    await page.keyboard.type(label)
    await expect(palette.getByRole("group", { name: copy.groups.pages }).getByRole("menuitem")).toHaveCount(1)
    await page.keyboard.press("Enter")
    await paintFrames({ count: frames, page })

    await page.keyboard.press(PALETTE_KEYS)
    const reopened = await openedPalette(page)
    await expect(reopened.getByRole("searchbox", { name: copy.admin.placeholder }), `${frames} frames`).toHaveValue("")
    await expect(reopened.getByRole("group", { name: copy.groups.recent }).getByRole("menuitem").first()).toContainText(label)
    await expect(page).toHaveURL(path)
    await page.keyboard.press("Escape")
    await expect(reopened).toBeHidden()
  }
})

for (const { modifier, platform, userAgent } of PLATFORMS) {
  test(`the palette's button shows ${modifier} on ${platform} from the server's HTML on, before the console hydrates and after`, async ({
    page,
  }) => {
    await page.addInitScript(
      (browser) => {
        Object.defineProperty(Navigator.prototype, "userAgentData", { get: () => ({ platform: browser.platform }) })
        Object.defineProperty(Navigator.prototype, "userAgent", { get: () => browser.userAgent })
      },
      { platform, userAgent },
    )
    await signInAsAdmin(page)
    const button = page.getByRole("button", { name: copy.admin.title })
    const modifierKey = button.locator("[data-slot=kbd]").first()

    await page.route(CLIENT_SCRIPT, (route) => route.abort())
    await page.reload({ waitUntil: "load" })
    await expect(modifierKey).toHaveText(modifier, { useInnerText: true })

    await page.unroute(CLIENT_SCRIPT)
    await page.reload({ waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    const app = new BasePage(page)
    await app.waitForAppReady()
    await waitForHydration(button)
    await expect(modifierKey).toHaveText(modifier, { useInnerText: true })
  })
}
