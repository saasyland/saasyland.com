import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { HTTP } from "~/src/modules/_core/constants/http"
import { LIVE_SITE } from "~/src/modules/_core/constants/live-site"
import { LIVE_SITE_CHECKS } from "~/src/modules/_core/constants/live-site-checks"
import { TESTING } from "~/src/modules/_core/constants/testing"
import type { Testing } from "~/src/modules/_core/types/testing"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { totalOf } from "~/src/lib/collections/total"
import { verifyDeployment } from "~/src/lib/deploy/deployment"
import { verifyAuth } from "~/src/lib/deploy/oauth-checks"
import { workingEntryScript, workingResponse } from "~/src/lib/testing/lib/live-site"
import { present } from "~/src/lib/testing/lib/present"

import { APP_DOMAIN, APP_PREVIEW_DOMAIN } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

type Provider = (typeof AUTH.OAUTH.PROVIDERS)[number]["id"]

type SignIn = () => Response

type Parameters = Readonly<Record<string, string>>

const ORIGIN = `https://${APP_DOMAIN}`

const PREVIEW_ORIGIN = `https://${APP_PREVIEW_DOMAIN}`

const EVERY_RETRY_MS = totalOf({ rows: LIVE_SITE.RETRY_DELAYS_MS, value: (delay) => delay })

const SIGN_IN_REQUEST = `POST ${ORIGIN}${AUTH.SOCIAL_SIGN_IN_PATH}`

const PLACEHOLDER = "[UPDATE]"

const FILE = `.env.${ENVIRONMENT.NAME.PRODUCTION}`

const GITHUB_VARIABLE = "AUTH_GITHUB_CLIENT_ID"

const GOOGLE_VARIABLE = "AUTH_GOOGLE_CLIENT_ID"

const GOOGLE_REFUSAL = `${GOOGLE_VARIABLE} in ${FILE} is not a Google OAuth client ID.`

const GITHUB_REFUSAL = `${GITHUB_VARIABLE} in ${FILE} is not a GitHub OAuth client ID.`

const callbackUrl = ({ origin = ORIGIN, provider }: { readonly origin?: string; readonly provider: Provider }): string =>
  `${origin}${ROUTES.API.AUTH.BASE}${ROUTES.API.AUTH.CALLBACK}/${provider}`

const AUTHORIZE_ENDPOINT = {
  [AUTH.PROVIDER.GITHUB]: "https://github.com/login/oauth/authorize",
  [AUTH.PROVIDER.GOOGLE]: "https://accounts.google.com/o/oauth2/v2/auth",
} as const satisfies Record<Provider, string>

const CLIENT_ID = {
  [AUTH.PROVIDER.GITHUB]: "Ov23liAbCdEfGhIjKlMn",
  [AUTH.PROVIDER.GOOGLE]: "123456789012-abcdefghijklmnopqrstuvwxyz012345.apps.googleusercontent.com",
} as const satisfies Record<Provider, string>

const CONFIGURED = {
  [GITHUB_VARIABLE]: CLIENT_ID[AUTH.PROVIDER.GITHUB],
  [GOOGLE_VARIABLE]: CLIENT_ID[AUTH.PROVIDER.GOOGLE],
}

const withoutTls = (endpoint: string): string => {
  const url = new URL(endpoint)
  url.protocol = "http:"

  return url.href
}

const CALLBACK = {
  [AUTH.PROVIDER.GITHUB]: callbackUrl({ provider: AUTH.PROVIDER.GITHUB }),
  [AUTH.PROVIDER.GOOGLE]: callbackUrl({ provider: AUTH.PROVIDER.GOOGLE }),
} as const satisfies Record<Provider, string>

const answer =
  ({ body, status = HTTP.STATUS.OK }: { readonly body: object; readonly status?: number }): SignIn =>
  () =>
    Response.json(body, { status })

const signInAt = ({ endpoint, parameters }: { readonly endpoint: string; readonly parameters: Parameters }): SignIn => {
  const url = new URL(endpoint)
  url.search = new URLSearchParams({ response_type: "code", state: "state", ...parameters }).toString()

  return answer({ body: { redirect: true, url: url.href } })
}

