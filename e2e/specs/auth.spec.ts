import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { HTTP_STATUS, IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"

import { SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import type { APIRequestContext, Page } from "@playwright/test"
import authErrorMessages from "~/messages/en-US/auth.errors.json" with { type: "json" }
import authLayoutMessages from "~/messages/en-US/auth.layout.json" with { type: "json" }
import authSessionMessages from "~/messages/en-US/auth.session.json" with { type: "json" }
import authFormMessages from "~/messages/en-US/auth.form.json" with { type: "json" }
import globalErrorMessages from "~/messages/en-US/errors.global.json" with { type: "json" }
import resetPasswordMessages from "~/messages/en-US/pages.auth.reset-password.json" with { type: "json" }
import signInMessages from "~/messages/en-US/pages.auth.sign-in.json" with { type: "json" }
import verifyEmailMessages from "~/messages/en-US/pages.auth.verify-email.json" with { type: "json" }
import {
  expectExistingAccountEmail,
  expectNoEmail,
  expectPasswordChangedEmail,
  expectResetPasswordEmail,
  expectRepeatedSignUpEmail,
  expectVerificationEmail,
} from "~/e2e/fixtures/emails"
import { PHONE_VIEWPORT } from "~/e2e/data/viewports"
import { TEST_ACCOUNTS } from "~/e2e/data/accounts"
import { approveGitHub } from "~/e2e/fixtures/github"
import { approveGoogle } from "~/e2e/fixtures/google"
import { expect, expireCookieCache, test } from "~/e2e/fixtures/auth"
import { AuthPage } from "~/e2e/pages"
import { RENDERED_LOCATION_KEY, recordRenderedLocations } from "~/e2e/pages/base-page"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"
import { ownAddress } from "~/e2e/fixtures/address"

const SIGN_UP_PASSWORD = "StrongPassword123!"
const NEW_PASSWORD = "RenewedPassword456!"
const REFUSED_PASSWORD = "UnusedLinkPassword789!"
const EARLIER_PASSWORD = "EarlierRegistrant321!"
const POLISH_LOCALE = "pl-PL"
const POLISH_PREFIX = `/${POLISH_LOCALE}`
const SERVER_FUNCTION_PATH = "/_serverFn/"
const MIN_TARGET_SIZE = 44
const ADMIN_GITHUB_ID = 4_242_001
const [admin, customer] = TEST_ACCOUNTS

const secondOf = (milliseconds: number): number => Math.floor(milliseconds / MILLISECONDS_PER_SECOND)

const completeSignUp = async ({ authPage, email, password = SIGN_UP_PASSWORD }: { readonly authPage: AuthPage; readonly email: string; readonly password?: string }): Promise<void> => {
  await authPage.gotoSignUp()
  await authPage.nameField().fill("Test User")
  await authPage.emailField().fill(email)
  await authPage.signUpPasswordField().fill(password)
  await authPage.signUpSubmitButton().click()
}

const fromNewAddress = (target: Page): Promise<void> =>
  target.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })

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
  await fromNewAddress(page)
  await completeSignUp({ authPage, email })
  await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
  await page.goto((await expectVerificationEmail({ request, recipient: email })).toString())
  await expect(page).toHaveURL(/\/app\/?$/u)
  await page.context().clearCookies()
  return email
}

const askForResetLink = async ({ authPage, email, page }: { readonly authPage: AuthPage; readonly email: string; readonly page: Page }): Promise<string> => {
  await fromNewAddress(page)
  await authPage.gotoForgotPassword()
  await authPage.emailField().fill(email)
  const answer = page.waitForResponse((response) => response.url().includes(SERVER_FUNCTION_PATH) && response.request().method() === "POST")
  await page.getByRole("button", { exact: true, name: "Send reset link" }).click()
  const body = await (await answer).text()
  await expect(page.getByText(`If an account exists for ${email}`, { exact: false })).toBeVisible()
  return `${body}\n${(await page.getByRole("main").innerText()).replaceAll(email, "<address>")}`
}

