import { env } from "cloudflare:workers"

import * as zod from "zod"

import type { GitHubAppCredentials } from "~/src/integrations/github-app/github-app.config"
import {
  GITHUB_API_ORIGIN,
  GITHUB_API_VERSION,
  GITHUB_JWT,
  GITHUB_REPOSITORY,
  GITHUB_REQUEST_TIMEOUT_MS,
  GITHUB_TOKEN_CACHE_KEY,
  GITHUB_TOKEN_REFRESH_MARGIN_MS,
} from "~/src/integrations/github-app/github-app.constants"

import { MILLISECONDS_PER_SECOND } from "~/src/lib/duration"

const SIGNING_ALGORITHM = { hash: "SHA-256", name: "RSASSA-PKCS1-v1_5" } as const

const tokenResponseSchema = zod.object({ expires_at: zod.iso.datetime(), token: zod.string().min(1) })

const cachedTokenSchema = zod.object({ expiresAt: zod.number(), token: zod.string().min(1) })

const encoder = new TextEncoder()

const base64Url = (bytes: Uint8Array): string =>
  btoa(String.fromCodePoint(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replaceAll("=", "")

const jsonSegment = (value: object): string => base64Url(encoder.encode(JSON.stringify(value)))

const decodeBase64 = (text: string): Uint8Array<ArrayBuffer> => Uint8Array.from(atob(text), (character) => Number(character.codePointAt(0)))

const signingKey = (privateKey: string): Promise<CryptoKey> =>
  crypto.subtle.importKey("pkcs8", decodeBase64(privateKey), SIGNING_ALGORITHM, false, ["sign"])

export const createAppJwt = async ({ appId, privateKey }: GitHubAppCredentials, now = Date.now()): Promise<string> => {
  const issuedAt = Math.floor(now / MILLISECONDS_PER_SECOND) - GITHUB_JWT.BACKDATE_SECONDS
  const unsigned = `${jsonSegment({ alg: GITHUB_JWT.ALGORITHM, typ: "JWT" })}.${jsonSegment({
    exp: issuedAt + GITHUB_JWT.LIFETIME_SECONDS,
    iat: issuedAt,
    iss: appId,
  })}`
  const signature = await crypto.subtle.sign(SIGNING_ALGORITHM, await signingKey(privateKey), encoder.encode(unsigned))

  return `${unsigned}.${base64Url(new Uint8Array(signature))}`
}

export const githubHeaders = (authorization: string): Record<string, string> => ({
  accept: "application/vnd.github+json",
  authorization,
  "user-agent": GITHUB_REPOSITORY.NAME,
  "x-github-api-version": GITHUB_API_VERSION,
})

const requestInstallationToken = async (credentials: GitHubAppCredentials): Promise<string> => {
  const response = await fetch(`${GITHUB_API_ORIGIN}/app/installations/${credentials.installationId}/access_tokens`, {
    body: JSON.stringify({ repositories: [GITHUB_REPOSITORY.NAME] }),
    headers: githubHeaders(`Bearer ${await createAppJwt(credentials)}`),
    method: "POST",
    signal: AbortSignal.timeout(GITHUB_REQUEST_TIMEOUT_MS),
  })

  if (!response.ok) {
    throw new Error(`GitHub refused the installation token (${String(response.status)})`)
  }

  const { expires_at: expiresAt, token } = tokenResponseSchema.parse(await response.json())
  const expiry = new Date(expiresAt).getTime()
  await env.CACHE.put(GITHUB_TOKEN_CACHE_KEY, JSON.stringify({ expiresAt: expiry, token }), {
    expirationTtl: Math.floor((expiry - Date.now()) / MILLISECONDS_PER_SECOND),
  })

  return token
}

export const installationToken = async (credentials: GitHubAppCredentials): Promise<string> => {
  const cached = cachedTokenSchema.safeParse(await env.CACHE.get(GITHUB_TOKEN_CACHE_KEY, "json")).data

  if (cached === undefined || cached.expiresAt - Date.now() < GITHUB_TOKEN_REFRESH_MARGIN_MS) {
    return requestInstallationToken(credentials)
  }

  return cached.token
}