const providerSignIn = ({ parameters = {}, provider }: { readonly parameters?: Parameters; readonly provider: Provider }): SignIn =>
  signInAt({
    endpoint: AUTHORIZE_ENDPOINT[provider],
    parameters: { client_id: CLIENT_ID[provider], redirect_uri: CALLBACK[provider], ...parameters },
  })

const WORKING_SIGN_INS: Readonly<Record<Provider, SignIn>> = {
  [AUTH.PROVIDER.GITHUB]: providerSignIn({ provider: AUTH.PROVIDER.GITHUB }),
  [AUTH.PROVIDER.GOOGLE]: providerSignIn({ provider: AUTH.PROVIDER.GOOGLE }),
}

const PAGES: Readonly<Record<string, () => Response>> = {
  ...Object.fromEntries(LIVE_SITE_CHECKS.map((check) => [check.path, () => workingResponse(check)])),
  [TESTING.ENTRY_SCRIPT_PATH]: workingEntryScript,
}

const fetchMock = vi.fn<(input: URL, init: RequestInit) => Promise<Response>>()

const serve = (signIns: Partial<Record<Provider, SignIn>> = {}): void => {
  const answers = { ...WORKING_SIGN_INS, ...signIns }
  fetchMock.mockImplementation(async (url, init) => {
    if (url.pathname === AUTH.SOCIAL_SIGN_IN_PATH) {
      const { provider } = testingZodSchemas.signInRequest.parse(await new Request(url, init).json())

      return answers[provider]()
    }

    const page = present(PAGES[url.pathname])

    return page()
  })
}

const signInRequests = (): Request[] =>
  fetchMock.mock.calls.filter(([url]) => url.pathname === AUTH.SOCIAL_SIGN_IN_PATH).map(([url, init]) => new Request(url, init))

const expectRefusal = async (...problems: readonly string[]): Promise<void> => {
  const refusal = new Error([`The production Worker at ${ORIGIN} is deployed but does not answer as expected:`, ...problems].join("\n"))

  await Promise.all([
    expect(verifyDeployment({ environment: ENVIRONMENT.NAME.PRODUCTION })).rejects.toThrow(refusal),
    vi.advanceTimersByTimeAsync(EVERY_RETRY_MS),
  ])
}

beforeEach(() => {
  fetchMock.mockReset()
  vi.stubGlobal("fetch", fetchMock)
})

describe("the live sign-in check on a site whose providers are configured", () => {
  it("starts the sign-in with every provider of the sign-in page as the browser does, from the site's own origin", async () => {
    serve()

    const report = await verifyDeployment({ environment: ENVIRONMENT.NAME.PRODUCTION })

    for (const { name } of AUTH.OAUTH.PROVIDERS) {
      expect(report).toContain(`${AUTH.SOCIAL_SIGN_IN_PATH} (${name} sign-in)`)
    }

    const requests = signInRequests()
    const bodies = await Promise.all(requests.map((request) => request.json<Testing["jsonObject"]>()))

    expect(bodies).toStrictEqual(
      AUTH.OAUTH.PROVIDERS.map(({ id }) => ({ callbackURL: ROUTES.AUTH.CALLBACK, errorCallbackURL: ROUTES.AUTH.SIGN_IN, provider: id })),
    )
    expect(
      requests.map(({ headers, method }) => ({ contentType: headers.get("content-type"), method, origin: headers.get("origin") })),
    ).toStrictEqual(AUTH.OAUTH.PROVIDERS.map(() => ({ contentType: HTTP.CONTENT_TYPE.JSON, method: HTTP.METHOD.POST, origin: ORIGIN })))
  })

  it.each([
    ["an OAuth app's current client ID", CLIENT_ID[AUTH.PROVIDER.GITHUB]],
    ["an OAuth app's older client ID of 20 hex digits", "0123456789abcdef0123"],
    ["a GitHub App's current client ID", "Iv23liAbCdEfGhIjKlMn"],
    ["a GitHub App's older client ID", "Iv1.0123456789abcdef"],
  ])("accepts %s for GitHub", async (_kind, clientId) => {
    serve({ [AUTH.PROVIDER.GITHUB]: providerSignIn({ parameters: { client_id: clientId }, provider: AUTH.PROVIDER.GITHUB }) })

    await expect(verifyDeployment({ environment: ENVIRONMENT.NAME.PRODUCTION })).resolves.toContain("as expected")
  })
})

