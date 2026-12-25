import type { MutationOptions } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { executeMutation } from "~/src/platform/testing/lib/query"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"
import { flushWaitUntil } from "~/src/platform/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/platform/testing/mocks/resend"

import { browserHeaders, createTestAccount, signUp, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"

import { RATE_LIMITS } from "~/src/modules/rate-limit/rate-limit.constants"
import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"
import { VERIFICATION_EMAIL_PURPOSE } from "~/src/modules/verification/verification.constants"

import { ROUTES } from "~/src/routes"

const REQUESTS_PAST_THE_CAP = RATE_LIMITS.RECIPIENT_EMAILS.max + 1

const ask = async <TData, TVariables>({
  mutation,
  variables,
}: {
  readonly mutation: MutationOptions<TData, Error, TVariables>
  readonly variables: TVariables
}): Promise<TData> => {
  vi.mocked(getRequest).mockReturnValue(new Request(`${TEST_APP_URL}/_serverFn`, { headers: browserHeaders(), method: "POST" }))
  const answer = await executeMutation({ options: mutation, variables })
  await flushWaitUntil()

  return answer
}

const answersFor = async <TData, TVariables>({
  email,
  mutation,
  variables,
}: {
  readonly email: string
  readonly mutation: MutationOptions<TData, Error, TVariables>
  readonly variables: (email: string) => TVariables
}): Promise<TData[]> => {
  const answers: TData[] = []
  for (let request = 0; request < REQUESTS_PAST_THE_CAP; request++) {
    answers.push(await ask({ mutation, variables: variables(email) }))
  }

  return answers
}

const emailsOf = ({ purpose, recipient }: { readonly purpose: string; readonly recipient: string }): number =>
  getSentEmails(recipient).filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`) === true).length

describe("a reset or verification request answers an existing address as it answers an unknown one", () => {
  it("gives every password reset request the same answer, before and after the address has had its emails for the hour", async () => {
    const { account } = await signUpAndVerify()
    const unknown = createTestAccount().email
    const request = {
      mutation: requestPasswordResetMutation,
      variables: (email: string) => ({ email, redirectTo: ROUTES.AUTH.RESET_PASSWORD }),
    }

    const existing = await answersFor({ ...request, email: account.email })

    expect(existing).toStrictEqual(await answersFor({ ...request, email: unknown }))
    expect(existing).toStrictEqual(Array.from({ length: REQUESTS_PAST_THE_CAP }, () => ({ sent: true })))
    expect(emailsOf({ purpose: VERIFICATION_EMAIL_PURPOSE.RESET_PASSWORD, recipient: account.email })).toBe(
      RATE_LIMITS.RECIPIENT_EMAILS.max,
    )
    expect(getSentEmails(unknown)).toStrictEqual([])
  })

  it("gives every verification request the same answer, before and after an unconfirmed address has had its emails for the hour", async () => {
    const account = await signUp()
    const unknown = createTestAccount().email
    const request = {
      mutation: sendVerificationEmailMutation,
      variables: (email: string) => ({ callbackURL: ROUTES.AUTH.CALLBACK, email }),
    }

    const existing = await answersFor({ ...request, email: account.email })

    expect(existing).toStrictEqual(await answersFor({ ...request, email: unknown }))
    expect(existing).toStrictEqual(Array.from({ length: REQUESTS_PAST_THE_CAP }, () => ({ sent: true })))
    expect(emailsOf({ purpose: VERIFICATION_EMAIL_PURPOSE.VERIFY_EMAIL, recipient: account.email })).toBe(RATE_LIMITS.RECIPIENT_EMAILS.max)
    expect(getSentEmails(unknown)).toStrictEqual([])
  })
})
