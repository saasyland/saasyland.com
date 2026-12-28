import type { Locator, Page } from "@playwright/test"
import { createTranslator } from "use-intl"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"

import { BREACHED_PASSWORD } from "~/e2e/data/accounts"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, test } from "~/e2e/fixtures/auth"
import { SERVER_FUNCTION_PATH, builtServerFunction } from "~/e2e/fixtures/server-functions"
import { APP_NAVIGATION_WAIT_UNTIL } from "~/e2e/pages/base-page"
import validations from "~/messages/en-US/auth.validations.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const VALID_PASSWORD = "correct horse battery staple"
const t = createTranslator({ locale: I18N.DEFAULT_LOCALE, messages: validations })

const PASSWORD_TOO_SHORT = t("passwordMinLength", AUTH.LIMITS)

const continueTyping = async ({ field, text }: { readonly field: Locator; readonly text: string }): Promise<void> => {
  await field.focus()
  await field.evaluate((input: HTMLInputElement) => {
    input.setSelectionRange(input.value.length, input.value.length)
  })
  await field.pressSequentially(text)
}

const requirementsList = (page: Page) => page.getByRole("list", { exact: true, name: validations.requirementsListLabel })

const signUpUrl = new RegExp(`${ROUTES.AUTH.SIGN_UP}$`, "u")

const SIGN_UP_CHUNK = new RegExp(String.raw`${STATIC_FILES.PATH_PREFIX.BUILD}auth\.sign-up-[\w-]+\.js$`, "u")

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
    await page.setExtraHTTPHeaders(clientHeaders())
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

test.describe("a form that is still loading", () => {
  test("keeps what is typed before the sign-up form loads, sends nothing on Enter until then, checks a field left early and sends what was typed", async ({
    authPage,
    page,
  }) => {
    const name = "Ada Lovelace"
    const misspelt = `ada.${crypto.randomUUID()}@gmial.com`
    const suggested = misspelt.replace("@gmial.com", "@gmail.com")
    const suggestion = page.getByRole("button", { exact: true, name: suggested })
    const password = authPage.signUpPasswordField()
    const submit = authPage.signUpSubmitButton()

    await test.step("type into the page and press Enter while the form's code is held", async () => {
      await page.setExtraHTTPHeaders(clientHeaders())
      const form = Promise.withResolvers<void>()
      await page.route(SIGN_UP_CHUNK, async (route) => {
        await form.promise
        await route.continue()
      })
      const formRequested = page.waitForRequest(SIGN_UP_CHUNK)
      await page.goto(ROUTES.AUTH.SIGN_UP, { waitUntil: APP_NAVIGATION_WAIT_UNTIL })
      await formRequested
      await authPage.nameField().pressSequentially(name)
      await authPage.emailField().pressSequentially(misspelt)
      await password.pressSequentially("correct")
      await expect(submit).toBeDisabled()
      await expect(submit).toHaveCSS("opacity", "1")
      await expect(submit).toHaveCSS("cursor", "progress")
      await password.press("Enter")
      form.resolve()
    })

    await test.step("the loaded form checks the email that was left and not the password being typed", async () => {
      await expect(suggestion).toBeVisible()
      await expect(submit).toBeEnabled()
      await expect(page).toHaveURL(signUpUrl)
      await expect(password).toBeFocused()
      await expect(password).toHaveAttribute("aria-invalid", "false")
      await expect(page.getByText(PASSWORD_TOO_SHORT, { exact: true })).toHaveCount(0)
    })

    await test.step("finish the password and take the suggested email", async () => {
      await continueTyping({ field: password, text: " horse battery staple" })
      await suggestion.click()
      await expect(authPage.nameField()).toHaveValue(name)
      await expect(authPage.emailField()).toHaveValue(suggested)
      await expect(password).toHaveValue(VALID_PASSWORD)
    })

    await test.step("send the form with everything that was typed", async () => {
      const serverFunction = await builtServerFunction(SIGN_UP_FUNCTION)
      const sent = page.waitForRequest(`**${SERVER_FUNCTION_PATH}${serverFunction.id}`)
      await submit.click()
      const sentRequest = await sent
      const body = sentRequest.postData() ?? ""
      for (const typed of [name, suggested, VALID_PASSWORD]) {
        expect(body).toContain(typed)
      }

      await expect(page).toHaveURL((url) => url.pathname === ROUTES.AUTH.VERIFY_EMAIL && url.searchParams.get("email") === suggested)
    })
  })
})
