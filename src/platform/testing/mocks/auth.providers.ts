import { env } from "cloudflare:workers"

import * as zod from "zod"

import { refuse } from "~/src/platform/testing/mocks/provider-response"
import type { ProviderDouble } from "~/src/platform/testing/mocks/providers"

import { HTTP_METHOD, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { BREACHED_SHA1 } from "~/e2e/data/accounts"
import { githubTestIdentity } from "~/e2e/data/github"
import { GOOGLE_CALLBACK_PATH, type GoogleGrant, googleTestGrant } from "~/e2e/data/google"
import { APP_GITHUB_OWNER, APP_GITHUB_REPO } from "~/src/presentation/branding"

const RANGE_PATH = /^\/range\/(?<prefix>[\dA-F]{5})$/u
const HASH_PREFIX_LENGTH = 5
const BREACH_COUNT = 9_545_824
const PADDING_LINE = `${"0".repeat(35)}:0`
const LINE_BREAK = "\r\n"
const BREACHED_RANGE_LINE = `${BREACHED_SHA1.slice(HASH_PREFIX_LENGTH)}:${String(BREACH_COUNT)}`

const refuseRequest = ({ request, status }: { readonly request: Request; readonly status: number }): Response => {
  const reason = `The test double does not serve ${request.method} ${request.url}`

  return refuse({ body: { message: reason }, reason, status })
}

export const haveIBeenPwnedApi = {
  origin: "https://api.pwnedpasswords.com",

  respond: (request: Request) => {
    const prefix = RANGE_PATH.exec(new URL(request.url).pathname)?.groups?.["prefix"] ?? ""
    if (request.method === HTTP_METHOD.GET && prefix.length > 0) {
      const lines = BREACHED_SHA1.startsWith(prefix) ? [BREACHED_RANGE_LINE] : []

      return Promise.resolve(new Response([...lines, PADDING_LINE].join(LINE_BREAK)))
    }

    return Promise.resolve(refuseRequest({ request, status: HTTP_STATUS.NOT_FOUND }))
  },
} satisfies ProviderDouble

const GITHUB_TOKEN_PATH = "/login/oauth/access_token"
const GITHUB_SCOPES = "read:user,user:email"
const BEARER_PREFIX = "Bearer "
const REPOSITORY_PATH = `/repos/${APP_GITHUB_OWNER}/${APP_GITHUB_REPO}`

const GITHUB_DEFAULT_TEST_STAR_COUNT = 42

const GITHUB_TEST_STAR_COUNT = zod
  .string()
  .regex(/^\d+$/u)
  .transform(Number)
  .default(GITHUB_DEFAULT_TEST_STAR_COUNT)
  .parse(import.meta.env.VITE_GITHUB_TEST_STAR_COUNT)

export const githubLogin = {
  origin: "https://github.com",

  respond: async (request: Request) => {
    if (request.method !== HTTP_METHOD.POST || new URL(request.url).pathname !== GITHUB_TOKEN_PATH) {
      return refuseRequest({ request, status: HTTP_STATUS.NOT_FOUND })
    }

    const body = new URLSearchParams(await request.text())

    const code = body.get("code") ?? ""
    if (body.get("client_id") === env.AUTH_GITHUB_CLIENT_ID && body.get("redirect_uri") !== null && githubTestIdentity(code)) {
      return Response.json({ access_token: code, scope: GITHUB_SCOPES, token_type: "bearer" })
    }

    return Response.json({ error: "bad_verification_code" })
  },
} satisfies ProviderDouble

export const githubApi = {
  origin: "https://api.github.com",

  respond: (request: Request) => {
    if (request.method === HTTP_METHOD.GET && new URL(request.url).pathname === REPOSITORY_PATH) {
      return Promise.resolve(Response.json({ stargazers_count: GITHUB_TEST_STAR_COUNT }))
    }

    const identity = githubTestIdentity(request.headers.get("authorization")?.replace(BEARER_PREFIX, "") ?? "")
    if (request.method !== HTTP_METHOD.GET || !identity) {
      return Promise.resolve(refuseRequest({ request, status: HTTP_STATUS.UNAUTHORIZED }))
    }

    const { pathname } = new URL(request.url)
    if (pathname === "/user") {
      return Promise.resolve(
        Response.json({
          avatar_url: null,
          email: identity.email,
          id: identity.id,
          login: `user${String(identity.id)}`,
          name: identity.name,
        }),
      )
    }

    if (pathname === "/user/emails") {
      return Promise.resolve(Response.json([{ email: identity.email, primary: true, verified: identity.verified, visibility: "public" }]))
    }

    return Promise.resolve(refuseRequest({ request, status: HTTP_STATUS.NOT_FOUND }))
  },
} satisfies ProviderDouble

const GOOGLE_TOKEN_PATH = "/token"
const GOOGLE_ISSUER = "https://accounts.google.com"
const GOOGLE_GRANT_TYPE = "authorization_code"
const GOOGLE_TOKEN_SCOPES = "openid https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile"
const GOOGLE_TOKEN_LIFETIME_SECONDS = 3599
const UNSECURED_JWT_HEADER = { alg: "none", typ: "JWT" }

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCodePoint(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")

const encodeSegment = (value: object): string => base64Url(new TextEncoder().encode(JSON.stringify(value)))

const codeChallengeOf = async (verifier: string): Promise<string> => {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier))

  return base64Url(new Uint8Array(digest))
}

