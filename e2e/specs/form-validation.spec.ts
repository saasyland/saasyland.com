import type { Locator, Page } from "@playwright/test"

import { PASSWORD_MIN_LENGTH } from "~/src/integrations/better-auth/auth.constants"
import { BUILD_FILES_PATH_PREFIX } from "~/src/platform/static-files"
import { ROUTES } from "~/src/routes"
import { BREACHED_PASSWORD } from "~/e2e/data/accounts"
import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { ownAddress } from "~/e2e/fixtures/address"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { expect, test } from "~/e2e/fixtures/auth"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"

import validations from "~/messages/en-US/auth.validations.json" with { type: "json" }

const VALID_PASSWORD = "correct horse battery staple"
const PASSWORD_TOO_SHORT = validations.passwordMinLength.replace("{min, number}", String(PASSWORD_MIN_LENGTH))

const continueTyping = async ({ field, text }: { readonly field: Locator; readonly text: string }): Promise<void> => {
  await field.focus()
  await field.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(input.value.length, input.value.length)
  })
  await field.pressSequentially(text)
}

const requirementsList = (page: Page) => page.getByRole("list", { name: validations.requirementsListLabel, exact: true })

const signUpUrl = new RegExp(`${ROUTES.AUTH.SIGN_UP}$`, "u")

const SIGN_UP_CHUNK = new RegExp(String.raw`${BUILD_FILES_PATH_PREFIX}auth\.sign-up-[\w-]+\.js$`, "u")

const SIGN_UP_FUNCTION = "signUpWithPassword"

