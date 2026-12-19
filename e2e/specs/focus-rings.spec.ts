import type { Locator, Page } from "@playwright/test"

import { ROUTES } from "~/src/routes"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { expect, test } from "~/e2e/fixtures/auth"
import { BasePage } from "~/e2e/pages"

const [admin] = TEST_ACCOUNTS

const RING = { "outline-style": "solid", "outline-width": "2px" } as const

const focusWithKeyboard = async ({ page, target }: { readonly page: Page; readonly target: Locator }): Promise<void> => {
  await target.focus()
  await page.keyboard.press("Shift+Tab")
  await page.keyboard.press("Tab")
  await expect(target).toBeFocused()
}

const expectRing = async (target: Locator): Promise<void> => {
  for (const [property, value] of Object.entries(RING)) {
    await expect(target).toHaveCSS(property, value)
  }
}

test("the footer language switcher, a plain element, draws its ring for the keyboard", async ({ appPage, page }) => {
  await page.goto(ROUTES.LICENCE)
  await appPage.waitForAppReady()
  const trigger = page.getByRole("contentinfo").locator("button[popovertarget]")

  await focusWithKeyboard({ page, target: trigger })

  await expectRing(trigger)
})

test("the admin command palette trigger, a React Aria button, draws its ring for the keyboard", async ({ appPage, authPage, page }) => {
  await authPage.signIn(admin.email)
  await expect(page).toHaveURL(/\/admin\/?$/u)
  await appPage.waitForAppReady()
  const trigger = page.getByRole("button", { name: /^Search the console/u })

  await focusWithKeyboard({ page, target: trigger })

  await expect(trigger).toHaveAttribute("data-focus-visible", "true")
  await expectRing(trigger)
})

test("a page change moves focus to the new page's content, so the link that was pressed draws no ring when a key is pressed afterwards", async ({ page }) => {
  await page.goto(ROUTES.FEATURES)
  await new BasePage(page).waitForHydration(page.getByRole("banner"))
  const home = page.locator(`header a[href="${ROUTES.HOME}"]`).first()

  await home.click()
  await expect(page).toHaveURL(new RegExp(`${ROUTES.HOME}$`, "u"))
  await expect(page.locator("main")).toBeFocused()
  await page.keyboard.press("Shift")

  expect(await home.evaluate((element) => element.matches(":focus-visible"))).toBe(false)
  await expect(page.locator("main")).not.toHaveCSS("outline-style", "solid")
})
