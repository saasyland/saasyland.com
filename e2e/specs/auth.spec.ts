import type { APIRequestContext, Page } from "@playwright/test"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { VERIFICATION_POLL_MS } from "~/src/modules/verification/verification.constants"

import { TEST_ADMIN, TEST_CUSTOMER } from "~/e2e/data/accounts"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { clientHeaders } from "~/e2e/fixtures/address"
import { expect, expireCookieCache, readSession, test } from "~/e2e/fixtures/auth"
import { openDevice } from "~/e2e/fixtures/devices"
import {
  expectExistingAccountEmail,
  expectNoEmail,
  expectPasswordChangedEmail,
  expectRepeatedSignUpEmail,
  expectResetPasswordEmail,
  expectVerificationEmail,
} from "~/e2e/fixtures/emails"
import { approveGitHub, signInWithUnconfirmedGitHub } from "~/e2e/fixtures/github"
import { approveGoogle } from "~/e2e/fixtures/google"
import { SERVER_FUNCTION_PATH } from "~/e2e/fixtures/server-functions"
import { SIGN_UP_PASSWORD } from "~/e2e/fixtures/sign-up"
import { AuthPage } from "~/e2e/pages/auth-page"
import authErrorMessages from "~/messages/en-US/auth.errors.json" with { type: "json" }
import authFormMessages from "~/messages/en-US/auth.form.json" with { type: "json" }
import authLayoutMessages from "~/messages/en-US/auth.layout.json" with { type: "json" }
import authSessionMessages from "~/messages/en-US/auth.session.json" with { type: "json" }
import bannerMessages from "~/messages/en-US/components.custom.email-verification-banner.json" with { type: "json" }
import globalErrorMessages from "~/messages/en-US/errors.global.json" with { type: "json" }
import resetPasswordMessages from "~/messages/en-US/pages.auth.reset-password.json" with { type: "json" }
import signInMessages from "~/messages/en-US/pages.auth.sign-in.json" with { type: "json" }
import verifyEmailMessages from "~/messages/en-US/pages.auth.verify-email.json" with { type: "json" }
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const NEW_PASSWORD = "RenewedPassword456!"
const REFUSED_PASSWORD = "UnusedLinkPassword789!"
const EARLIER_PASSWORD = `Earlier-${crypto.randomUUID()}`
const POLISH_LOCALE = "pl-PL"
const POLISH_PREFIX = `/${POLISH_LOCALE}`
const MIN_TARGET_SIZE = 44
const ADMIN_GITHUB_ID = 4_242_001

const secondOf = (milliseconds: number): number => Math.floor(milliseconds / MILLISECONDS_PER_SECOND)

const signedOutAccount = async ({
  authPage,
  label,
  page,
  request,
}: {
  readonly authPage: AuthPage
  readonly label: string
  readonly page: Page
  readonly request: APIRequestContext
}): Promise<string> => {
  const email = `${label}.${crypto.randomUUID()}@example.test`
  await page.setExtraHTTPHeaders(clientHeaders())
  await authPage.signUp({ email, password: SIGN_UP_PASSWORD })
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  const link = await expectVerificationEmail({ recipient: email, request })
  await page.goto(link.toString())
  await expect(page).toHaveURL(/\/app\/?$/u)
  await page.context().clearCookies()

  return email
}

const askForResetLink = async ({
  authPage,
  email,
  page,
}: {
  readonly authPage: AuthPage
  readonly email: string
  readonly page: Page
}): Promise<string> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  await authPage.gotoForgotPassword()
  await authPage.emailField().fill(email)
  const answer = page.waitForResponse((response) => response.url().includes(SERVER_FUNCTION_PATH) && response.request().method() === "POST")
  await page.getByRole("button", { exact: true, name: "Send reset link" }).click()
  const response = await answer
  const body = await response.text()
  await expect(page.getByText(`If an account exists for ${email}`, { exact: false })).toBeVisible()

  const text = await page.getByRole("main").innerText()

  return `${body}\n${text.replaceAll(email, "<address>")}`
}

