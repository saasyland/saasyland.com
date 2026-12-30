import type { APIRequestContext } from "@playwright/test"
import assert from "node:assert/strict"
import type * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { USER } from "~/src/modules/user/user.constants"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { readJson } from "~/src/lib/programs/read-json"

import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { expect } from "~/e2e/fixtures/test"
import { APP_NAME } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const getSentEmails = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<zod.infer<typeof e2eZodSchemas.sentEmails>> => {
  const response = await request.get("/__test/emails", { params: { to: recipient } })
  expect(response.ok()).toBe(true)

  return e2eZodSchemas.sentEmails.parse(await response.json())
}

const emailsFor = async ({
  purpose,
  recipient,
  request,
}: {
  readonly purpose: string
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<zod.infer<typeof e2eZodSchemas.sentEmails>> => {
  const emails = await getSentEmails({ recipient, request })

  return emails.filter(({ idempotencyKey }) => idempotencyKey.startsWith(`${purpose}/`))
}

const subjectOf = ({ locale, namespace }: { readonly locale: I18n["locale"]; readonly namespace: string }): string => {
  const file = new URL(`../../messages/${locale}/${namespace}.json`, import.meta.url)
  const { subject } = readJson({ path: file, schema: e2eZodSchemas.subject })

  return subject
}

const verificationSubject = (locale: I18n["locale"]): string => subjectOf({ locale, namespace: NAMESPACES.EMAILS.VERIFY_EMAIL })

export const expectNoEmail = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<void> => {
  expect(await getSentEmails({ recipient, request })).toStrictEqual([])
}

const JSON_WEB_TOKEN = /^[\w-]+\.[\w-]+\.[\w-]+$/u

export const expectVerificationEmail = async ({
  expectedCount = 1,
  locale = I18N.DEFAULT_LOCALE,
  recipient,
  request,
}: {
  readonly expectedCount?: number
  readonly locale?: I18n["locale"]
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ expectedCount, purpose: VERIFICATION.EMAIL_PURPOSE.VERIFY_EMAIL, recipient, request })

  expect(email.subject).toBe(verificationSubject(locale))
  expect(email.html).toContain(`lang="${locale}"`)

  const verificationUrl = linkTo({ html: email.html, path: ROUTES.AUTH.VERIFY_EMAIL })
  expect(verificationUrl.searchParams.get("token")).toMatch(JSON_WEB_TOKEN)
  expect(email.idempotencyKey).toMatch(new RegExp(`^${VERIFICATION.EMAIL_PURPOSE.VERIFY_EMAIL}/[0-9a-f]{64}$`, "u"))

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
}): Promise<zod.infer<typeof e2eZodSchemas.sentEmails>[number]> => {
  await expect
    .poll(async () => {
      const emails = await emailsFor({ purpose, recipient, request })

      return emails.length
    })
    .toBe(expectedCount)

  const emails = await emailsFor({ purpose, recipient, request })

  const email = emails.at(-1)
  assert.ok(email, `No ${purpose} email was sent to ${recipient}`)

  expect(email.to).toStrictEqual([recipient])

  return email
}

export const linkTo = ({ html, path }: { readonly html: string; readonly path: string }): URL => {
  const link = [...html.matchAll(/href="(?<href>[^"]+)"/gu)]
    .map(({ groups }) => new URL(groups?.["href"]?.replaceAll("&amp;", "&") ?? ""))
    .find(({ pathname }) => pathname.includes(path))
  assert.ok(link, `The email has no link to ${path}`)

  return link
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
  const email = await latestEmail({ expectedCount, purpose: VERIFICATION.EMAIL_PURPOSE.REPEATED_SIGN_UP, recipient, request })

  expect(email.subject).toBe(subjectOf({ locale: I18N.DEFAULT_LOCALE, namespace: NAMESPACES.EMAILS.REPEATED_SIGN_UP_EMAIL }))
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
  const email = await latestEmail({ expectedCount, purpose: ACCOUNT.EMAIL_PURPOSE.EXISTING_ACCOUNT, recipient, request })

  expect(email.subject).toBe(`You already have a ${APP_NAME} account`)
  expect(email.html).toContain('lang="en-US"')
  expect(email.html).not.toContain(ROUTES.AUTH.VERIFY_EMAIL)

  return {
    resetPasswordUrl: linkTo({ html: email.html, path: ROUTES.AUTH.FORGOT_PASSWORD }),
    signInUrl: linkTo({ html: email.html, path: ROUTES.AUTH.SIGN_IN }),
  }
}

export const expectResetPasswordEmail = async ({
  expectedCount = 1,
  recipient,
  request,
}: {
  readonly expectedCount?: number
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ expectedCount, purpose: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD, recipient, request })

  expect(email.subject).toBe("Reset your password")

  return linkTo({ html: email.html, path: ROUTES.AUTH.RESET_PASSWORD })
}

export const expectPasswordChangedEmail = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<void> => {
  const email = await latestEmail({ expectedCount: 1, purpose: ACCOUNT.EMAIL_PURPOSE.PASSWORD_CHANGED, recipient, request })

  expect(email.subject).toBe(`Your ${APP_NAME} password was changed`)
  expect(email.html).toContain(ROUTES.AUTH.FORGOT_PASSWORD)
}

export const expectChangeEmailConfirmation = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ expectedCount: 1, purpose: ACCOUNT.EMAIL_PURPOSE.CHANGE_EMAIL_CONFIRMATION, recipient, request })

  expect(email.subject).toBe("Confirm your new email address")

  return linkTo({ html: email.html, path: ROUTES.API.AUTH.VERIFY_EMAIL })
}

export const expectDeleteAccountEmail = async ({
  recipient,
  request,
}: {
  readonly recipient: string
  readonly request: APIRequestContext
}): Promise<URL> => {
  const email = await latestEmail({ expectedCount: 1, purpose: USER.EMAIL_PURPOSE.DELETE_ACCOUNT, recipient, request })

  expect(email.subject).toBe("Confirm that you want to delete your account")

  return linkTo({ html: email.html, path: ROUTES.APP.SETTINGS.DELETE_ACCOUNT })
}