describe("the live sign-in check on a site whose providers are misconfigured", () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })

  it("refuses a placeholder client_id, naming the provider without printing the value", async () => {
    serve({ [AUTH.PROVIDER.GOOGLE]: providerSignIn({ parameters: { client_id: PLACEHOLDER }, provider: AUTH.PROVIDER.GOOGLE }) })

    await expectRefusal(`${SIGN_IN_REQUEST} (Google sign-in): client_id is not a Google OAuth client ID.`)
  })

  it.each([
    [AUTH.PROVIDER.GITHUB, "GitHub", CLIENT_ID[AUTH.PROVIDER.GOOGLE]],
    [AUTH.PROVIDER.GITHUB, "GitHub", `${CLIENT_ID[AUTH.PROVIDER.GITHUB]}0`],
    [AUTH.PROVIDER.GOOGLE, "Google", CLIENT_ID[AUTH.PROVIDER.GITHUB]],
    [AUTH.PROVIDER.GOOGLE, "Google", ""],
  ] as const)("refuses a %s sign-in whose client_id belongs to no %s OAuth client", async (provider, name, clientId) => {
    serve({ [provider]: providerSignIn({ parameters: { client_id: clientId }, provider }) })

    await expectRefusal(`${SIGN_IN_REQUEST} (${name} sign-in): client_id is not a ${name} OAuth client ID.`)
  })

  it("refuses an authorize URL without a client_id", async () => {
    serve({
      [AUTH.PROVIDER.GITHUB]: signInAt({
        endpoint: AUTHORIZE_ENDPOINT[AUTH.PROVIDER.GITHUB],
        parameters: { redirect_uri: CALLBACK[AUTH.PROVIDER.GITHUB] },
      }),
    })

    await expectRefusal(`${SIGN_IN_REQUEST} (GitHub sign-in): client_id is not a GitHub OAuth client ID.`)
  })

  it.each([
    ["another host", "https://github.example.com/login/oauth/authorize"],
    ["the provider's host without TLS", withoutTls(AUTHORIZE_ENDPOINT[AUTH.PROVIDER.GITHUB])],
  ])("refuses an authorize URL on %s", async (_target, endpoint) => {
    serve({
      [AUTH.PROVIDER.GITHUB]: signInAt({
        endpoint,
        parameters: {
          client_id: CLIENT_ID[AUTH.PROVIDER.GITHUB],
          redirect_uri: CALLBACK[AUTH.PROVIDER.GITHUB],
        },
      }),
    })

    await expectRefusal(`${SIGN_IN_REQUEST} (GitHub sign-in): the authorize URL is not on https://github.com.`)
  })

  it.each([
    ["another deployment's callback", callbackUrl({ origin: PREVIEW_ORIGIN, provider: AUTH.PROVIDER.GOOGLE })],
    ["another provider's callback", CALLBACK[AUTH.PROVIDER.GITHUB]],
  ])("refuses a redirect_uri that returns to %s", async (_target, redirectUri) => {
    serve({ [AUTH.PROVIDER.GOOGLE]: providerSignIn({ parameters: { redirect_uri: redirectUri }, provider: AUTH.PROVIDER.GOOGLE }) })

    await expectRefusal(`${SIGN_IN_REQUEST} (Google sign-in): redirect_uri is not ${CALLBACK[AUTH.PROVIDER.GOOGLE]}.`)
  })

  it("lists every problem of a sign-in, and of each provider that has one", async () => {
    serve({
      [AUTH.PROVIDER.GITHUB]: signInAt({
        endpoint: AUTHORIZE_ENDPOINT[AUTH.PROVIDER.GOOGLE],
        parameters: {
          client_id: PLACEHOLDER,
          redirect_uri: CALLBACK[AUTH.PROVIDER.GOOGLE],
        },
      }),
      [AUTH.PROVIDER.GOOGLE]: providerSignIn({ parameters: { client_id: PLACEHOLDER }, provider: AUTH.PROVIDER.GOOGLE }),
    })

    await expectRefusal(
      `${SIGN_IN_REQUEST} (GitHub sign-in): the authorize URL is not on https://github.com.`,
      `${SIGN_IN_REQUEST} (GitHub sign-in): client_id is not a GitHub OAuth client ID.`,
      `${SIGN_IN_REQUEST} (GitHub sign-in): redirect_uri is not ${CALLBACK[AUTH.PROVIDER.GITHUB]}.`,
      `${SIGN_IN_REQUEST} (Google sign-in): client_id is not a Google OAuth client ID.`,
    )
  })

  it("refuses a sign-in endpoint that fails, naming the provider and asking it again before giving up", async () => {
    serve({ [AUTH.PROVIDER.GOOGLE]: answer({ body: {}, status: HTTP.STATUS.NOT_FOUND }) })

    await expectRefusal(
      `${SIGN_IN_REQUEST} (Google sign-in) answered ${HTTP.STATUS.NOT_FOUND} ${HTTP.CONTENT_TYPE.JSON} instead of ${HTTP.STATUS.OK} ${HTTP.CONTENT_TYPE.JSON}.`,
    )

    expect(signInRequests()).toHaveLength(AUTH.OAUTH.PROVIDERS.length + LIVE_SITE.RETRY_DELAYS_MS.length)
  })

  it("refuses a sign-in that answers without an authorize URL", async () => {
    serve({ [AUTH.PROVIDER.GITHUB]: answer({ body: { redirect: false } }) })

    await expectRefusal(`${SIGN_IN_REQUEST} (GitHub sign-in): the answer carries no authorize URL.`)
  })
})

