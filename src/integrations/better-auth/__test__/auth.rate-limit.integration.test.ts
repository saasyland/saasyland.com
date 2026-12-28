import { describe, expect, it } from "vite-plus/test"

import { nextClientAddress, postJson, signUp, verifyEmail } from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP } from "~/src/modules/_core/constants/http"
import { RATE_LIMIT } from "~/src/modules/rate-limit/rate-limit.constants"
import type { User } from "~/src/modules/user/user.types"

import { ROUTES } from "~/src/routes"

const SIGN_IN_ATTEMPTS_PER_WINDOW = 3

const signInWithWrongPassword = async ({
  email,
  ip,
}: {
  readonly email: User["select"]["email"]
  readonly ip: string
}): Promise<number> => {
  const response = await auth.handler(
    postJson({
      body: { email, password: "WrongPassword1!" },
      browser: { ip },
      pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`,
    }),
  )

  return response.status
}

const askToDeleteAccount = async (ip: string): Promise<number> => {
  const response = await auth.handler(
    postJson({ body: {}, browser: { ip }, pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.DELETE_USER}` }),
  )

  return response.status
}

describe("auth rate limiting", () => {
  it("answers 429 once one address has failed to sign in three times within the window, and only for that address", async () => {
    const account = await signUp()
    await verifyEmail({ recipient: account.email })
    const attacker = nextClientAddress()

    const attempts = await Array.fromAsync({ length: SIGN_IN_ATTEMPTS_PER_WINDOW + 1 }, () =>
      signInWithWrongPassword({ email: account.email, ip: attacker }),
    )

    const fromAnotherAddress = await signInWithWrongPassword({ email: account.email, ip: nextClientAddress() })

    expect(attempts).toStrictEqual([
      ...Array.from({ length: SIGN_IN_ATTEMPTS_PER_WINDOW }, () => HTTP.STATUS.UNAUTHORIZED),
      HTTP.STATUS.TOO_MANY_REQUESTS,
    ])
    expect(fromAnotherAddress).toBe(HTTP.STATUS.UNAUTHORIZED)
  })

  it("answers 429 once one address has asked for the account deletion email as often as the limit allows, and only for that address", async () => {
    const address = nextClientAddress()

    const attempts = await Array.fromAsync({ length: RATE_LIMIT.LIMITS.SENSITIVE.max + 1 }, () => askToDeleteAccount(address))

    expect(attempts).toStrictEqual([
      ...Array.from({ length: RATE_LIMIT.LIMITS.SENSITIVE.max }, () => HTTP.STATUS.UNAUTHORIZED),
      HTTP.STATUS.TOO_MANY_REQUESTS,
    ])
    await expect(askToDeleteAccount(nextClientAddress())).resolves.toBe(HTTP.STATUS.UNAUTHORIZED)
  })
})
