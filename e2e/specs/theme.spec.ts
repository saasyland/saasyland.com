import { THEME } from "~/src/modules/_core/constants/theme"

import { expect, test } from "~/e2e/fixtures/test"
import { ROUTES } from "~/src/routes"

test("documentation theme selector changes and persists the selected theme", async ({ appPage, origin, page }) => {
  await page.context().addCookies([{ name: THEME.COOKIE_NAME, url: origin, value: THEME.NAME.DARK }])
  await page.goto(ROUTES.DOCS.GETTING_STARTED)
  await appPage.waitForAppReady()
  await page.getByRole("button", { name: /Dark/u }).click()
  await page.getByRole("option", { exact: true, name: "Light" }).click()
  await expect(page.locator("html")).toHaveClass(/\blight\b/u)
  await expect
    .poll(async () => {
      const cookies = await page.context().cookies()

      return cookies.find(({ name }) => name === THEME.COOKIE_NAME)?.value
    })
    .toBe(THEME.NAME.LIGHT)
  await page.reload()
  await appPage.waitForAppReady()
  await expect(page.getByRole("button", { name: /Light/u })).toBeVisible()
  await expect(page.locator("html")).toHaveClass(/\blight\b/u)
})
