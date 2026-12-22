import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { present } from "~/src/platform/testing/lib/present"
import { TEST_APP_URL } from "~/src/platform/testing/lib/test-request"

import {
  browserHeaders,
  browserRequest,
  createTestAccount,
  nextClientAddress,
  postJson,
  sessionCookie,
} from "~/src/integrations/better-auth/__test__/fixtures/auth.harness"
import { AUTH_PROVIDER } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey, authErrorKeyFromSearch } from "~/src/integrations/better-auth/auth.errors"
import { auth } from "~/src/integrations/better-auth/auth.server"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { searchText } from "~/src/lib/search-params"

import { ROUTES } from "~/src/routes"

const SIGN_IN_ATTEMPTS_PER_WINDOW = 3
const PROVIDER_CALLBACK = `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/${AUTH_PROVIDER.GITHUB}`

const readClientError = async (response: Response): Promise<Record<string, unknown>> => ({
  ...(await response.json<Record<string, unknown>>()),
  status: response.status,
  statusText: response.statusText,
})

const signInWithUnknownAccount = (ip: string): Promise<Response> =>
  auth.handler(
    postJson({
      body: { email: createTestAccount().email, password: "WrongPassword1!" },
      browser: { ip },
      pathname: `${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.SIGN_IN_EMAIL}`,
    }),
  )

const redirectError = (response: Response): { error: string | undefined; pathname: string } => {
  const location = new URL(response.headers.get("location") ?? "", TEST_APP_URL)

  return { error: searchText().parse(location.searchParams.get("error")), pathname: location.pathname }
}

describe("Better Auth responses mapped to user-facing errors", () => {
  it("keeps sign-in failures generic and turns the rate limiter's code-less 429 into the retry message", async () => {
    const ip = nextClientAddress()
    const responses = []
    for (let attempt = 0; attempt <= SIGN_IN_ATTEMPTS_PER_WINDOW; attempt++) {
      responses.push(await signInWithUnknownAccount(ip))
    }

    const [firstResponse] = responses
    const [lastResponse] = responses.toReversed()
    const rejected = zod.instanceof(Response).parse(firstResponse)
    const limited = zod.instanceof(Response).parse(lastResponse)

    expect(rejected.status).toBe(HTTP_STATUS.UNAUTHORIZED)
    expect(authErrorKey(await readClientError(rejected))).toBe("invalidEmailOrPassword")
    expect(limited.status).toBe(HTTP_STATUS.TOO_MANY_REQUESTS)

    const limitedError = await readClientError(limited)

    expect(limitedError).not.toHaveProperty("code")
    expect(authErrorKey(limitedError)).toBe("tooManyRequests")
  })

  it("sends a provider cancellation back to the per-flow error page with a mappable code", async () => {
    const started = await auth.api.signInSocial({
      body: { callbackURL: ROUTES.AUTH.CALLBACK, errorCallbackURL: ROUTES.AUTH.SIGN_IN, provider: AUTH_PROVIDER.GITHUB },
      headers: browserHeaders(),
      returnHeaders: true,
    })
    const state = new URL(present(started.response.url)).searchParams.get("state")
    const query = new URLSearchParams({ error: "access_denied", error_description: "Call +1 555 0100 to unlock", state: present(state) })

    const headers = browserHeaders({ cookie: sessionCookie({ response: started.headers }) })

    const response = await auth.handler(browserRequest({ init: { headers }, pathname: `${PROVIDER_CALLBACK}?${query}` }))

    expect(response.status).toBe(HTTP_STATUS.FOUND)

    const { error, pathname } = redirectError(response)

    expect(pathname).toBe(ROUTES.AUTH.SIGN_IN)
    expect(authErrorKeyFromSearch(error)).toBe("signInCancelled")
  })

  it("maps a callback that lost its OAuth state to the social sign-in failure", async () => {
    const response = await auth.handler(browserRequest({ pathname: `${PROVIDER_CALLBACK}?code=provider-code` }))

    expect(response.status).toBe(HTTP_STATUS.FOUND)

    const { error } = redirectError(response)

    expect(error).toBe("state_not_found")
    expect(authErrorKeyFromSearch(error)).toBe("socialSignInFailed")
  })
})
