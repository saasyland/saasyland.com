import type { Page } from "@playwright/test"

import { TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import type { AuthPage } from "~/e2e/pages/auth-page"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

const signInAsCustomer = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await page.locator("#sign-in-email").fill(TEST_CUSTOMER.email)
  await authPage.passwordField().fill(TEST_PASSWORD)
  await authPage.signInSubmitButton().click()
}

test.describe("returning after sign-in", () => {
  test.beforeEach(async ({ page }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
  })

  for (const { heading, locale } of [
    { heading: "Settings", locale: "" },
    { heading: "Ustawienia", locale: "/pl-PL" },
  ]) {
    test(`a signed-out visitor who opens ${locale}/app/settings signs in and lands back on it`, async ({ authPage, page }) => {
      const settings = `${locale}/app/settings`
      await page.goto(settings, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

      await expect(page).toHaveURL(`${locale}/auth/sign-in?redirect=${encodeURIComponent(settings)}`)
      await authPage.waitForAppReady()
      await signInAsCustomer({ authPage, page })

      await expect(page).toHaveURL(`${locale}/app/settings`)
      await expect(page.getByRole("heading", { exact: true, level: 1, name: heading })).toBeVisible()
    })
  }

  test("the return path survives the switch from sign-in to sign-up and back", async ({ authPage, page }) => {
    await authPage.open(ROUTES.APP.SETTINGS.INDEX)

    await page.getByRole("main").getByRole("link", { exact: true, name: "Sign up" }).click()
    await expect(page).toHaveURL(`/auth/sign-up?redirect=${encodeURIComponent("/app/settings")}`)
    await page.getByRole("main").getByRole("link", { exact: true, name: "Sign in" }).click()
    await expect(page).toHaveURL(`/auth/sign-in?redirect=${encodeURIComponent("/app/settings")}`)
  })

  test("a signed-in visitor who follows a sign-in link goes straight to its return path", async ({ authPage, page }) => {
    await authPage.gotoSignIn()
    await signInAsCustomer({ authPage, page })
    await expect(page).toHaveURL(ROUTES.APP.INDEX)

    await page.goto(`/auth/sign-in?redirect=${encodeURIComponent("/app/settings")}`, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })

    await expect(page).toHaveURL(ROUTES.APP.SETTINGS.INDEX)
    await expect(page.getByRole("heading", { exact: true, level: 1, name: "Settings" })).toBeVisible()
  })

  test("a return path that leaves the site is ignored", async ({ authPage, page }) => {
    await authPage.open(`/auth/sign-in?redirect=${encodeURIComponent("//evil.example/steal")}`)

    await signInAsCustomer({ authPage, page })

    await expect(page).toHaveURL(ROUTES.APP.INDEX)
  })
})