const googleIdToken = ({ email, name, sub }: GoogleGrant): string => {
  const issuedAt = Math.floor(Date.now() / MILLISECONDS_PER_SECOND)
  const claims = {
    aud: env.AUTH_GOOGLE_CLIENT_ID,
    azp: env.AUTH_GOOGLE_CLIENT_ID,
    email,
    email_verified: true,
    exp: issuedAt + GOOGLE_TOKEN_LIFETIME_SECONDS,
    iat: issuedAt,
    iss: GOOGLE_ISSUER,
    name,
    sub,
  }

  return `${encodeSegment(UNSECURED_JWT_HEADER)}.${encodeSegment(claims)}.`
}

const isGoogleClient = (body: URLSearchParams): boolean =>
  body.get("client_id") === env.AUTH_GOOGLE_CLIENT_ID && body.get("client_secret") === env.AUTH_GOOGLE_CLIENT_SECRET

const answersGrant = async ({ body, grant }: { readonly body: URLSearchParams; readonly grant: GoogleGrant }): Promise<boolean> =>
  body.get("grant_type") === GOOGLE_GRANT_TYPE &&
  URL.parse(body.get("redirect_uri") ?? "")?.pathname === GOOGLE_CALLBACK_PATH &&
  (await codeChallengeOf(body.get("code_verifier") ?? "")) === grant.codeChallenge

export const googleOAuth = {
  origin: "https://oauth2.googleapis.com",

  respond: async (request: Request) => {
    if (request.method !== HTTP_METHOD.POST || new URL(request.url).pathname !== GOOGLE_TOKEN_PATH) {
      return refuseRequest({ request, status: HTTP_STATUS.NOT_FOUND })
    }

    const body = new URLSearchParams(await request.text())
    if (!isGoogleClient(body)) {
      return refuse({
        body: { error: "invalid_client" },
        reason: "The client is not the app's Google client",
        status: HTTP_STATUS.UNAUTHORIZED,
      })
    }

    const grant = googleTestGrant(body.get("code") ?? "")
    if (grant && (await answersGrant({ body, grant }))) {
      return Response.json({
        access_token: crypto.randomUUID(),
        expires_in: GOOGLE_TOKEN_LIFETIME_SECONDS,
        id_token: googleIdToken(grant),
        scope: GOOGLE_TOKEN_SCOPES,
        token_type: "Bearer",
      })
    }

    return refuse({
      body: { error: "invalid_grant" },
      reason: "The code, its PKCE verifier or the redirect_uri does not match the authorization",
      status: HTTP_STATUS.BAD_REQUEST,
    })
  },
} satisfies ProviderDouble

export const AUTH_PROVIDER_DOUBLES = [githubApi, githubLogin, googleOAuth, haveIBeenPwnedApi] as const satisfies readonly ProviderDouble[]
