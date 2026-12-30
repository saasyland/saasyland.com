import type { MutationOptions } from "@tanstack/react-query"
import { getRequest } from "@tanstack/react-start/server"
import { describe, expect, it, vi } from "vite-plus/test"

import { browserHeaders, createTestAccount, signUp, signUpAndVerify } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"

import { TESTING } from "~/src/modules/_core/constants/testing"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import type { User } from "~/src/modules/user/user.types"
import { requestPasswordResetMutation } from "~/src/modules/verification/use-cases/request-password-reset"
import { sendVerificationEmailMutation } from "~/src/modules/verification/use-cases/send-verification-email"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

import { executeMutation } from "~/src/lib/testing/lib/query"
import { flushWaitUntil } from "~/src/lib/testing/mocks/cloudflare"
import { getSentEmails } from "~/src/lib/testing/mocks/resend"

import { ROUTES } from "~/src/routes"

const REQUESTS_PAST_THE_CAP = RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max + 1

const ask = async <TData, TVariables>({
  mutation,
  variables,
}: {
  readonly mutation: MutationOptions<TData, Error, TVariables>
  readonly variables: TVariables
}): Promise<TData> => {
  vi.mocked(getRequest).mockReturnValue(new Request(`${TESTING.APP_URL}/_serverFn`, { headers: browserHeaders(), method: "POST" }))
  const answer = await executeMutation({ options: mutation, variables })
  await flushWaitUntil()

  return answer
}

const answersFor = async <TData, TVariables>({
  email,
  mutation,
  variables,
}: {
  readonly email: User["select"]["email"]
  readonly mutation: MutationOptions<TData, Error, TVariables>
  readonly variables: (email: string) => TVariables
}): Promise<TData[]> => {
  const answers = await Array.fromAsync({ length: REQUESTS_PAST_THE_CAP }, () => ask({ mutation, variables: variables(email) }))

  return answers
}

const emailsOf = ({ purpose, recipient }: { readonly purpose: string; readonly recipient: string }): number =>
  getSentEmails(recipient).filter(({ idempotencyKey }) => idempotencyKey?.startsWith(`${purpose}/`) === true).length

describe("a reset or verification request answers an existing address as it answers an unknown one", () => {
  it("gives every password reset request the same answer, before and after the address has had its emails for the hour", async () => {
    const { account } = await signUpAndVerify()
    const unregistered = createTestAccount().email
    const request = {
      mutation: requestPasswordResetMutation,
      variables: (email: string) => ({ email, redirectTo: ROUTES.AUTH.RESET_PASSWORD }),
    }

    const existing = await answersFor({ ...request, email: account.email })

    expect(existing).toStrictEqual(await answersFor({ ...request, email: unregistered }))
    expect(existing).toStrictEqual(Array.from({ length: REQUESTS_PAST_THE_CAP }, () => ({ sent: true })))
    expect(emailsOf({ purpose: VERIFICATION.EMAIL_PURPOSE.RESET_PASSWORD, recipient: account.email })).toBe(
      RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max,
    )
    expect(getSentEmails(unregistered)).toStrictEqual([])
  })

  it("gives every verification request the same answer, before and after an unconfirmed address has had its emails for the hour", async () => {
    const account = await signUp()
    const unregistered = createTestAccount().email
    const request = {
      mutation: sendVerificationEmailMutation,
      variables: (email: string) => ({ callbackURL: ROUTES.AUTH.CALLBACK, email }),
    }

    // Better Auth answers after 500 ms: https://github.com/better-auth/better-auth/blob/main/packages/better-auth/src/api/routes/email-verification.ts
    vi.useFakeTimers({ toFake: ["setTimeout"] })
    vi.setTimerTickMode("nextTimerAsync")

    const existing = await answersFor({ ...request, email: account.email })

    expect(existing).toStrictEqual(await answersFor({ ...request, email: unregistered }))
    expect(existing).toStrictEqual(Array.from({ length: REQUESTS_PAST_THE_CAP }, () => ({ sent: true })))
    expect(emailsOf({ purpose: VERIFICATION.EMAIL_PURPOSE.VERIFY_EMAIL, recipient: account.email })).toBe(
      RATE_LIMIT.LIMITS.RECIPIENT_EMAILS.max,
    )
    expect(getSentEmails(unregistered)).toStrictEqual([])
  })
})
