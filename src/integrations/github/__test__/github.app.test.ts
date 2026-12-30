import { env } from "cloudflare:workers"

import { afterEach, beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { GitHubRequestError, commitFiles, readRepositoryFile } from "~/src/integrations/github/github.api"
import { createAppJwt, installationToken } from "~/src/integrations/github/github.auth"
import { githubAppCredentials } from "~/src/integrations/github/github.config"
import { GITHUB } from "~/src/integrations/github/github.constants"
import type { Github } from "~/src/integrations/github/github.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { TESTING } from "~/src/modules/_core/constants/testing"
import { TIME } from "~/src/modules/_core/constants/time"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { cacheValue } from "~/src/lib/testing/lib/cached-value"
import { installGitHubAppSecrets, removeGitHubAppSecrets } from "~/src/lib/testing/lib/github-app"
import { present } from "~/src/lib/testing/lib/present"
import { takeProviderRefusals } from "~/src/lib/testing/mocks/providers"

const PEM_LINE_LENGTH = 64
const PEM_LINE = new RegExp(`.{1,${PEM_LINE_LENGTH}}`, "gu")

const credentials = (): Github["appCredentials"] => {
  const parsed = present(githubAppCredentials())

  return parsed
}

const decodedPayload = (jwt: string) => {
  const [, payload = ""] = jwt.split(".")

  return testingZodSchemas.jsonText.parse(atob(payload.replaceAll("-", "+").replaceAll("_", "/")))
}

beforeEach(() => {
  installGitHubAppSecrets()
})

afterEach(() => {
  removeGitHubAppSecrets()
})

describe(githubAppCredentials, () => {
  it("reads the app ID, the installation ID and a PKCS #8 key with or without its PEM armour", () => {
    const key = String(Reflect.get(env, "GITHUB_APP_PRIVATE_KEY"))
    const pem = `-----BEGIN PRIVATE KEY-----\n${present(key.match(PEM_LINE)?.join("\n"))}\n-----END PRIVATE KEY-----\n`
    Reflect.set(env, "GITHUB_APP_PRIVATE_KEY", pem)

    expect(githubAppCredentials()).toStrictEqual({
      appId: TESTING.GITHUB_APP_SECRETS.GITHUB_APP_ID,
      installationId: TESTING.GITHUB_APP_SECRETS.GITHUB_APP_INSTALLATION_ID,
      privateKey: key,
    })
  })

  it("is missing while a secret is absent, an ID is not numeric or the key is still in GitHub's PKCS #1 format", () => {
    Reflect.set(env, "GITHUB_APP_ID", "app")

    expect(githubAppCredentials()).toBeUndefined()

    Reflect.set(env, "GITHUB_APP_ID", TESTING.GITHUB_APP_SECRETS.GITHUB_APP_ID)
    Reflect.set(env, "GITHUB_APP_PRIVATE_KEY", "-----BEGIN RSA PRIVATE KEY-----\nAAAA\n-----END RSA PRIVATE KEY-----")

    expect(githubAppCredentials()).toBeUndefined()
  })
})

describe(createAppJwt, () => {
  it("issues a JWT for the app, back-dated a minute and valid for nine", async () => {
    const now = Date.UTC(2026, 11, 5, 12)
    const issuedAt = now / TIME.MILLISECONDS_PER_SECOND - GITHUB.JWT.BACKDATE_SECONDS

    const jwt = await createAppJwt({ gitHubAppCredentials: credentials(), now })

    expect(decodedPayload(jwt)).toStrictEqual({
      exp: issuedAt + GITHUB.JWT.LIFETIME_SECONDS,
      iat: issuedAt,
      iss: TESTING.GITHUB_APP_SECRETS.GITHUB_APP_ID,
    })
  })
})

describe(installationToken, () => {
  it("asks GitHub for a token once and reuses it from KV until it nearly expires", async () => {
    const fetchSpy = vi.spyOn(globalThis, "fetch")

    const first = await installationToken(credentials())
    const second = await installationToken(credentials())

    expect(second).toBe(first)
    expect(fetchSpy).toHaveBeenCalledOnce()

    await cacheValue({ key: GITHUB.TOKEN.CACHE_KEY, value: { expiresAt: Date.now(), token: first } })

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
    await cacheValue({
      key: GITHUB.TOKEN.CACHE_KEY,
      value: { expiresAt: Date.now() + TIME.MILLISECONDS_PER_HOUR, token: "ghs_revoked" },
    })

    await expect(readRepositoryFile({ credentials: credentials(), path: "README.md", ref: GITHUB.MAIN_BRANCH })).rejects.toMatchObject({
      name: "GitHubRequestError",
      status: HTTP.STATUS.UNAUTHORIZED,
    })
    expect(takeProviderRefusals()).toHaveLength(1)
  })

  it("fails a commit on a parent that GitHub does not have", async () => {
    await expect(commitFiles({ credentials: credentials(), files: [], message: "nothing", parent: "f".repeat(40) })).rejects.toBeInstanceOf(
      GitHubRequestError,
    )
  })
})