test.describe("form validation timing", () => {
  test("a password being typed updates the requirement live but is reported only after the visitor leaves it", async ({
    authPage,
    page,
  }) => {
    await authPage.gotoSignUp()
    const password = authPage.signUpPasswordField()
    const met = requirementsList(page).getByText(validations.requirementMet, { exact: true })

    await password.pressSequentially("correct")

    await expect(met).toHaveCount(0)
    await expect(password).toHaveAttribute("aria-invalid", "false")
    await expect(page.getByText(PASSWORD_TOO_SHORT, { exact: true })).toHaveCount(0)

    await password.blur()

    await expect(password).toHaveAttribute("aria-invalid", "true")
    await expect(page.getByText(PASSWORD_TOO_SHORT, { exact: true })).toBeVisible()

    await continueTyping({ field: password, text: " horse battery" })

    await expect(password).toHaveAttribute("aria-invalid", "false")
    await expect(page.getByText(PASSWORD_TOO_SHORT, { exact: true })).toHaveCount(0)
    await expect(met).toHaveCount(1)
  })

  test("Continue stays enabled, and pressing it with mistakes reveals every error and focuses the first field", async ({
    authPage,
    page,
  }) => {
    await authPage.gotoSignUp()
    const submit = authPage.signUpSubmitButton()

    await expect(submit).toBeEnabled()
    await expect(submit).not.toHaveAttribute("aria-disabled")

    await submit.click()

    await expect(page).toHaveURL(signUpUrl)
    for (const message of [validations.nameRequired, validations.emailInvalid, validations.passwordRequired]) {
      await expect(page.getByText(message, { exact: true })).toBeVisible()
    }
    await expect(authPage.nameField()).toBeFocused()
    await expect(authPage.nameField()).toHaveAttribute("aria-invalid", "true")

    await authPage.nameField().fill("Test User")

    await expect(authPage.nameField()).toHaveAttribute("aria-invalid", "false")
    await expect(page.getByText(validations.nameRequired, { exact: true })).toHaveCount(0)
  })

  test("a password that is too short or found in a known data breach is refused under the password field", async ({ authPage, page }) => {
    const id = crypto.randomUUID()
    await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    await authPage.gotoSignUp()
    await authPage.nameField().fill("Test User")
    await authPage.emailField().fill(`breached.${id}@example.test`)
    await authPage.signUpPasswordField().fill(BREACHED_PASSWORD.slice(1))

    await authPage.signUpSubmitButton().click()

    await expect(page.getByText(PASSWORD_TOO_SHORT, { exact: true })).toBeVisible()
    await expect(authPage.signUpPasswordField()).toBeFocused()

    await authPage.signUpPasswordField().fill(BREACHED_PASSWORD)
    await authPage.signUpSubmitButton().click()

    await expect(page.getByText(validations.passwordCompromised, { exact: true })).toBeVisible()
    await expect(authPage.signUpPasswordField()).toHaveAttribute("aria-invalid", "true")
    await expect(authPage.signUpPasswordField()).toBeFocused()
    await expect(page).toHaveURL(signUpUrl)

    await continueTyping({ field: authPage.signUpPasswordField(), text: VALID_PASSWORD })

    await expect(page.getByText(validations.passwordCompromised, { exact: true })).toHaveCount(0)
  })

  test("a misspelt email domain gets a suggestion once the visitor leaves the field", async ({ authPage, page }) => {
    await authPage.gotoSignUp()
    const email = authPage.emailField()

    await email.pressSequentially("ada@gmial.com")

    await expect(page.getByRole("button", { exact: true, name: "ada@gmail.com" })).toHaveCount(0)

    await email.blur()
    await page.getByRole("button", { exact: true, name: "ada@gmail.com" }).click()

    await expect(email).toHaveValue("ada@gmail.com")
  })

  test("text typed before the sign-up form loads is kept, Enter sends nothing until it has loaded, a field left early is checked, and the form sends what was typed", async ({
    authPage,
    page,
  }) => {
    await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    const form = Promise.withResolvers<void>()
    await page.route(SIGN_UP_CHUNK, async (route) => {
      await form.promise
      await route.continue()
    })
    const formRequested = page.waitForRequest(SIGN_UP_CHUNK)
    await page.goto(ROUTES.AUTH.SIGN_UP, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
    await formRequested
    const name = "Ada Lovelace"
    const misspelt = `ada.${crypto.randomUUID()}@gmial.com`
    const suggested = misspelt.replace("@gmial.com", "@gmail.com")
    const password = authPage.signUpPasswordField()

    await authPage.nameField().pressSequentially(name)
    await authPage.emailField().pressSequentially(misspelt)
    await password.pressSequentially("correct")
    await expect(authPage.signUpSubmitButton()).toBeDisabled()
    await expect(authPage.signUpSubmitButton()).toHaveCSS("opacity", "1")
    await expect(authPage.signUpSubmitButton()).toHaveCSS("cursor", "progress")
    await password.press("Enter")
    form.resolve()

    await expect(page.getByRole("button", { exact: true, name: suggested })).toBeVisible()
    await expect(authPage.signUpSubmitButton()).toBeEnabled()
    await expect(page).toHaveURL(signUpUrl)
    await expect(password).toBeFocused()
    await expect(password).toHaveAttribute("aria-invalid", "false")
    await expect(page.getByText(PASSWORD_TOO_SHORT, { exact: true })).toHaveCount(0)

    await continueTyping({ field: password, text: " horse battery staple" })
    await page.getByRole("button", { exact: true, name: suggested }).click()

    await expect(authPage.nameField()).toHaveValue(name)
    await expect(authPage.emailField()).toHaveValue(suggested)
    await expect(password).toHaveValue(VALID_PASSWORD)

    const sent = page.waitForRequest(`**${SERVER_FUNCTION_PATH}${(await builtServerFunction(SIGN_UP_FUNCTION)).id}`)
    await authPage.signUpSubmitButton().click()

    const body = (await sent).postData() ?? ""
    for (const typed of [name, suggested, VALID_PASSWORD]) {
      expect(body).toContain(typed)
    }
    await expect(page).toHaveURL((url) => url.pathname === ROUTES.AUTH.VERIFY_EMAIL && url.searchParams.get("email") === suggested)
  })

  test("sign-in reports an invalid email only after the visitor leaves the field", async ({ authPage, page }) => {
    await authPage.gotoSignIn()
    const email = authPage.emailField()

    await email.pressSequentially("ada")

    await expect(email).toHaveAttribute("aria-invalid", "false")
    await expect(page.getByText(validations.emailInvalid, { exact: true })).toHaveCount(0)

    await email.press("Tab")

    await expect(email).toHaveAttribute("aria-invalid", "true")
    await expect(page.getByText(validations.emailInvalid, { exact: true })).toBeVisible()
  })
})
