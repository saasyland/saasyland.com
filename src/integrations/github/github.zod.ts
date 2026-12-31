import * as zod from "zod"

import { GITHUB } from "~/src/integrations/github/github.constants"

const vulnerability = zod
  .object({
    first_patched_version: zod.string().nullable(),
    package: zod.object({ ecosystem: zod.string(), name: zod.string() }),
    vulnerable_version_range: zod.string(),
  })
  .transform(({ first_patched_version: fix, package: { ecosystem, name }, vulnerable_version_range: range }) => ({
    ecosystem,
    fix,
    name,
    range: range.replaceAll(",", ""),
  }))

const advisory = zod
  .object({ html_url: zod.url(), vulnerabilities: zod.array(vulnerability) })
  .transform(({ html_url: url, vulnerabilities }) => ({ url, vulnerabilities }))

const advisories = zod.array(advisory)

const starCount = zod.int().nonnegative()

const cachedStarCount = zod.object({ count: starCount })

const cachedToken = zod.object({ expiresAt: zod.number(), token: zod.string().min(1) })

const checkRun = zod.object({
  conclusion: zod.enum(GITHUB.CHECK.CONCLUSION).nullable(),
  html_url: zod.url(),
  name: zod.string(),
})

const checkRuns = zod.object({ check_runs: zod.array(checkRun) })

const sha = zod.string().regex(/^[\da-f]{40}$/u)

const object = zod.object({ sha })

const commit = zod.object({ sha, tree: object })

const credentials = zod
  .object({
    GITHUB_APP_ID: zod.string().regex(GITHUB.NUMERIC_ID),
    GITHUB_APP_INSTALLATION_ID: zod.string().regex(GITHUB.NUMERIC_ID),
    GITHUB_APP_PRIVATE_KEY: zod
      .string()
      .refine((key) => !key.includes(GITHUB.PKCS1_ARMOR))
      .transform((key) => key.replaceAll(GITHUB.PEM_ARMOR, ""))
      .pipe(zod.base64().min(1)),
  })
  .transform((secrets) => ({
    appId: secrets.GITHUB_APP_ID,
    installationId: secrets.GITHUB_APP_INSTALLATION_ID,
    privateKey: secrets.GITHUB_APP_PRIVATE_KEY,
  }))

const pullRequest = zod
  .object({
    head: object,
    html_url: zod.url(),
    merged_at: zod.iso.datetime().nullable(),
    number: zod.int().positive(),
    state: zod.enum(GITHUB.PULL_REQUEST.STATE),
  })
  .transform(({ head, html_url: url, merged_at: mergedAt, number, state }) => ({
    head: head.sha,
    isMerged: Boolean(mergedAt),
    number,
    state,
    url,
  }))

const reference = zod.object({ object: zod.object({ sha }) })

const repository = zod.object({ stargazers_count: starCount })

const tokenResponse = zod
  .object({ expires_at: zod.iso.datetime(), token: zod.string().min(1) })
  .transform((response) => ({ expiresAt: new Date(response.expires_at).getTime(), token: response.token }))

const pullRequests = zod.array(pullRequest)

export const githubZodSchemas = {
  advisories,
  cachedStarCount,
  cachedToken,
  checkRun,
  checkRuns,
  commit,
  credentials,
  object,
  pullRequest,
  pullRequests,
  reference,
  repository,
  tokenResponse,
}