const submitNewPassword = async ({
  authPage,
  page,
  password,
}: {
  readonly authPage: AuthPage
  readonly page: Page
  readonly password: string
}): Promise<void> => {
  await authPage.waitForAppReady()
  await page.getByLabel("New password", { exact: true }).fill(password)
  await authPage.resetPasswordSubmitButton().click()
}

const expectNewLinkOffer = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await expect(page.getByText(resetPasswordMessages.form.invalidToken, { exact: true })).toBeVisible()
  await expect(authPage.requestNewResetLink()).toHaveAttribute("href", ROUTES.AUTH.FORGOT_PASSWORD)
  await expect(authPage.resetPasswordSubmitButton()).toHaveCount(0)
}

test.describe("auth", () => {
  test("sign-in page renders email and password fields", async ({ authPage }) => {
    await authPage.gotoSignIn()

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
    await expect(authPage.passwordField()).toBeVisible()
    await expect(authPage.signInSubmitButton()).toBeVisible()
  })

  test("on a phone, the forgot-password link and the show-password button are whole targets that do not overlap", async ({
    authPage,
    page,
  }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await authPage.gotoSignIn()

    const link = await page.getByRole("link", { name: signInMessages.form.forgotPassword }).boundingBox()
    const button = await page.getByRole("button", { name: authFormMessages.showPassword }).boundingBox()

    expect(link?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE)
    expect(button?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE)
    expect(button?.width).toBeGreaterThanOrEqual(MIN_TARGET_SIZE)
    expect((link?.y ?? 0) + (link?.height ?? 0)).toBeLessThanOrEqual(button?.y ?? 0)
  })

  test("signing out dismisses the workspace's toasts, so the sign-in page shows only its own", async ({ appPage, authPage, page }) => {
    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    await appPage.waitForAppReady()
    await page.getByRole("button", { exact: true, name: authSessionMessages.signOut }).click()
    await expect(page).toHaveURL(ROUTES.AUTH.SIGN_IN)

    await expect(page.locator("[data-sonner-toast]")).toHaveText([authSessionMessages.signedOut])
  })

  test("/auth/sign-in renders its heading before JavaScript runs", async ({ pageWithoutJavaScript }) => {
    await pageWithoutJavaScript.goto("/auth/sign-in")
    await expect(pageWithoutJavaScript.getByRole("heading", { level: 1 })).toBeVisible()
    await expect(pageWithoutJavaScript.getByLabel("Email", { exact: true })).toBeVisible()
  })

  for (const authPath of ["/auth/sign-in", "/auth/sign-up"]) {
    test(`Back to home from ${authPath} returns to the home page without server-function errors`, async ({ appPage, page }) => {
      const errors: string[] = []
      page.on("pageerror", (error) => errors.push(error.message))
      page.on("response", (response) => {
        if (response.url().includes(SERVER_FUNCTION_PATH) && response.status() >= HTTP_STATUS.BAD_REQUEST) {
          errors.push(`${response.status()} ${new URL(response.url()).pathname}`)
        }
      })
      await page.goto(authPath, { waitUntil: "domcontentloaded" })
      await appPage.waitForAppReady()

      await page.getByRole("link", { exact: true, name: authLayoutMessages.website }).click()

      await expect(page).toHaveURL(/\/$/u)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await appPage.waitForAppReady()
      await expect(page.getByText(globalErrorMessages.title, { exact: true })).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }

  test("sign-up page shows its own headline and ticks off the password length as the visitor types", async ({
    authPage,
    page,
  }, testInfo) => {
    await authPage.gotoSignUp()

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
    await expect(page.getByText("Start building the part only you can build.", { exact: true })).toBeVisible()
    await expect(page.locator("#sign-up-confirmPassword")).toHaveCount(0)
    await expect(authPage.signUpPasswordField()).not.toHaveAttribute("placeholder")

    const requirements = page.getByRole("list", { exact: true, name: "Password requirements" })
    const met = requirements.getByText("Requirement met", { exact: true })
    const notMet = requirements.getByText("Requirement not met", { exact: true })
    await expect(requirements.getByRole("listitem")).toHaveCount(1)
    await expect(notMet).toHaveCount(1)
    await expect(notMet).toHaveClass("sr-only")
    await expect(notMet).toHaveCSS("clip-path", "inset(50%)")
    await expect(met).toHaveCount(0)
    await page.screenshot({ fullPage: true, path: testInfo.outputPath("signup-password-requirements-empty.png") })

    await authPage.signUpPasswordField().fill("all lowercase words")
    await expect(met).toHaveCount(1)
    await expect(met).toHaveClass("sr-only")
    await expect(notMet).toHaveCount(0)
    await page.screenshot({ fullPage: true, path: testInfo.outputPath("signup-password-requirements-met.png") })

    await authPage.signUpPasswordField().fill("short")
    await expect(notMet).toHaveCount(1)
  })

  test("prefixed locale sign-up route is reachable", async ({ authPage, page }) => {
    await authPage.gotoSignUp("/en")

    await expect(page).toHaveURL(/\/auth\/sign-up/u)
    await expect(authPage.emailField()).toBeVisible()
  })

  test("a new account waits on the verify page without a session, and its link confirms the address and signs it in", async ({
    authPage,
    context,
    page,
    request,
  }) => {
    const id = crypto.randomUUID()
    const email = `signup.${id}@example.test`
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.signUp({ email, password: SIGN_UP_PASSWORD })

    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(page.getByRole("heading", { level: 1, name: verifyEmailMessages.pending.title })).toBeVisible()
    await expect(page.getByText(email, { exact: true })).toBeVisible()
    expect(await readSession(page.request)).toBeNull()
    const verificationUrl = await expectVerificationEmail({ recipient: email, request })
    expect(verificationUrl.origin).toBe(new URL(page.url()).origin)

    await page.goto(verificationUrl.toString())
    await expect(page).toHaveURL(/\/app\/?$/u)
    expect(await readSession(page.request)).toMatchObject({ user: { email, emailVerified: true } })
    await authPage.waitForAppReady()
    await expect(page.getByRole("region", { name: "Confirm your email" })).toHaveCount(0)

    await context.clearCookies()
    await page.goto(verificationUrl.toString())
    await expect(page).toHaveURL(/\/auth\/verify-email\?/u)
    await expect(page.getByRole("heading", { level: 1, name: "Your email is confirmed" })).toBeVisible()
    expect(await readSession(page.request)).toBeNull()
  })

  test("a confirmation link opened on another device reaches the app that waits for it within seconds", async ({
    authPage,
    browser,
    page,
    request,
  }) => {
    const email = `two-devices.${crypto.randomUUID()}@example.test`
    await page.setExtraHTTPHeaders(clientHeaders())
    await signInWithUnconfirmedGitHub({ authPage, email, page })
    await expect(page.getByRole("region", { name: bannerMessages.title })).toContainText(email)

    const { context: phone, page: phonePage } = await openDevice({ browser })
    const link = await expectVerificationEmail({ recipient: email, request })
    await phonePage.goto(link.toString())
    await expect(phonePage).toHaveURL(/\/app\/?$/u)
    await phone.close()

    await expect(page.getByText(bannerMessages.confirmed, { exact: true })).toBeVisible({ timeout: 2 * VERIFICATION_POLL_MS })
  })

  test("a later sign-up for an address nobody has confirmed sets its password only through its own link, so the earlier password stops working and the link signs the later one in", async ({
    authPage,
    browser,
    page,
    request,
  }) => {
    const email = `pre-registered.${crypto.randomUUID()}@example.test`
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.signUp({ email, password: EARLIER_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expectVerificationEmail({ recipient: email, request })

    const { authPage: owner, context: ownerContext, page: ownerPage } = await openDevice({ browser })
    await ownerPage.setExtraHTTPHeaders(clientHeaders())
    await owner.signUp({ email, password: SIGN_UP_PASSWORD })
    await expect(ownerPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    const link = await expectRepeatedSignUpEmail({ recipient: email, request })
    await ownerPage.goto(link.toString())
    await expect(ownerPage).toHaveURL(/\/app\/?$/u)

    await authPage.submitSignIn({ email, password: EARLIER_PASSWORD })
    await expect(page.getByText(authErrorMessages.invalidEmailOrPassword, { exact: true })).toBeVisible()
    expect(await readSession(page.request)).toBeNull()

    await ownerContext.clearCookies()
    await owner.submitSignIn({ email, password: SIGN_UP_PASSWORD })
    await expect(ownerPage).toHaveURL(/\/app\/?$/u)
    expect(await readSession(ownerPage.request)).toMatchObject({ user: { email, emailVerified: true } })
    await ownerContext.close()
  })

  test("repeating signup for an unconfirmed email sends another link to the inbox and resend still works", async ({
    authPage,
    page,
    request,
  }) => {
    const id = crypto.randomUUID()
    const email = `repeat-signup.${id}@example.test`
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.signUp({ email, password: SIGN_UP_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expectVerificationEmail({ recipient: email, request })
    const firstEmailDeliveredBy = Date.now()

    await authPage.signUp({ email, password: SIGN_UP_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expectRepeatedSignUpEmail({ recipient: email, request })

    await expect
      .poll(() => secondOf(Date.now()), {
        message: "A resend in the first email's second signs the same token, and Resend delivers a repeated idempotency key once",
      })
      .toBeGreaterThan(secondOf(firstEmailDeliveredBy))
    await authPage.verifyEmailResendButton().click()
    const verificationUrl = await expectVerificationEmail({ expectedCount: 2, recipient: email, request })
    expect(verificationUrl.origin).toBe(new URL(page.url()).origin)
    await page.goto(verificationUrl.toString())
    await expect(page).toHaveURL(/\/app\/?$/u)
  })

  test("sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in", async ({
    authPage,
    browser,
    page,
    request,
  }) => {
    const id = crypto.randomUUID()
    const existing = `existing.${id}@example.test`
    const pending = `pending.${id}@example.test`
    const unconfirmedNotice = verifyEmailMessages.pending.unverified.slice(0, verifyEmailMessages.pending.unverified.indexOf("<address>"))

    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.signUp({ email: existing, password: SIGN_UP_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    expect(await readSession(page.request)).toBeNull()
    const link = await expectVerificationEmail({ recipient: existing, request })
    await page.goto(link.toString())
    await expect(page).toHaveURL(/\/app\/?$/u)
    expect(await readSession(page.request)).toMatchObject({ user: { email: existing, emailVerified: true } })

    const { authPage: visitor, context: visitorContext, page: visitorPage } = await openDevice({ browser })
    const nextScreen = visitorPage.getByRole("heading", { level: 1, name: verifyEmailMessages.pending.title })

    await visitorPage.setExtraHTTPHeaders(clientHeaders())
    await visitor.signUp({ email: existing, password: SIGN_UP_PASSWORD })
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(nextScreen).toBeVisible()
    const { resetPasswordUrl, signInUrl } = await expectExistingAccountEmail({ recipient: existing, request })
    expect(signInUrl.origin).toBe(new URL(visitorPage.url()).origin)

    await visitorPage.setExtraHTTPHeaders(clientHeaders())
    await visitor.signUp({ email: pending, password: SIGN_UP_PASSWORD })
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(nextScreen).toBeVisible()
    expect(await readSession(visitorPage.request)).toBeNull()
    await expectVerificationEmail({ recipient: pending, request })
    await visitorPage.setExtraHTTPHeaders(clientHeaders())
    await visitor.signUp({ email: pending, password: SIGN_UP_PASSWORD })
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(nextScreen).toBeVisible()
    await expectRepeatedSignUpEmail({ recipient: pending, request })

    await visitorPage.setExtraHTTPHeaders(clientHeaders())
    await visitor.gotoSignIn()
    await visitor.emailField().fill(pending)
    await visitor.passwordField().fill(SIGN_UP_PASSWORD)
    await visitor.signInSubmitButton().click()
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
    await expect(visitorPage.getByText(unconfirmedNotice)).toBeVisible()
    await expect(visitor.verifyEmailResendButton()).toBeVisible()
    await expectVerificationEmail({ expectedCount: 2, recipient: pending, request })

    await visitorPage.setExtraHTTPHeaders(clientHeaders())
    await visitorPage.goto(resetPasswordUrl.toString())
    await expect(visitor.heading()).toBeVisible()
    await visitor.waitForAppReady()
    await visitor.emailField().fill(existing)
    await visitorPage.getByRole("button", { exact: true, name: "Send reset link" }).click()
    const resetLink = await expectResetPasswordEmail({ recipient: existing, request })
    await visitorPage.goto(resetLink.toString())
    await expect(visitorPage).toHaveURL(/\/auth\/reset-password\?token=/u)
    await visitor.waitForAppReady()
    await visitorPage.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD)
    await visitor.resetPasswordSubmitButton().click()
    await expect(visitorPage).toHaveURL(/\/auth\/sign-in$/u)
    await expectPasswordChangedEmail({ recipient: existing, request })
    await expireCookieCache(page.context())
    expect(await readSession(page.request)).toBeNull()

    await visitorPage.setExtraHTTPHeaders(clientHeaders())
    await visitor.emailField().fill(existing)
    await visitor.passwordField().fill(SIGN_UP_PASSWORD)
    await visitor.signInSubmitButton().click()
    await expect(visitorPage.getByText(authErrorMessages.invalidEmailOrPassword, { exact: true })).toBeVisible()
    await expect(visitorPage).toHaveURL(/\/auth\/sign-in$/u)
    expect(await readSession(visitorPage.request)).toBeNull()

    await visitorPage.goto(signInUrl.toString())
    await visitor.waitForAppReady()
    await visitor.emailField().fill(existing)
    await visitor.passwordField().fill(NEW_PASSWORD)
    await visitor.signInSubmitButton().click()
    await expect(visitorPage).toHaveURL(/\/app\/?$/u)
    expect(await readSession(visitorPage.request)).toMatchObject({ user: { email: existing, emailVerified: true } })
    await visitorContext.close()
  })

  test("a used or an expired reset link changes no password and offers a new link", async ({ authPage, page, request }) => {
    const email = await signedOutAccount({ authPage, label: "used-reset", page, request })
    await askForResetLink({ authPage, email, page })
    const firstLink = await expectResetPasswordEmail({ recipient: email, request })
    const otherTab = await page.context().newPage()
    const other = new AuthPage(otherTab)
    await otherTab.goto(firstLink.toString())
    await expect(other.resetPasswordSubmitButton()).toBeVisible()

    await page.goto(firstLink.toString())
    await submitNewPassword({ authPage, page, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/sign-in$/u)
    await submitNewPassword({ authPage: other, page: otherTab, password: REFUSED_PASSWORD })
    await expectNewLinkOffer({ authPage: other, page: otherTab })
    await otherTab.close()
    await page.goto(firstLink.toString())
    await expectNewLinkOffer({ authPage, page })

    await askForResetLink({ authPage, email, page })
    const link = await expectResetPasswordEmail({ expectedCount: 2, recipient: email, request })
    await page.goto(link.toString())
    await expect(authPage.resetPasswordSubmitButton()).toBeVisible()
    const expired = await request.get("/__test/password-resets/expire", { params: { email } })
    expect(await expired.json()).toEqual({ expired: 1 })
    await submitNewPassword({ authPage, page, password: REFUSED_PASSWORD })
    await expectNewLinkOffer({ authPage, page })
    await authPage.requestNewResetLink().click()
    await expect(page).toHaveURL(/\/auth\/forgot-password$/u)

    await authPage.submitSignIn({ email, password: EARLIER_PASSWORD })
    await expect(page.getByText(authErrorMessages.invalidEmailOrPassword, { exact: true })).toBeVisible()
    await authPage.submitSignIn({ email, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/app\/?$/u)
  })

  test("asking to reset the password of an address without an account sends no email and answers as for an account", async ({
    authPage,
    page,
    request,
  }) => {
    const known = await signedOutAccount({ authPage, label: "known-reset", page, request })
    const unknown = `unknown-reset.${crypto.randomUUID()}@example.test`

    const unknownAnswer = await askForResetLink({ authPage, email: unknown, page })
    const knownAnswer = await askForResetLink({ authPage, email: known, page })

    expect(unknownAnswer).toBe(knownAnswer)
    await expectResetPasswordEmail({ recipient: known, request })
    await expectNoEmail({ recipient: unknown, request })
  })

  test("an admin with two-factor authentication who signs in with GitHub gets no session until the code from the authenticator app", async ({
    authPage,
    page,
  }) => {
    await page.setExtraHTTPHeaders(clientHeaders())
    await approveGitHub({ identity: { email: TEST_ADMIN.email, id: ADMIN_GITHUB_ID, name: TEST_ADMIN.name }, page })
    await authPage.gotoSignIn()

    await authPage.oauthGitHubButton().click()

    await expect(page).toHaveURL(/\/auth\/two-factor$/u)
    expect(await readSession(page.request)).toBeNull()
    await authPage.completeTwoFactor()
    await expect(page).toHaveURL(/\/admin\/?$/u)
    expect(await readSession(page.request)).toMatchObject({ user: { email: TEST_ADMIN.email } })
  })

  test("signs a visitor in with Google and lands in /app with an account for the Google address", async ({ authPage, page }) => {
    const email = `google.${crypto.randomUUID()}@example.test`
    await approveGoogle({ identity: { email, name: "Goo Gle", sub: crypto.randomUUID() }, page })
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignIn()

    await authPage.oauthGoogleButton().click()

    await expect(page).toHaveURL(/\/app\/?$/u)
    expect(await readSession(page.request)).toMatchObject({ user: { email, emailVerified: true, name: "Goo Gle" } })
    const accounts = await page.request.get("/api/auth/list-accounts")
    expect(await accounts.json()).toEqual([expect.objectContaining({ providerId: AUTH_PROVIDER.GOOGLE })])
  })

  test("a visitor who signs up on /pl-PL receives the verification email in Polish, with a link back under /pl-PL", async ({
    authPage,
    page,
    request,
  }) => {
    const email = `polish.${crypto.randomUUID()}@example.test`
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.gotoSignUp(POLISH_PREFIX)
    await page.locator("#sign-up-name").fill("Test User")
    await page.locator("#sign-up-email").fill(email)
    await authPage.signUpPasswordField().fill(SIGN_UP_PASSWORD)
    await authPage.signUpSubmitButton().click()
    await expect(page).toHaveURL(/\/pl-PL\/auth\/verify-email\?email=/u)

    const verificationUrl = await expectVerificationEmail({ expectedCount: 1, locale: POLISH_LOCALE, recipient: email, request })
    expect(verificationUrl.pathname).toBe(`${POLISH_PREFIX}${ROUTES.AUTH.VERIFY_EMAIL}`)
    await page.goto(verificationUrl.toString())

    await expect(page).toHaveURL(/\/pl-PL\/app\/?$/u)
    expect(await readSession(page.request)).toMatchObject({ user: { email, emailVerified: true } })
  })

  test("forgot-password page renders email field", async ({ authPage }) => {
    await authPage.gotoForgotPassword()

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
  })

  test("sign-in page exposes GitHub OAuth button", async ({ authPage }) => {
    await authPage.gotoSignIn()

    await expect(authPage.oauthGitHubButton()).toBeVisible()
  })

  test("reset-password page without token shows invalid link state", async ({ authPage }) => {
    await authPage.gotoResetPassword()

    await expect(authPage.requestNewResetLink()).toBeVisible()
  })

  test("reset-password page with token renders the reset form", async ({ authPage }) => {
    await authPage.gotoResetPassword({ query: "?token=test-token" })

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.resetPasswordSubmitButton()).toBeVisible()
  })

  test("sign-in page links to sign-up", async ({ authPage, page }) => {
    await authPage.gotoSignIn()

    await page.getByRole("link", { name: /sign up/iu }).click()

    await expect(page).toHaveURL(/\/auth\/sign-up/u)
  })

  test("verify-email page renders pending state", async ({ authPage, page }) => {
    await authPage.gotoVerifyEmail()

    await expect(page.getByRole("heading", { level: 1, name: "Check your inbox" })).toBeVisible()
    await expect(authPage.verifyEmailResendButton()).toBeVisible()
  })

  test("verify-email page with an invalid token offers sign-in and resend recovery", async ({ authPage, page }) => {
    await authPage.gotoVerifyEmail({ query: "?token=test-token" })

    await expect(page.getByRole("heading", { level: 1, name: "This link no longer works" })).toBeVisible()
    await expect(page.getByRole("link", { exact: true, name: "Back to sign in" })).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
    await expect(authPage.verifyEmailResendButton()).toBeVisible()
  })

  test("verification redirects a new account to its localized app", async ({ authPage, page, request }) => {
    const id = crypto.randomUUID()
    const email = `localized.${id}@example.test`
    await page.setExtraHTTPHeaders(clientHeaders())
    await authPage.signUp({ email, password: SIGN_UP_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    const verificationUrl = await expectVerificationEmail({ recipient: email, request })
    verificationUrl.pathname = "/pl-PL/auth/verify-email"

    await page.goto(verificationUrl.toString())

    await expect(page).toHaveURL(/\/pl-PL\/app\/?$/u)
    expect(await readSession(page.request)).toMatchObject({ user: { email, emailVerified: true } })
  })

  test("localized verification errors preserve the locale and ignore an untrusted callback URL", async ({ authPage, page }) => {
    await authPage.gotoVerifyEmail({
      localePrefix: "/pl-PL",
      query: "?token=invalid-token&verified=true&callbackURL=https%3A%2F%2Fexample.org",
    })

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/pl-PL/auth/verify-email" &&
        url.searchParams.get("error") === "INVALID_TOKEN" &&
        !url.searchParams.has("callbackURL"),
    )
    await expect(page.getByRole("heading", { level: 1, name: "Ten link już nie działa" })).toBeVisible()
    await expect(page.getByRole("link", { exact: true, name: "Wróć do logowania" })).toHaveAttribute("href", "/pl-PL/auth/sign-in")
    await expect(authPage.verifyEmailResendButton()).toBeVisible()
    expect(await readSession(page.request)).toBeNull()
  })

  test("a verification success marker cannot authenticate a signed-out visitor", async ({ page }) => {
    await page.goto("/pl-PL/auth/verify-email?verified=true&callbackURL=https%3A%2F%2Fexample.org")

    await expect(page.getByRole("heading", { level: 1, name: "Adres e-mail potwierdzony" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Zaloguj się i kontynuuj" })).toHaveAttribute("href", "/pl-PL/auth/sign-in")
    expect(await readSession(page.request)).toBeNull()
  })

  test("two-factor page renders authentication form", async ({ authPage }) => {
    await authPage.gotoTwoFactor()

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.twoFactorSubmitButton()).toBeVisible()
  })
})

test("the sign-in page, which is not prerendered, shares the site card", async ({ page, request }) => {
  await page.goto(ROUTES.AUTH.SIGN_IN)
  await expect(page.locator('head > meta[property="og:image"]')).toHaveAttribute("content", `${APP_URL}${SOCIAL_IMAGE.SITE_PATH}`)
  const response = await request.get(SOCIAL_IMAGE.SITE_PATH)
  expect(response.status()).toBe(HTTP_STATUS.OK)
})
