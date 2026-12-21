import { waitForHydration } from "~/e2e/fixtures/hydration"
import { expect, test } from "~/e2e/fixtures/test"

test.describe("smoke", () => {
  test("home renders on default locale without prefix", async ({ appPage, page }) => {
    await appPage.open("/")
    await waitForHydration(page.getByRole("main"))

    await expect(page, "should land on root URL without prefix").toHaveURL(/\/$/u)
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
  })
})