const submitNewPassword = async ({ authPage, page, password }: { readonly authPage: AuthPage; readonly page: Page; readonly password: string }): Promise<void> => {
  await authPage.waitForAppReady()
  await page.getByLabel("New password", { exact: true }).fill(password)
  await authPage.resetPasswordSubmitButton().click()
}

const expectNewLinkOffer = async ({ authPage, page }: { readonly authPage: AuthPage; readonly page: Page }): Promise<void> => {
  await expect(page.getByText(resetPasswordMessages.form.invalidToken, { exact: true })).toBeVisible()
  await expect(authPage.requestNewResetLink()).toHaveAttribute("href", ROUTES.AUTH.FORGOT_PASSWORD)
  await expect(authPage.resetPasswordSubmitButton()).toHaveCount(0)
}

const signInWith = async ({ authPage, email, page, password }: { readonly authPage: AuthPage; readonly email: string; readonly page: Page; readonly password: string }): Promise<void> => {
  await fromNewAddress(page)
  await authPage.gotoSignIn()
  await authPage.emailField().fill(email)
  await authPage.passwordField().fill(password)
  await authPage.signInSubmitButton().click()
}

test.describe("auth", () => {
  test("sign-in page renders email and password fields", async ({ authPage }) => {
    await authPage.gotoSignIn()

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
    await expect(authPage.passwordField()).toBeVisible()
    await expect(authPage.signInSubmitButton()).toBeVisible()
  })

  test("on a phone, the forgot-password link and the show-password button are whole targets that do not overlap", async ({ authPage, page }) => {
    await page.setViewportSize(PHONE_VIEWPORT)
    await authPage.gotoSignIn()

    const link = await page.getByRole("link", { name: signInMessages.form.forgotPassword }).boundingBox()
    const button = await page.getByRole("button", { name: authFormMessages.showPassword }).boundingBox()

    expect(link?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE)
    expect(button?.height).toBeGreaterThanOrEqual(MIN_TARGET_SIZE)
    expect(button?.width).toBeGreaterThanOrEqual(MIN_TARGET_SIZE)
    expect((link?.y ?? 0) + (link?.height ?? 0)).toBeLessThanOrEqual(button?.y ?? 0)
  })

  test("signing out dismisses the workspace's toasts, so the sign-in page shows only its own", async ({
    appPage,
    authPage,
    page,
  }) => {
    await authPage.signIn(customer.email)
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
        if (response.url().includes("/_serverFn/") && response.status() >= 400) {
          errors.push(`${response.status()} ${new URL(response.url()).pathname}`)
        }
      })
      await page.goto(authPath, { waitUntil: "domcontentloaded" })
      await appPage.waitForAppReady()

      await page.getByRole("link", { name: authLayoutMessages.website, exact: true }).click()

      await expect(page).toHaveURL(/\/$/u)
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible()
      await appPage.waitForAppReady()
      await expect(page.getByText(globalErrorMessages.title, { exact: true })).toHaveCount(0)
      expect(errors).toEqual([])
    })
  }

  test("sign-up page shows its own headline and ticks off the password length as the visitor types", async ({ authPage, page }, testInfo) => {
    await authPage.gotoSignUp()

    await expect(authPage.heading()).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
    await expect(page.getByText("Start building the part only you can build.", { exact: true })).toBeVisible()
    await expect(page.locator("#sign-up-confirmPassword")).toHaveCount(0)
    await expect(authPage.signUpPasswordField()).not.toHaveAttribute("placeholder")

    const requirements = page.getByRole("list", { name: "Password requirements", exact: true })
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
    await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    await completeSignUp({ authPage, email })

    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(page.getByRole("heading", { level: 1, name: verifyEmailMessages.pending.title })).toBeVisible()
    await expect(page.getByText(email, { exact: true })).toBeVisible()
    const unconfirmed = await page.request.get("/api/auth/get-session")
    expect(await unconfirmed.json()).toBeNull()
    const verificationUrl = await expectVerificationEmail({ request, recipient: email })
    expect(verificationUrl.origin).toBe(new URL(page.url()).origin)

    await page.goto(verificationUrl.toString())
    await expect(page).toHaveURL(/\/app\/?$/u)
    const session = await page.request.get("/api/auth/get-session")
    expect(await session.json()).toMatchObject({ user: { email, emailVerified: true } })
    await authPage.waitForAppReady()
    await expect(page.getByRole("region", { name: "Confirm your email" })).toHaveCount(0)

    await context.clearCookies()
    await page.goto(verificationUrl.toString())
    await expect(page).toHaveURL(/\/auth\/verify-email\?/u)
    await expect(page.getByRole("heading", { level: 1, name: "Your email is confirmed" })).toBeVisible()
    const replaySession = await page.request.get("/api/auth/get-session")
    expect(await replaySession.json()).toBeNull()
  })

  test("a later sign-up for an address nobody has confirmed sets its password only through its own link, so the earlier password stops working and the link signs the later one in", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const email = `pre-registered.${crypto.randomUUID()}@example.test`
    await fromNewAddress(page)
    await completeSignUp({ authPage, email, password: EARLIER_PASSWORD })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expectVerificationEmail({ request, recipient: email })

    const ownerContext = await browser.newContext(baseURL === undefined ? {} : { baseURL })
    await ownerContext.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
    const ownerPage = await ownerContext.newPage()
    const owner = new AuthPage(ownerPage)
    await fromNewAddress(ownerPage)
    await completeSignUp({ authPage: owner, email })
    await expect(ownerPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await ownerPage.goto((await expectRepeatedSignUpEmail({ request, recipient: email })).toString())
    await expect(ownerPage).toHaveURL(/\/app\/?$/u)

    await signInWith({ authPage, page, email, password: EARLIER_PASSWORD })
    await expect(page.getByText(authErrorMessages.invalidEmailOrPassword, { exact: true })).toBeVisible()
    expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull()

    await ownerContext.clearCookies()
    await signInWith({ authPage: owner, page: ownerPage, email, password: SIGN_UP_PASSWORD })
    await expect(ownerPage).toHaveURL(/\/app\/?$/u)
    expect(await (await ownerPage.request.get("/api/auth/get-session")).json()).toMatchObject({ user: { email, emailVerified: true } })
    await ownerContext.close()
  })

  test("repeating signup for an unconfirmed email sends another link to the inbox and resend still works", async ({
    authPage,
    page,
    request,
  }) => {
    const id = crypto.randomUUID()
    const email = `repeat-signup.${id}@example.test`
    await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    await completeSignUp({ authPage, email })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expectVerificationEmail({ request, recipient: email })
    const firstEmailDeliveredBy = Date.now()

    await completeSignUp({ authPage, email })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expectRepeatedSignUpEmail({ request, recipient: email })

    await expect
      .poll(() => secondOf(Date.now()), {
        message: "A resend in the first email's second signs the same token, and Resend delivers a repeated idempotency key once",
      })
      .toBeGreaterThan(secondOf(firstEmailDeliveredBy))
    await authPage.verifyEmailResendButton().click()
    const verificationUrl = await expectVerificationEmail({ request, recipient: email, expectedCount: 2 })
    expect(verificationUrl.origin).toBe(new URL(page.url()).origin)
    await page.goto(verificationUrl.toString())
    await expect(page).toHaveURL(/\/app\/?$/u)
  })

  test("sign-up opens no session, shows one screen for an existing confirmed and an existing unconfirmed email, and the existing account resets its password and signs in", async ({
    authPage,
    baseURL,
    browser,
    page,
    request,
  }) => {
    const id = crypto.randomUUID()
    const existing = `existing.${id}@example.test`
    const pending = `pending.${id}@example.test`
    const sessionOf = async (target: Page): Promise<unknown> => (await target.request.get("/api/auth/get-session")).json()
    const unconfirmedNotice = verifyEmailMessages.pending.unverified.slice(0, verifyEmailMessages.pending.unverified.indexOf("<address>"))

    await fromNewAddress(page)
    await completeSignUp({ authPage, email: existing })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    expect(await sessionOf(page)).toBeNull()
    await page.goto((await expectVerificationEmail({ request, recipient: existing })).toString())
    await expect(page).toHaveURL(/\/app\/?$/u)
    expect(await sessionOf(page)).toMatchObject({ user: { email: existing, emailVerified: true } })

    const visitorContext = await browser.newContext(baseURL === undefined ? {} : { baseURL })
    await visitorContext.addInitScript(recordRenderedLocations, RENDERED_LOCATION_KEY)
    const visitorPage = await visitorContext.newPage()
    const visitor = new AuthPage(visitorPage)
    const nextScreen = visitorPage.getByRole("heading", { level: 1, name: verifyEmailMessages.pending.title })

    await fromNewAddress(visitorPage)
    await completeSignUp({ authPage: visitor, email: existing })
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(nextScreen).toBeVisible()
    const { resetPasswordUrl, signInUrl } = await expectExistingAccountEmail({ request, recipient: existing })
    expect(signInUrl.origin).toBe(new URL(visitorPage.url()).origin)

    await fromNewAddress(visitorPage)
    await completeSignUp({ authPage: visitor, email: pending })
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(nextScreen).toBeVisible()
    expect(await sessionOf(visitorPage)).toBeNull()
    await expectVerificationEmail({ request, recipient: pending })
    await fromNewAddress(visitorPage)
    await completeSignUp({ authPage: visitor, email: pending })
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?email=/u)
    await expect(nextScreen).toBeVisible()
    await expectRepeatedSignUpEmail({ request, recipient: pending })

    await fromNewAddress(visitorPage)
    await visitor.gotoSignIn()
    await visitor.emailField().fill(pending)
    await visitor.passwordField().fill(SIGN_UP_PASSWORD)
    await visitor.signInSubmitButton().click()
    await expect(visitorPage).toHaveURL(/\/auth\/verify-email\?.*unverified=true/u)
    await expect(visitorPage.getByText(unconfirmedNotice)).toBeVisible()
    await expect(visitor.verifyEmailResendButton()).toBeVisible()
    await expectVerificationEmail({ request, recipient: pending, expectedCount: 2 })

    await fromNewAddress(visitorPage)
    await visitorPage.goto(resetPasswordUrl.toString())
    await expect(visitor.heading()).toBeVisible()
    await visitor.waitForAppReady()
    await visitor.emailField().fill(existing)
    await visitorPage.getByRole("button", { exact: true, name: "Send reset link" }).click()
    await visitorPage.goto((await expectResetPasswordEmail({ request, recipient: existing })).toString())
    await expect(visitorPage).toHaveURL(/\/auth\/reset-password\?token=/u)
    await visitor.waitForAppReady()
    await visitorPage.getByLabel("New password", { exact: true }).fill(NEW_PASSWORD)
    await visitor.resetPasswordSubmitButton().click()
    await expect(visitorPage).toHaveURL(/\/auth\/sign-in$/u)
    await expectPasswordChangedEmail({ request, recipient: existing })
    await expireCookieCache(page.context())
    expect(await sessionOf(page)).toBeNull()

    await fromNewAddress(visitorPage)
    await visitor.emailField().fill(existing)
    await visitor.passwordField().fill(SIGN_UP_PASSWORD)
    await visitor.signInSubmitButton().click()
    await expect(visitorPage.getByText(authErrorMessages.invalidEmailOrPassword, { exact: true })).toBeVisible()
    await expect(visitorPage).toHaveURL(/\/auth\/sign-in$/u)
    expect(await sessionOf(visitorPage)).toBeNull()

    await visitorPage.goto(signInUrl.toString())
    await visitor.waitForAppReady()
    await visitor.emailField().fill(existing)
    await visitor.passwordField().fill(NEW_PASSWORD)
    await visitor.signInSubmitButton().click()
    await expect(visitorPage).toHaveURL(/\/app\/?$/u)
    expect(await sessionOf(visitorPage)).toMatchObject({ user: { email: existing, emailVerified: true } })
    await visitorContext.close()
  })

  test("a used or an expired reset link changes no password and offers a new link", async ({ authPage, page, request }) => {
    const email = await signedOutAccount({ authPage, label: "used-reset", page, request })
    await askForResetLink({ authPage, page, email })
    const firstLink = await expectResetPasswordEmail({ request, recipient: email })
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

    await askForResetLink({ authPage, page, email })
    await page.goto((await expectResetPasswordEmail({ request, recipient: email, expectedCount: 2 })).toString())
    await expect(authPage.resetPasswordSubmitButton()).toBeVisible()
    const expired = await request.get("/__test/password-resets/expire", { params: { email } })
    expect(await expired.json()).toEqual({ expired: 1 })
    await submitNewPassword({ authPage, page, password: REFUSED_PASSWORD })
    await expectNewLinkOffer({ authPage, page })
    await authPage.requestNewResetLink().click()
    await expect(page).toHaveURL(/\/auth\/forgot-password$/u)

    await signInWith({ authPage, page, email, password: EARLIER_PASSWORD })
    await expect(page.getByText(authErrorMessages.invalidEmailOrPassword, { exact: true })).toBeVisible()
    await signInWith({ authPage, page, email, password: NEW_PASSWORD })
    await expect(page).toHaveURL(/\/app\/?$/u)
  })

  test("asking to reset the password of an address without an account sends no email and answers as for an account", async ({
    authPage,
    page,
    request,
  }) => {
    const known = await signedOutAccount({ authPage, label: "known-reset", page, request })
    const unknown = `unknown-reset.${crypto.randomUUID()}@example.test`

    const unknownAnswer = await askForResetLink({ authPage, page, email: unknown })
    const knownAnswer = await askForResetLink({ authPage, page, email: known })

    expect(unknownAnswer).toBe(knownAnswer)
    await expectResetPasswordEmail({ request, recipient: known })
    await expectNoEmail({ request, recipient: unknown })
  })

  test("an admin with two-factor authentication who signs in with GitHub gets no session until the code from the authenticator app", async ({
    authPage,
    page,
  }) => {
    await fromNewAddress(page)
    await approveGitHub({ page, identity: { email: admin.email, id: ADMIN_GITHUB_ID, name: admin.name } })
    await authPage.gotoSignIn()

    await authPage.oauthGitHubButton().click()

    await expect(page).toHaveURL(/\/auth\/two-factor$/u)
    expect(await (await page.request.get("/api/auth/get-session")).json()).toBeNull()
    await authPage.completeTwoFactor()
    await expect(page).toHaveURL(/\/admin\/?$/u)
    expect(await (await page.request.get("/api/auth/get-session")).json()).toMatchObject({ user: { email: admin.email } })
  })

  test("signs a visitor in with Google and lands in /app with an account for the Google address", async ({ authPage, page }) => {
    const email = `google.${crypto.randomUUID()}@example.test`
    await approveGoogle({ page, identity: { email, name: "Goo Gle", sub: crypto.randomUUID() } })
    await fromNewAddress(page)
    await authPage.gotoSignIn()

    await authPage.oauthGoogleButton().click()

    await expect(page).toHaveURL(/\/app\/?$/u)
    const session = await page.request.get("/api/auth/get-session")
    expect(await session.json()).toMatchObject({ user: { email, emailVerified: true, name: "Goo Gle" } })
    const accounts = await page.request.get("/api/auth/list-accounts")
    expect(await accounts.json()).toEqual([expect.objectContaining({ providerId: AUTH_PROVIDER.GOOGLE })])
  })

  test("a visitor who signs up on /pl-PL receives the verification email in Polish, with a link back under /pl-PL", async ({
    authPage,
    page,
    request,
  }) => {
    const email = `polish.${crypto.randomUUID()}@example.test`
    await fromNewAddress(page)
    await authPage.gotoSignUp(POLISH_PREFIX)
    await page.locator("#sign-up-name").fill("Test User")
    await page.locator("#sign-up-email").fill(email)
    await authPage.signUpPasswordField().fill(SIGN_UP_PASSWORD)
    await authPage.signUpSubmitButton().click()
    await expect(page).toHaveURL(/\/pl-PL\/auth\/verify-email\?email=/u)

    const verificationUrl = await expectVerificationEmail({ request, recipient: email, expectedCount: 1, locale: POLISH_LOCALE })
    expect(verificationUrl.pathname).toBe(`${POLISH_PREFIX}${ROUTES.AUTH.VERIFY_EMAIL}`)
    await page.goto(verificationUrl.toString())

    await expect(page).toHaveURL(/\/pl-PL\/app\/?$/u)
    const session = await page.request.get("/api/auth/get-session")
    expect(await session.json()).toMatchObject({ user: { email, emailVerified: true } })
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
    await authPage.gotoResetPassword("", "?token=test-token")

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
    await authPage.gotoVerifyEmail("", "?token=test-token")

    await expect(page.getByRole("heading", { level: 1, name: "This link no longer works" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Back to sign in", exact: true })).toBeVisible()
    await expect(authPage.emailField()).toBeVisible()
    await expect(authPage.verifyEmailResendButton()).toBeVisible()
  })

  test("verification redirects a new account to its localized app", async ({ authPage, page, request }) => {
    const id = crypto.randomUUID()
    const email = `localized.${id}@example.test`
    await page.setExtraHTTPHeaders({ [IP_ADDRESS_HEADER]: ownAddress() })
    await completeSignUp({ authPage, email })
    await expect(page).toHaveURL(/\/auth\/verify-email\?email=/u)
    const verificationUrl = await expectVerificationEmail({ request, recipient: email })
    verificationUrl.pathname = "/pl-PL/auth/verify-email"

    await page.goto(verificationUrl.toString())

    await expect(page).toHaveURL(/\/pl-PL\/app\/?$/u)
    const session = await page.request.get("/api/auth/get-session")
    expect(await session.json()).toMatchObject({ user: { email, emailVerified: true } })
  })

  test("localized verification errors preserve the locale and ignore an untrusted callback URL", async ({ authPage, page }) => {
    await authPage.gotoVerifyEmail("/pl-PL", "?token=invalid-token&verified=true&callbackURL=https%3A%2F%2Fexample.org")

    await expect(page).toHaveURL(
      (url) =>
        url.pathname === "/pl-PL/auth/verify-email" &&
        url.searchParams.get("error") === "INVALID_TOKEN" &&
        !url.searchParams.has("callbackURL"),
    )
    await expect(page.getByRole("heading", { level: 1, name: "Ten link już nie działa" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Wróć do logowania", exact: true })).toHaveAttribute("href", "/pl-PL/auth/sign-in")
    await expect(authPage.verifyEmailResendButton()).toBeVisible()
    const session = await page.request.get("/api/auth/get-session")
    expect(await session.json()).toBeNull()
  })

  test("a verification success marker cannot authenticate a signed-out visitor", async ({ page }) => {
    await page.goto("/pl-PL/auth/verify-email?verified=true&callbackURL=https%3A%2F%2Fexample.org")

    await expect(page.getByRole("heading", { level: 1, name: "Adres e-mail potwierdzony" })).toBeVisible()
    await expect(page.getByRole("link", { name: "Zaloguj się i kontynuuj" })).toHaveAttribute("href", "/pl-PL/auth/sign-in")
    const session = await page.request.get("/api/auth/get-session")
    expect(await session.json()).toBeNull()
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
  expect((await request.get(SOCIAL_IMAGE.SITE_PATH)).status()).toBe(HTTP_STATUS.OK)
})
