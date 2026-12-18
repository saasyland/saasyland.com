import type { Page } from "@playwright/test"

import { PUBLIC_PAGES } from "~/e2e/data/pages"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_NAVIGATION_WAIT_UNTIL, BasePage } from "~/e2e/pages/base-page"

const visit = async ({ page, path }: { readonly page: Page; readonly path: string }): Promise<void> => {
  const response = await page.goto(path, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
  expect(response?.ok()).toBe(true)
  await new BasePage(page).waitForAppReady()
}

for (const colorScheme of COLOR_SCHEMES) {
  for (const path of PUBLIC_PAGES) {
    test(`${path} meets WCAG 2.2 AA in the ${colorScheme} theme`, async ({ page }) => {
      await page.emulateMedia({ colorScheme })
      await visit({ page, path })

      expect(await accessibilityViolations(page)).toEqual([])
    })
  }
}
