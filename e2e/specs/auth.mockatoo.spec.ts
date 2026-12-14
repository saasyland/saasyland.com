import { expect, test } from "~/e2e/fixtures/test"
import { AuthPage } from "~/e2e/pages"

const email = process.env["MOCKATOO_TEST_EMAIL"]
const password = process.env["MOCKATOO_TEST_PASSWORD"]

test("GitHub sign-in reaches Mockatoo without a page route test double", async ({ page }) => {
  const authPage = new AuthPage(page)
  await authPage.gotoSignIn()
  await authPage.oauthGitHubButton().click()

  await expect(page.locator("#email")).toBeVisible()
  await expect(page).toHaveURL(/app\.mockatoo\.globalunderdog\.com/u)
})

test("GitHub sign-in completes through Mockatoo", async ({ page }) => {
  test.skip(!email || !password, "MOCKATOO_TEST_EMAIL and MOCKATOO_TEST_PASSWORD are not set")

  const authPage = new AuthPage(page)
  await authPage.gotoSignIn()
  await authPage.oauthGitHubButton().click()
  await page.locator("#email").fill(email as string)
  await page.locator("#password").fill(password as string)
  await page.getByRole("button", { name: "Log in with password" }).click()
  const authorizeButton = page.getByRole("button", { name: "Authorize" })
  if (await authorizeButton.count()) await authorizeButton.click()

  await expect(page).toHaveURL(/\/app\/?$/u)
})
