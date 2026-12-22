import type { MutationOptions } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"
import * as zod from "zod"

import { present } from "~/src/platform/testing/lib/present"
import { executeMutation } from "~/src/platform/testing/lib/query"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { IP_ADDRESS_HEADER } from "~/src/modules/_core/constants/api"
import { changeEmailMutation } from "~/src/modules/account/use-cases/change-email"
import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"

import changeEmailMessages from "~/messages/pl-PL/emails.change-email-confirmation-email.json"
import resetPasswordMessages from "~/messages/pl-PL/emails.reset-password-email.json"
import verifyEmailMessages from "~/messages/pl-PL/emails.verify-email.json"
import { ROUTES } from "~/src/routes"

const ORIGIN = "http://127.0.0.1:3000"
const { host: HOST } = new URL(ORIGIN)
const PASSWORD = "LocalePassword1!"
const OTHER_TAB_COOKIE = `${I18N.COOKIE_NAME}=de-DE`

const request = ({ cookie = OTHER_TAB_COOKIE, url, ...init }: RequestInit & { readonly cookie?: string; readonly url: string }) =>
  new Request(url, {
    ...init,
    headers: { [IP_ADDRESS_HEADER]: "203.0.113.10", "content-type": "application/json", cookie, host: HOST, origin: ORIGIN },
  })

const createUser = async ({ emailVerified }: { emailVerified: boolean }): Promise<string> => {
  const context = await auth.$context
  const email = `locale-${crypto.randomUUID()}@example.test`
  const created = await context.internalAdapter.createUser({ email, emailVerified, name: "Ada Lovelace" }, { method: "email" })
  await context.internalAdapter.linkAccount({
    accountId: created.id,
    password: await context.password.hash(PASSWORD),
    providerId: AUTH_PROVIDER.CREDENTIAL,
    userId: created.id,
  })

  return email
}

const callServerFunction = async <TData, TVariables>({
  cookie = OTHER_TAB_COOKIE,
  data,
  mutation,
}: {
  readonly cookie?: string
  readonly data: TVariables
  readonly mutation: MutationOptions<TData, Error, TVariables>
}) => {
  vi.mocked(getRequest).mockReturnValue(request({ cookie, method: "POST", url: `${ORIGIN}/_serverFn/auth` }))
  await executeMutation({ options: mutation, variables: data })
  await flushWaitUntil()
}

afterEach(() => {
  vi.restoreAllMocks()
})

describe("auth emails follow the page the flow started on, not the locale cookie", () => {
  it("writes the password reset email in the locale of the forgot-password page", async () => {
    const email = await createUser({ emailVerified: true })

    await callServerFunction({ data: { email, redirectTo: `/pl-PL${ROUTES.AUTH.RESET_PASSWORD}` }, mutation: requestPasswordResetMutation })

    expect(getSentEmails(email)).toStrictEqual([expect.objectContaining({ subject: resetPasswordMessages.subject, to: [email] })])
  })

  it("writes the resent verification email in the locale of the verify-email page", async () => {
    const email = await createUser({ emailVerified: false })

    await callServerFunction({ data: { callbackURL: `/pl-PL${ROUTES.AUTH.CALLBACK}`, email }, mutation: sendVerificationEmailMutation })

    expect(getSentEmails(email)).toStrictEqual([expect.objectContaining({ subject: verifyEmailMessages.subject, to: [email] })])

    const [verificationEmail] = getSentEmails(email)

    expect(verificationEmail?.html).toContain(`${ORIGIN}/pl-PL${ROUTES.AUTH.VERIFY_EMAIL}?token=`)
  })

  it("writes both change-email emails in the locale of the page the change started on, even after a link click", async () => {
    const email = await createUser({ emailVerified: true })
    const newEmail = `locale-${crypto.randomUUID()}@example.test`
    const signIn = await auth.handler(
      request({
        body: JSON.stringify({ email, password: PASSWORD }),
        method: "POST",
        url: `${ORIGIN}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`,
      }),
    )
    const session = signIn.headers
      .getSetCookie()
      .map((cookie) => cookie.split(";"))
      .map(([nameAndValue]) => nameAndValue)
      .join("; ")

    await callServerFunction({
      cookie: `${session}; ${OTHER_TAB_COOKIE}`,
      data: { callbackURL: `/pl-PL${ROUTES.APP.INDEX}`, newEmail },
      mutation: changeEmailMutation,
    })

    expect(getSentEmails(email)).toStrictEqual([expect.objectContaining({ subject: changeEmailMessages.subject, to: [email] })])

    const [confirmationEmail] = getSentEmails(email)
    const html = present(confirmationEmail?.html)
    const confirmUrl = zod
      .string()
      .parse(/href="(?<url>[^"]+\/verify-email\?[^"]+)"/u.exec(html)?.groups?.["url"])
      .replaceAll("&amp;", "&")
    const click = request({ url: confirmUrl })
    vi.mocked(getRequest).mockReturnValue(click)

    await auth.handler(click)
    await flushWaitUntil()

    expect(getSentEmails(newEmail)).toStrictEqual([expect.objectContaining({ subject: verifyEmailMessages.subject, to: [newEmail] })])
  })
})
