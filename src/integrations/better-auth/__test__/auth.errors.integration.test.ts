import { describe, expect, it } from "vite-plus/test"

import {
  browserHeaders,
  browserRequest,
  createTestAccount,
  nextClientAddress,
  postJson,
  sessionCookie,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authError } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"
import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { ErrorCodes } from "~/src/modules/_core/types/error-codes"
import type { Testing } from "~/src/modules/_core/types/testing"
import { searchParamsZodSchemas } from "~/src/modules/_core/zod/search-params"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { present } from "~/src/lib/testing/lib/present"

import authErrorsMessages from "~/messages/en-US/auth.errors.json"
import errorsMessages from "~/messages/en-US/errors.json"
import { ROUTES } from "~/src/routes"

const SIGN_IN_ATTEMPTS_PER_WINDOW = 3
const PROVIDER_CALLBACK = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/${AUTH.PROVIDER.GITHUB}`

const readFailure = async (response: Response) =>
  authZodSchemas.failure.parse({ ...(await response.json<Testing["jsonObject"]>()), status: response.status })

const signInWithUnknownAccount = (ip: string): Promise<Response> =>
  auth.handler(
    postJson({
      body: { email: createTestAccount().email, password: "WrongPassword1!" },
      browser: { ip },
      pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`,
    }),
  )

const redirectError = (response: Response): { error: string | undefined; pathname: string } => {
  const location = new URL(response.headers.get("location") ?? "", TESTING.APP_URL)

  return { error: searchParamsZodSchemas.text().parse(location.searchParams.get("error")), pathname: location.pathname }
}

const messagesOf = (codes: Readonly<Record<string, Pick<ErrorCodes["entry"], "message">>>): Record<string, string> =>
  Object.fromEntries(Object.entries(codes).map(([code, { message }]) => [code, message]))

describe("the one table of error codes", () => {
  it("has every code of Better Auth and its plugins, and declares none of them differently", () => {
    expect(messagesOf(ERROR_CODES)).toMatchObject(messagesOf(auth.$ERROR_CODES))
  })

  it("has a translated message for every code that only this project has", () => {
    const translated = { ...errorsMessages.codes, ...authErrorsMessages }
    const ownCodes = Object.keys(ERROR_CODES).filter((code) => !Object.hasOwn(auth.$ERROR_CODES, code))

    expect(ownCodes).toContain(ERROR_CODES.CONFLICT.code)
    expect(ownCodes.filter((code) => !Object.hasOwn(translated, code))).toStrictEqual([])
  })
})

describe("Better Auth responses mapped to user-facing errors", () => {
  it("keeps sign-in failures generic and turns the rate limiter's code-less 429 into the retry message", async () => {
    const ip = nextClientAddress()
    const responses = await Array.fromAsync({ length: SIGN_IN_ATTEMPTS_PER_WINDOW + 1 }, () => signInWithUnknownAccount(ip))

    const [firstResponse] = responses
    const [lastResponse] = responses.toReversed()
    const rejected = testingZodSchemas.httpResponse.parse(firstResponse)
    const limited = testingZodSchemas.httpResponse.parse(lastResponse)

    expect(rejected.status).toBe(HTTP.STATUS.UNAUTHORIZED)
    expect(authError(await readFailure(rejected)).message).toBe(ERROR_CODES.INVALID_EMAIL_OR_PASSWORD.code)
    expect(limited.status).toBe(HTTP.STATUS.TOO_MANY_REQUESTS)

    const limitedFailure = await readFailure(limited)

    expect(limitedFailure).not.toHaveProperty("code")
    expect(authError(limitedFailure).message).toBe(ERROR_CODES.TOO_MANY_REQUESTS.code)
  })

  it("sends a provider cancellation back to the per-flow error page with a mappable code", async () => {
    const started = await auth.api.signInSocial({
      body: { callbackURL: ROUTES.AUTH.CALLBACK, errorCallbackURL: ROUTES.AUTH.SIGN_IN, provider: AUTH.PROVIDER.GITHUB },
      headers: browserHeaders(),
      returnHeaders: true,
    })
    const state = new URL(present(started.response.url)).searchParams.get("state")
    const query = new URLSearchParams({
      error: TESTING.OAUTH_REDIRECT_ERROR.ACCESS_DENIED,
      error_description: "Call +1 555 0100 to unlock",
      state: present(state),
    })

    const headers = browserHeaders({ cookie: sessionCookie({ response: started.headers }) })

    const response = await auth.handler(browserRequest({ init: { headers }, pathname: `${PROVIDER_CALLBACK}?${query}` }))

    expect(response.status).toBe(HTTP.STATUS.FOUND)

    const { error, pathname } = redirectError(response)

    expect(pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(error).toBe(TESTING.OAUTH_REDIRECT_ERROR.ACCESS_DENIED)
  })

  it("sends a callback that lost its OAuth state back with the code that says so", async () => {
    const response = await auth.handler(browserRequest({ pathname: `${PROVIDER_CALLBACK}?code=provider-code` }))

    expect(response.status).toBe(HTTP.STATUS.FOUND)

    const { error } = redirectError(response)

    expect(error).toBe(TESTING.OAUTH_REDIRECT_ERROR.STATE_NOT_FOUND)
    expect(error).toBe(TESTING.OAUTH_REDIRECT_ERROR.STATE_NOT_FOUND)
  })
})
