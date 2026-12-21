import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { GITHUB_APP_TEST_SECRETS, installGitHubAppSecrets, removeGitHubAppSecrets } from "~/src/platform/testing/lib/github-app"
import { present } from "~/src/platform/testing/lib/present"
import { takeProviderRefusals } from "~/src/platform/testing/mocks/providers"

import { GitHubRequestError, commitFiles, readRepositoryFile } from "~/src/integrations/github/github.api"
import { createAppJwt, installationToken } from "~/src/integrations/github/github.auth"
import { type GitHubAppCredentials, githubAppCredentials } from "~/src/integrations/github/github.config"
import { GITHUB_JWT, GITHUB_MAIN_BRANCH, GITHUB_TOKEN_CACHE_KEY } from "~/src/integrations/github/github.constants"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { MILLISECONDS_PER_HOUR, MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

const PEM_LINE_LENGTH = 64
const PEM_LINE = new RegExp(`.{1,${String(PEM_LINE_LENGTH)}}`, "gu")

const credentials = (): GitHubAppCredentials => {
  const parsed = present(githubAppCredentials())

  return parsed
}

const decodedPayload = (jwt: string): unknown => {
  const [, payload = ""] = jwt.split(".")

  return JSON.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/")))
}

beforeEach(() => {
  installGitHubAppSecrets()
})

afterEach(() => {
  removeGitHubAppSecrets()
  vi.restoreAllMocks()
})

describe("githubAppCredentials", () => {
  it("reads the app ID, the installation ID and a PKCS #8 key with or without its PEM armour", () => {
    const key = String(Reflect.get(env, "GITHUB_APP_PRIVATE_KEY"))
    const pem = `-----BEGIN PRIVATE KEY-----\n${present(key.match(PEM_LINE)?.join("\n"))}\n-----END PRIVATE KEY-----\n`
    Reflect.set(env, "GITHUB_APP_PRIVATE_KEY", pem)

    expect(githubAppCredentials()).toStrictEqual({
      appId: GITHUB_APP_TEST_SECRETS.GITHUB_APP_ID,
      installationId: GITHUB_APP_TEST_SECRETS.GITHUB_APP_INSTALLATION_ID,
      privateKey: key,
    })
  })

  it("is missing while a secret is absent, an ID is not numeric or the key is still in GitHub's PKCS #1 format", () => {
    Reflect.set(env, "GITHUB_APP_ID", "app")

    expect(githubAppCredentials()).toBeUndefined()

    Reflect.set(env, "GITHUB_APP_ID", GITHUB_APP_TEST_SECRETS.GITHUB_APP_ID)
    Reflect.set(env, "GITHUB_APP_PRIVATE_KEY", "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----")

    expect(githubAppCredentials()).toBeUndefined()
  })
})

describe("createAppJwt", () => {
  it("issues a JWT for the app, back-dated a minute and valid for nine", async () => {
    const now = Date.UTC(2026, 11, 5, 12)
    const issuedAt = now / MILLISECONDS_PER_SECOND - GITHUB_JWT.BACKDATE_SECONDS

    const jwt = await createAppJwt({ gitHubAppCredentials: credentials(), now })

    expect(decodedPayload(jwt)).toStrictEqual({
      exp: issuedAt + GITHUB_JWT.LIFETIME_SECONDS,
      iat: issuedAt,
      iss: GITHUB_APP_TEST_SECRETS.GITHUB_APP_ID,
    })
  })
})

describe("installationToken", () => {
  it("asks GitHub for a token once and reuses it from KV until it nearly expires", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    const first = await installationToken(credentials())
    const second = await installationToken(credentials())

    expect(second).toBe(first)
    expect(fetchSpy).toHaveBeenCalledOnce()

    await env.CACHE.put(GITHUB_TOKEN_CACHE_KEY, JSON.stringify({ expiresAt: Date.now(), token: first }))

    await expect(installationToken(credentials())).resolves.not.toBe(first)
  })

  it("fails when GitHub refuses the app's token request", async () => {
    await expect(installationToken({ ...credentials(), installationId: "999" })).rejects.toThrow(
      "GitHub refused the installation token (401)",
    )
    expect(takeProviderRefusals()).toHaveLength(1)
  })
})

describe("the GitHub client", () => {
  it("fails a request that GitHub refuses with its status", async () => {
    await env.CACHE.put(GITHUB_TOKEN_CACHE_KEY, JSON.stringify({ expiresAt: Date.now() + MILLISECONDS_PER_HOUR, token: "ghs_revoked" }))

    await expect(readRepositoryFile({ credentials: credentials(), path: "README.md", ref: GITHUB_MAIN_BRANCH })).rejects.toMatchObject({
      name: "GitHubRequestError",
      status: HTTP_STATUS.UNAUTHORIZED,
    })
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("fails a commit on a parent that GitHub does not have", async () => {
    await expect(commitFiles({ credentials: credentials(), files: [], message: "nothing", parent: "f".repeat(40) })).rejects.toBeInstanceOf(
      GitHubRequestError,
    )
  })
})