describe("verifyAuth on an environment file whose OAuth clients are configured", () => {
  it("names each client ID it checked and its provider, without printing the values", () => {
    const report = verifyAuth({ file: FILE, values: CONFIGURED })

    expect(report).toBe(
      [`${GITHUB_VARIABLE} in ${FILE} is a GitHub OAuth client ID.`, `${GOOGLE_VARIABLE} in ${FILE} is a Google OAuth client ID.`].join(
        "\n",
      ),
    )
    expect(report).not.toContain(CLIENT_ID[AUTH.PROVIDER.GOOGLE])
    expect(report).not.toContain(CLIENT_ID[AUTH.PROVIDER.GITHUB])
  })

  it.each([
    ["an OAuth app's older client ID of 20 hex digits", "0123456789abcdef0123"],
    ["a GitHub App's current client ID", "Iv23liAbCdEfGhIjKlMn"],
    ["a GitHub App's older client ID", "Iv1.0123456789abcdef"],
  ])("accepts %s for GitHub", (_kind, clientId) => {
    expect(verifyAuth({ file: FILE, values: { ...CONFIGURED, [GITHUB_VARIABLE]: clientId } })).toContain(
      `${GITHUB_VARIABLE} in ${FILE} is a GitHub OAuth client ID.`,
    )
  })
})

describe("verifyAuth on an environment file whose OAuth clients are not configured", () => {
  it("refuses the placeholder that reached production, naming the variable and the file without printing the value", () => {
    const verifying = (): string => verifyAuth({ file: FILE, values: { ...CONFIGURED, [GOOGLE_VARIABLE]: PLACEHOLDER } })

    expect(verifying).toThrow(new Error(GOOGLE_REFUSAL))
    expect(verifying).not.toThrow(PLACEHOLDER)
  })

  it.each([
    ["a GitHub client ID", CLIENT_ID[AUTH.PROVIDER.GITHUB]],
    ["a client ID with surrounding spaces", ` ${CLIENT_ID[AUTH.PROVIDER.GOOGLE]} `],
    ["an empty value", ""],
  ])("refuses %s for Google", (_kind, clientId) => {
    expect(() => verifyAuth({ file: FILE, values: { ...CONFIGURED, [GOOGLE_VARIABLE]: clientId } })).toThrow(new Error(GOOGLE_REFUSAL))
  })

  it.each([
    ["a Google client ID", CLIENT_ID[AUTH.PROVIDER.GOOGLE]],
    ["a client ID one character too long", `${CLIENT_ID[AUTH.PROVIDER.GITHUB]}0`],
  ])("refuses %s for GitHub", (_kind, clientId) => {
    expect(() => verifyAuth({ file: FILE, values: { ...CONFIGURED, [GITHUB_VARIABLE]: clientId } })).toThrow(new Error(GITHUB_REFUSAL))
  })

  it("refuses a file without the client IDs, one line per provider", () => {
    expect(() => verifyAuth({ file: FILE, values: {} })).toThrow(new Error([GITHUB_REFUSAL, GOOGLE_REFUSAL].join("\n")))
  })
})
