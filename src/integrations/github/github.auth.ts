import { env } from "cloudflare:workers"

import { GITHUB } from "~/src/integrations/github/github.constants"
import type { Github } from "~/src/integrations/github/github.types"
import { githubZodSchemas } from "~/src/integrations/github/github.zod"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TIME } from "~/src/modules/_core/constants/time"

const encoder = new TextEncoder()

const base64Url = (bytes: Uint8Array): string => bytes.toBase64({ alphabet: "base64url", omitPadding: true })

const jsonSegment = (value: object): string => base64Url(encoder.encode(JSON.stringify(value)))

const signingKey = (privateKey: string): Promise<CryptoKey> =>
  crypto.subtle.importKey("pkcs8", Uint8Array.fromBase64(privateKey), GITHUB.SIGNING_ALGORITHM, false, ["sign"])

export const createAppJwt = async ({
  gitHubAppCredentials: { appId, privateKey },
  now = Date.now(),
}: {
  readonly gitHubAppCredentials: Github["appCredentials"]
  readonly now?: number
}): Promise<string> => {
  const issuedAt = Math.floor(now / TIME.MILLISECONDS_PER_SECOND) - GITHUB.JWT.BACKDATE_SECONDS
  const unsigned = `${jsonSegment({ alg: GITHUB.JWT.ALGORITHM, typ: "JWT" })}.${jsonSegment({
    exp: issuedAt + GITHUB.JWT.LIFETIME_SECONDS,
    iat: issuedAt,
    iss: appId,
  })}`
  const signature = await crypto.subtle.sign(GITHUB.SIGNING_ALGORITHM, await signingKey(privateKey), encoder.encode(unsigned))

  return `${unsigned}.${base64Url(new Uint8Array(signature))}`
}

export const githubHeaders = (authorization: string): Record<string, string> => ({ ...GITHUB.API.HEADERS, authorization })

const requestInstallationToken = async (credentials: Github["appCredentials"]): Promise<string> => {
  const response = await fetch(`${GITHUB.API.ORIGIN}/app/installations/${credentials.installationId}/access_tokens`, {
    body: JSON.stringify({ repositories: [GITHUB.REPOSITORY.NAME] }),
    headers: githubHeaders(`Bearer ${await createAppJwt({ gitHubAppCredentials: credentials })}`),
    method: HTTP.METHOD.POST,
    signal: AbortSignal.timeout(GITHUB.REQUEST_TIMEOUT_MS),
  })

  if (response.ok) {
    const { expiresAt, token } = githubZodSchemas.tokenResponse.parse(await response.json())
    await env.CACHE.put(GITHUB.TOKEN.CACHE_KEY, JSON.stringify({ expiresAt, token }), {
      expirationTtl: Math.floor((expiresAt - Date.now()) / TIME.MILLISECONDS_PER_SECOND),
    })

    return token
  }

  throw new Error(`GitHub refused the installation token (${response.status})`)
}

export const installationToken = async (credentials: Github["appCredentials"]): Promise<string> => {
  const cached = githubZodSchemas.cachedToken.safeParse(await env.CACHE.get(GITHUB.TOKEN.CACHE_KEY, "json")).data

  if (!cached || cached.expiresAt - Date.now() < GITHUB.TOKEN.REFRESH_MARGIN_MS) {
    return requestInstallationToken(credentials)
  }

  return cached.token
}
