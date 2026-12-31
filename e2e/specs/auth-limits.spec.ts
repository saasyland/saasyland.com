import type { Page } from "@playwright/test"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { NEWSLETTER_SUBSCRIBER } from "~/src/modules/newsletter-subscriber/newsletter-subscriber.constants"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import type { User } from "~/src/modules/user/user.types"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { TEST_CUSTOMER, TEST_PASSWORD } from "~/e2e/data/accounts"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { clientHeaders, ownAddress } from "~/e2e/fixtures/address"
import { expect, readSession, test } from "~/e2e/fixtures/auth"
import { getSentEmails } from "~/e2e/fixtures/emails"
import { builtServerFunction, callServerFunction } from "~/e2e/fixtures/server-functions"
import { signUpAndVerify } from "~/e2e/fixtures/sign-up"
import type { AuthPage } from "~/e2e/pages/auth-page"
import type { BasePage } from "~/e2e/pages/base-page"
import resendMessages from "~/messages/en-US/components.custom.email-link-resend.json" with { type: "json" }
import newsletterMessages from "~/messages/en-US/components.custom.newsletter-form.json" with { type: "json" }
import errors from "~/messages/en-US/errors.json" with { type: "json" }
import { ROUTES } from "~/src/routes"

const OTHER_ORIGIN = "https://attacker.example"
const SENSITIVE_FUNCTIONS = ["signUpWithPassword", "requestPasswordReset", "sendVerificationEmail", "verifyTotp"] as const
const ATTEMPTS_PAST_THE_LIMIT = 10

const emailsOf = async ({
  page,
  purpose,
  recipient,
}: {
  readonly page: Page
  readonly purpose: string
  readonly recipient: string
}): Promise<number> => {
  const emails = await getSentEmails({ recipient, request: page.request })

  return emails.filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`)).length
}

const askForResetLink = async ({
  address,
  authPage,
  email,
  page,
}: {
  readonly address: string
  readonly authPage: AuthPage
  readonly email: User["select"]["email"]
  readonly page: Page
}): Promise<void> => {
  await page.setExtraHTTPHeaders({ [HTTP.HEADER.IP_ADDRESS]: address })
  await authPage.gotoForgotPassword()
  await authPage.emailField().fill(email)
  await page.getByRole("button", { exact: true, name: "Send reset link" }).click()
}

const subscribe = async ({
  appPage,
  email,
  page,
}: {
  readonly appPage: BasePage
  readonly email: User["select"]["email"]
  readonly page: Page
}): Promise<void> => {
  await page.setExtraHTTPHeaders(clientHeaders())
  await appPage.open(ROUTES.BLOG.INDEX)
  const footer = page.getByRole("contentinfo")
  await footer.getByRole("textbox", { exact: true, name: newsletterMessages.label }).fill(email)
  await footer.getByRole("button", { exact: true, name: newsletterMessages.button }).click()
  await expect(page.getByText(newsletterMessages.confirmationSent)).toBeVisible()
}

test.describe("auth limits", () => {
  test("a sign-up, reset request, verification email or two-factor code over the limit for one address is refused", async ({
    authPage,
    origin,
    page,
  }) => {
    const exhausted = ownAddress()
    for (const name of SENSITIVE_FUNCTIONS) {
      const serverFunction = await builtServerFunction(name)
      const answers: string[] = []
      for (let attempt = 0; attempt < ATTEMPTS_PAST_THE_LIMIT; attempt += 1) {
        answers.push(
          await callServerFunction({ request: page.request, serverFunction, serverFunctionCall: { address: exhausted, origin } }),
        )
      }

      expect(answers.at(0), name).not.toContain(ERROR_CODES.TOO_MANY_REQUESTS.code)
      expect(answers.at(-1), name).toContain(ERROR_CODES.TOO_MANY_REQUESTS.code)
      expect(await callServerFunction({ request: page.request, serverFunction, serverFunctionCall: { origin } }), name).not.toContain(
        ERROR_CODES.TOO_MANY_REQUESTS.code,
      )
    }

    await askForResetLink({ address: exhausted, authPage, email: `reset-limit.${crypto.randomUUID()}@example.test`, page })
    await expect(page.getByText(errors.codes.TOO_MANY_REQUESTS)).toBeVisible()
    const email = `reset-limit.${crypto.randomUUID()}@example.test`
    await askForResetLink({ address: ownAddress(), authPage, email, page })
    await expect(page.getByText(`If an account exists for ${email}`, { exact: false })).toBeVisible()
  })

  test("a reset email over the hourly limit for one recipient is skipped with the answer any address gets", async ({
    authPage,
    context,
    page,
    request,
  }) => {
    const { email } = await signUpAndVerify({ authPage, page, request })
    await context.clearCookies()
    for (let attempt = 0; attempt < RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max; attempt += 1) {
      await askForResetLink({ address: ownAddress(), authPage, email, page })
      await expect(page.getByText(`If an account exists for ${email}`, { exact: false })).toBeVisible()
    }

    await expect
      .poll(() => emailsOf({ page, purpose: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD, recipient: email }))
      .toBe(RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max)

    await askForResetLink({ address: ownAddress(), authPage, email, page })
    await expect(page.getByText(`If an account exists for ${email}`, { exact: false })).toBeVisible()
    await expect(page.getByRole("status")).toHaveText(resendMessages.sentIfAccount.replace("{email}", email))
    await expect(page.getByText(errors.codes.TOO_MANY_REQUESTS)).toHaveCount(0)
    expect(await emailsOf({ page, purpose: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD, recipient: email })).toBe(
      RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max,
    )
  })

  test("a newsletter email over the hourly limit for one recipient is skipped with the answer any address gets", async ({
    appPage,
    page,
  }) => {
    const reader = `newsletter-limit.${crypto.randomUUID()}@example.test`
    for (let attempt = 0; attempt <= RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max; attempt += 1) {
      await subscribe({ appPage, email: reader, page })
    }

    await expect
      .poll(() => emailsOf({ page, purpose: NEWSLETTER_SUBSCRIBER.EMAIL_PURPOSE.NEWSLETTER_CONFIRMATION, recipient: reader }))
      .toBe(RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max)
  })

  test("a sign-in or a sign-out from another origin is refused", async ({ authPage, origin, page }) => {
    const signIn = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`
    const credentials = { email: TEST_CUSTOMER.email, password: TEST_PASSWORD }
    const refused = await page.request.post(signIn, { data: credentials, headers: { ...clientHeaders(), Origin: OTHER_ORIGIN } })
    expect(refused.status()).toBe(HTTP.STATUS.FORBIDDEN)
    expect(e2eZodSchemas.currentSession.parse(await readSession(page.request))).toBeNull()

    await authPage.signIn(TEST_CUSTOMER.email)
    await expect(page).toHaveURL(ROUTES.APP.INDEX)
    const signOut = await page.request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_OUT}`, { headers: { Origin: OTHER_ORIGIN } })
    expect(signOut.status()).toBe(HTTP.STATUS.FORBIDDEN)
    const session = e2eZodSchemas.currentSession.parse(await readSession(page.request))
    expect(session?.user.email).toBe(TEST_CUSTOMER.email)

    const accepted = await page.request.post(`${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_OUT}`, { headers: { Origin: origin } })
    expect(accepted.ok()).toBe(true)
    expect(e2eZodSchemas.currentSession.parse(await readSession(page.request))).toBeNull()
  })
})
