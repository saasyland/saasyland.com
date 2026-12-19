import { readFileSync } from "node:fs"

import type { APIRequestContext } from "@playwright/test"
import * as zod from "zod"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { ACCOUNT_EMAIL_PURPOSE } from "~/src/modules/account/account.constants"
import { USER_EMAIL_PURPOSE } from "~/src/modules/user/user.constants"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { expect } from "~/e2e/fixtures/test"

const sentEmailsSchema = zod.array(
  zod.object({
    from: zod.string(),
    headers: zod.record(zod.string(), zod.string()),
    html: zod.string(),
    id: zod.string(),
    idempotencyKey: zod.string(),
    replyTo: zod.array(zod.string()),
    subject: zod.string(),
    to: zod.array(zod.string()),
  }),
)

type SentEmail = zod.infer<typeof sentEmailsSchema>[number]

export const getSentEmails = async ({ recipient, request }: { readonly recipient: string; readonly request: APIRequestContext }): Promise<zod.infer<typeof sentEmailsSchema>> => {
  const response = await request.get("/__test/emails", { params: { to: recipient } })
  expect(response.ok()).toBe(true)
  return sentEmailsSchema.parse(await response.json())
}

const emailsFor = async ({ purpose, recipient, request }: { readonly purpose: string; readonly recipient: string; readonly request: APIRequestContext }): Promise<zod.infer<typeof sentEmailsSchema>> =>
  (await getSentEmails({ request, recipient })).filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`))

const subjectSchema = zod.object({ subject: zod.string() })

const subjectOf = ({ locale, namespace }: { readonly locale: SupportedLocale; readonly namespace: string }): string =>
  subjectSchema.parse(JSON.parse(readFileSync(new URL(`../../messages/${locale}/${namespace}.json`, import.meta.url), "utf8"))).subject

const verificationSubject = (locale: SupportedLocale): string => subjectOf({ locale, namespace: "emails.verify-email" })

export const expectNoEmail = async ({ recipient, request }: { readonly recipient: string; readonly request: APIRequestContext }): Promise<void> => {
  expect(await getSentEmails({ request, recipient })).toEqual([])
}

export const expectVerificationEmail = async ({
  expectedCount = 1,
  locale = I18N.DEFAULT_LOCALE,
  recipient,
  request,
}: {
  readonly expectedCount?: number
  readonly locale?: SupportedLocale
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ request, recipient, purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, expectedCount })

  expect(email.subject).toBe(verificationSubject(locale))
  expect(email.html).toContain(`lang="${locale}"`)

  const verificationUrl = linkTo({ html: email.html, path: ROUTES.AUTH.VERIFY_EMAIL })
  expect(verificationUrl.searchParams.get("token")).toBeTruthy()
  expect(email.idempotencyKey).toMatch(new RegExp(`^${VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL}/[0-9a-f]{64}$`, "u"))
  return verificationUrl
}

export const latestEmail = async ({
  expectedCount,
  purpose,
  recipient,
  request,
}: {
  readonly expectedCount: number
  readonly purpose: string
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<SentEmail> => {
  await expect.poll(async () => (await emailsFor({ request, recipient, purpose })).length).toBe(expectedCount)

  const email = (await emailsFor({ request, recipient, purpose })).at(-1)
  if (!email) throw new Error(`No ${purpose} email was sent to ${recipient}`)

  expect(email.to).toEqual([recipient])
  return email
}

export const linkTo = ({ html, path }: { readonly html: string; readonly path: string }): URL => {
  const link = [...html.matchAll(/href="(?<href>[^"]+)"/gu)].map(({ groups }) => groups?.["href"] ?? "").find((href) => new URL(href.replaceAll("&amp;", "&")).pathname.includes(path)) ?? ""
  if (link.length === 0) throw new Error(`The email has no link to ${path}`)

  return new URL(link.replaceAll("&amp;", "&"))
}

export const expectRepeatedSignUpEmail = async ({
  expectedCount = 1,
  recipient,
  request,
}: {
  readonly expectedCount?: number
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ request, recipient, purpose: VERIFICATION_EMAIL_PURPOSE.REPEATED_SIGN_UP, expectedCount })

  expect(email.subject).toBe(subjectOf({ locale: I18N.DEFAULT_LOCALE, namespace: "emails.repeated-sign-up-email" }))
  expect(email.html).toContain(`lang="${I18N.DEFAULT_LOCALE}"`)
  return linkTo({ html: email.html, path: ROUTES.AUTH.VERIFY_EMAIL })
}

export const expectExistingAccountEmail = async ({
  expectedCount = 1,
  recipient,
  request,
}: {
  readonly expectedCount?: number
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<{ resetPasswordUrl: URL; signInUrl: URL }> => {
  const email = await latestEmail({ request, recipient, purpose: ACCOUNT_EMAIL_PURPOSE.EXISTING_ACCOUNT, expectedCount })

  expect(email.subject).toBe(`You already have a ${APP_NAME} account`)
  expect(email.html).toContain('lang="en-US"')
  expect(email.html).not.toContain(ROUTES.AUTH.VERIFY_EMAIL)
  return { resetPasswordUrl: linkTo({ html: email.html, path: ROUTES.AUTH.FORGOT_PASSWORD }), signInUrl: linkTo({ html: email.html, path: ROUTES.AUTH.SIGN_IN }) }
}

export const expectResetPasswordEmail = async ({ expectedCount = 1, recipient, request }: { readonly expectedCount?: number; readonly recipient: string; readonly request: APIRequestContext }): Promise<URL> => {
  const email = await latestEmail({ request, recipient, purpose: VERIFICATION_EMAIL_PURPOSE.RESET_PASSWORD, expectedCount })

  expect(email.subject).toBe("Reset your password")
  return linkTo({ html: email.html, path: ROUTES.AUTH.RESET_PASSWORD })
}

export const expectPasswordChangedEmail = async ({ recipient, request }: { readonly recipient: string; readonly request: APIRequestContext }): Promise<void> => {
  const email = await latestEmail({ request, recipient, purpose: ACCOUNT_EMAIL_PURPOSE.PASSWORD_CHANGED, expectedCount: 1 })

  expect(email.subject).toBe(`Your ${APP_NAME} password was changed`)
  expect(email.html).toContain(ROUTES.AUTH.FORGOT_PASSWORD)
}

export const expectChangeEmailConfirmation = async ({ recipient, request }: { readonly recipient: string; readonly request: APIRequestContext }): Promise<URL> => {
  const email = await latestEmail({ request, recipient, purpose: ACCOUNT_EMAIL_PURPOSE.CHANGE_EMAIL_CONFIRMATION, expectedCount: 1 })

  expect(email.subject).toBe("Confirm your new email address")
  return linkTo({ html: email.html, path: ROUTES.API.AUTH.VERIFY_EMAIL })
}

export const expectDeleteAccountEmail = async ({ recipient, request }: { readonly recipient: string; readonly request: APIRequestContext }): Promise<URL> => {
  const email = await latestEmail({ request, recipient, purpose: USER_EMAIL_PURPOSE.DELETE_ACCOUNT, expectedCount: 1 })

  expect(email.subject).toBe("Confirm that you want to delete your account")
  return linkTo({ html: email.html, path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT })
}

