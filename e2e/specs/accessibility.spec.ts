import { PUBLIC_PAGES } from "~/e2e/data/pages"
import { COLOR_SCHEMES, accessibilityViolations } from "~/e2e/fixtures/accessibility"
import { expect, test } from "~/e2e/fixtures/test"

for (const colorScheme of COLOR_SCHEMES) {
  for (const path of PUBLIC_PAGES) {
    test(`${path} meets WCAG 2.2 AA in the ${colorScheme} theme`, async ({ appPage, page }) => {
      await page.emulateMedia({ colorScheme })
      const response = await appPage.open(path)
      expect(response?.ok()).toBe(true)

      expect(await accessibilityViolations(page)).toStrictEqual([])
    })
  }
}
