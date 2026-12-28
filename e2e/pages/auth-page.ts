import { type Locator, expect } from "@playwright/test"

import type { User } from "~/src/modules/user/user.types"

import { TEST_PASSWORD, TEST_TWO_FACTOR_SECRET, TWO_FACTOR_TEST_EMAILS } from "~/e2e/data/accounts"
import { clientHeaders } from "~/e2e/fixtures/address"
import { totpCode } from "~/e2e/fixtures/totp"
import { BasePage } from "~/e2e/pages/base-page"
import { ROUTES } from "~/src/routes"

interface LinkTarget {
  readonly localePrefix?: string
  readonly query?: string
}

export class AuthPage extends BasePage {
  public async submitSignIn({
    email,
    password = TEST_PASSWORD,
  }: {
    readonly email: User["select"]["email"]
    readonly password?: string
  }): Promise<void> {
    await this.page.setExtraHTTPHeaders(clientHeaders())
    await this.gotoSignIn()
    await this.emailField().fill(email)
    await this.passwordField().fill(password)
    await this.signInSubmitButton().click()
  }

  public async signIn(email: string): Promise<void> {
    await this.submitSignIn({ email })
    if (TWO_FACTOR_TEST_EMAILS.includes(email)) {
      await this.completeTwoFactor()
    }
  }

  public async completeTwoFactor(): Promise<void> {
    await expect(this.page).toHaveURL(/\/auth\/two-factor/u)
    await this.waitForAppReady()
    await this.fillCode(totpCode({ secret: TEST_TWO_FACTOR_SECRET }))
    await this.twoFactorSubmitButton().click()
  }

  public async fillCode(code: string): Promise<void> {
    await this.page.getByRole("textbox", { name: /code/iu }).first().fill(code)
  }

  public async signUp({
    email,
    password,
    path = ROUTES.AUTH.SIGN_UP,
  }: {
    readonly email: User["select"]["email"]
    readonly password: string
    readonly path?: string
  }): Promise<void> {
    await this.open(path)
    await this.nameField().fill("Test User")
    await this.emailField().fill(email)
    await this.signUpPasswordField().fill(password)
    await this.signUpSubmitButton().click()
  }

  public async gotoSignIn(localePrefix = ""): Promise<void> {
    await this.open(`${localePrefix}${ROUTES.AUTH.SIGN_IN}`)
  }

  public async gotoSignUp(localePrefix = ""): Promise<void> {
    await this.open(`${localePrefix}${ROUTES.AUTH.SIGN_UP}`)
  }

  public async gotoForgotPassword(localePrefix = ""): Promise<void> {
    await this.open(`${localePrefix}${ROUTES.AUTH.FORGOT_PASSWORD}`)
  }

  public async gotoResetPassword({ localePrefix = "", query = "" }: LinkTarget = {}): Promise<void> {
    await this.open(`${localePrefix}${ROUTES.AUTH.RESET_PASSWORD}${query}`)
  }

  public async gotoVerifyEmail({ localePrefix = "", query = "" }: LinkTarget = {}): Promise<void> {
    await this.open(`${localePrefix}${ROUTES.AUTH.VERIFY_EMAIL}${query}`)
  }

  public async gotoTwoFactor(localePrefix = ""): Promise<void> {
    await this.open(`${localePrefix}${ROUTES.AUTH.TWO_FACTOR}`)
  }

  public heading(): Locator {
    return this.page.getByRole("heading", { level: 1 })
  }

  public emailField(): Locator {
    return this.page.getByRole("textbox", { name: /email/iu })
  }

  public passwordField(): Locator {
    return this.page.locator("#sign-in-password")
  }

  public signInSubmitButton(): Locator {
    return this.page.getByTestId("sign-in-form-submit-button")
  }

  public nameField(): Locator {
    return this.page.getByRole("textbox", { name: /name/iu })
  }

  public signUpPasswordField(): Locator {
    return this.page.locator("#sign-up-password")
  }

  public signUpSubmitButton(): Locator {
    return this.page.locator("#sign-up-form-submit-button")
  }

  public oauthGitHubButton(): Locator {
    return this.page.getByRole("button", { name: /continue with github/iu })
  }

  public oauthGoogleButton(): Locator {
    return this.page.getByRole("button", { name: /continue with google/iu })
  }

  public twoFactorSubmitButton(): Locator {
    return this.page.getByTestId("two-factor-form-submit-button")
  }

  public verifyEmailResendButton(): Locator {
    return this.page.getByTestId("email-link-resend-button")
  }

  public resetPasswordSubmitButton(): Locator {
    return this.page.getByTestId("reset-password-form-submit-button")
  }

  public requestNewResetLink(): Locator {
    return this.page.getByRole("link", { name: /request a new reset link/iu })
  }
}
