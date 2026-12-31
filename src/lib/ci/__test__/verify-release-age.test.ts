import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Testing } from "~/src/modules/_core/types/testing"

import { verifyReleaseAge } from "~/src/lib/ci/verify-release-age"
import { systemExecutable } from "~/src/lib/programs/executables"
import { createGitRepository } from "~/src/lib/testing/lib/git-repository"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"
import { createScriptedExecutable } from "~/src/lib/testing/lib/scripted-executable"

vi.mock(import("~/src/lib/programs/executables"), { spy: true })

const GIT = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })
const WS = "ws"
const ADVISORY_URL = "https://github.com/advisories/GHSA-8862-65x6-997w"
const RESEND = "resend"
const SDK = "@polar-sh/sdk"
const SBOM = "@cdxgen/cdxgen"
const NOW = Date.parse("2026-12-12T12:00:00.000Z")
const SETTLED = "2026-12-09T11:59:59.000Z"
const FRESH = "2026-12-09T12:00:01.000Z"
const COOLDOWN = "[install]\nminimumReleaseAge = 259200\n"

const lockfile = (...resolved: readonly string[]) => ({
  packages: Object.fromEntries(resolved.map((name) => [name, [name, ""]])),
})

const manifest = (tool: string) => ({ scripts: { "deps:sbom": `bunx ${tool} --no-recurse` } })

const repositoryThatReplaces = ({ added, removed }: { readonly added: readonly string[]; readonly removed: readonly string[] }) => {
  const repository = createGitRepository()
  repository.writeFile({ file: DEPENDENCIES.FILE.BUNFIG, source: COOLDOWN })
  repository.writeFile({ file: DEPENDENCIES.FILE.BUN_LOCK, source: lockfile(`${RESEND}@6.40.0`, ...removed) })
  repository.writeFile({ file: DEPENDENCIES.FILE.PACKAGE_JSON, source: manifest(`${SBOM}@13.1.0`) })
  const base = repository.commit({ committedAt: SETTLED, subject: "The base" })
  repository.writeFile({ file: DEPENDENCIES.FILE.BUN_LOCK, source: lockfile(`${RESEND}@6.40.0`, ...added) })

  return { base, repository }
}

const repositoryThatAdds = (added: readonly string[]) => repositoryThatReplaces({ added, removed: [] })

const mockReleases = (published: Readonly<Record<string, Readonly<Record<string, string>>>>) =>
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const name = new Request(input).url.slice(`${DEPENDENCIES.NPM_REGISTRY}/`.length)

    return Promise.resolve(Response.json({ "dist-tags": { latest: "1.0.0" }, time: published[name] }))
  })

const advisoriesCall = (release: string): string[] => [
  "api",
  `advisories?affects=${encodeURIComponent(release)}&ecosystem=${GITHUB.ADVISORY.ECOSYSTEM}&is_withdrawn=false&per_page=100&type=${GITHUB.ADVISORY.TYPE}`,
]

const advisory = (
  ...vulnerabilities: readonly { readonly ecosystem?: string; readonly fix?: string; readonly name?: string; readonly range: string }[]
) => ({
  html_url: ADVISORY_URL,
  vulnerabilities: vulnerabilities.map(({ ecosystem = GITHUB.ADVISORY.ECOSYSTEM, fix = null, name = WS, range }) => ({
    first_patched_version: fix,
    package: { ecosystem, name },
    vulnerable_version_range: range,
  })),
})

const ADVISORY_OF_TWO_MAJORS = advisory({ fix: "7.5.16", range: ">= 7.0.0, < 7.5.16" }, { fix: "8.23.4", range: ">= 8.0.0, < 8.23.4" })

const ADVISORY_OF_PRERELEASES = advisory(
  { fix: "9.0.0-beta.10", range: ">= 9.0.0-beta.1, < 9.0.0-beta.10" },
  { fix: "10.0.1", range: ">= 10.0.0, < 10.0.1" },
)

const answerAdvisories = (...answers: readonly Testing["scriptedAnswer"][]): Testing["scriptedExecutable"] => {
  const gh = createScriptedExecutable({ answers, name: PROGRAMS.SYSTEM.GH })
  vi.mocked(systemExecutable).mockImplementation(({ name }) => (name === PROGRAMS.SYSTEM.GH ? gh.path : GIT))

  return gh
}

beforeEach(() => {
  answerAdvisories()
})

describe(verifyReleaseAge, () => {
  it("passes releases that are old enough, and asks the registry only about the ones the lockfile adds", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    const fetch = mockReleases({ [RESEND]: { "6.41.0": SETTLED } })
    const { base, repository } = repositoryThatAdds([`${RESEND}@6.41.0`])
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.stdout()).toBe(
      `Every one of the 1 releases new since ${base} is old enough, excluded in ${DEPENDENCIES.FILE.BUNFIG} or the first fix of an advisory.\n`,
    )
    expect(output.exitCode()).toBeUndefined()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it("names every added release that is too young, with the time it was published, and fails", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [RESEND]: { "6.41.0": FRESH }, [SDK]: { "1.3.0": SETTLED } })
    const { base, repository } = repositoryThatAdds([`${RESEND}@6.41.0`, `${SDK}@1.3.0`])
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.stderr()).toContain(`These new releases are younger than the minimumReleaseAge of ${DEPENDENCIES.FILE.BUNFIG}:`)
    expect(output.stderr()).toContain(`${RESEND}@6.41.0, published ${FRESH}`)
    expect(output.stderr()).not.toContain(SDK)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("names a tool that a script of package.json runs in a release that is too young", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [SBOM]: { "13.2.0": FRESH } })
    const { base, repository } = repositoryThatAdds([])
    repository.writeFile({ file: DEPENDENCIES.FILE.PACKAGE_JSON, source: manifest(`${SBOM}@13.2.0`) })
    withScriptArguments([base])
    answerAdvisories({ args: advisoriesCall(`${SBOM}@13.1.0`), stdout: [] })

    await verifyReleaseAge(repository.path)

    expect(output.stderr()).toContain(`${SBOM}@13.2.0, published ${FRESH}`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("lets a package named in minimumReleaseAgeExcludes be younger", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [RESEND]: { "6.41.0": FRESH } })
    const { base, repository } = repositoryThatAdds([`${RESEND}@6.41.0`])
    repository.writeFile({ file: DEPENDENCIES.FILE.BUNFIG, source: `${COOLDOWN}minimumReleaseAgeExcludes = ["${RESEND}"]\n` })
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.exitCode()).toBeUndefined()
  })

  it("lets only the excluded version of a package be younger when minimumReleaseAgeExcludes names one", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [RESEND]: { "6.41.0": FRESH, "6.42.0": FRESH } })
    const { base, repository } = repositoryThatAdds([`${RESEND}@6.41.0`, `${RESEND}@6.42.0`])
    repository.writeFile({ file: DEPENDENCIES.FILE.BUNFIG, source: `${COOLDOWN}minimumReleaseAgeExcludes = ["${RESEND}@6.41.0"]\n` })
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.stderr()).toContain(`${RESEND}@6.42.0, published ${FRESH}`)
    expect(output.stderr()).not.toContain(`${RESEND}@6.41.0`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("compares with origin/main when it is given no base", async () => {
    const output = captureProgramOutput()
    const { repository } = repositoryThatAdds([])
    withScriptArguments([])

    await verifyReleaseAge(repository.cloneShallow())

    expect(output.stdout()).toBe(
      `Every one of the 0 releases new since origin/main is old enough, excluded in ${DEPENDENCIES.FILE.BUNFIG} or the first fix of an advisory.\n`,
    )
  })
})

describe("fixes of advisories", () => {
  it("lets a young release through when it is the first fix for the version it replaces, and names the advisory", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [WS]: { "8.23.4": FRESH } })
    const { base, repository } = repositoryThatReplaces({ added: [`${WS}@8.23.4`], removed: [`${WS}@8.23.1`] })
    withScriptArguments([base])
    const gh = answerAdvisories({
      args: advisoriesCall(`${WS}@8.23.1`),
      stdout: [ADVISORY_OF_TWO_MAJORS, advisory({ fix: "8.23.2", range: "< 8.23.2" })],
    })

    await verifyReleaseAge(repository.path)

    expect(output.stdout()).toContain(
      `${WS}@8.23.4 does not have to wait: it is the first release that fixes ${ADVISORY_URL} for ${WS}@8.23.1.\n`,
    )
    expect(output.stderr()).toBe("")
    expect(output.exitCode()).toBeUndefined()
    expect(gh.calls()).toStrictEqual([advisoriesCall(`${WS}@8.23.1`)])
  })

  it("lets the first fix of each major version through when bun.lock holds a package twice", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [WS]: { "7.5.16": FRESH, "8.23.4": FRESH } })
    const { base, repository } = repositoryThatReplaces({
      added: [`${WS}@7.5.16`, `${WS}@8.23.4`],
      removed: [`${WS}@7.5.9`, `${WS}@8.23.1`],
    })
    withScriptArguments([base])
    answerAdvisories(
      { args: advisoriesCall(`${WS}@7.5.9`), stdout: [ADVISORY_OF_TWO_MAJORS] },
      { args: advisoriesCall(`${WS}@8.23.1`), stdout: [ADVISORY_OF_TWO_MAJORS] },
    )

    await verifyReleaseAge(repository.path)

    expect(output.stdout()).toContain(`${WS}@7.5.16 does not have to wait`)
    expect(output.stdout()).toContain(`${WS}@8.23.4 does not have to wait`)
    expect(output.exitCode()).toBeUndefined()
  })

  it.each([
    { added: "9.0.0-beta.10", advisories: [ADVISORY_OF_PRERELEASES], replaced: "9.0.0-beta.9" },
    { added: "8.23.4", advisories: [ADVISORY_OF_TWO_MAJORS], replaced: "8.23.4-beta.1" },
  ])("lets $added through as the first fix for the prerelease $replaced", async ({ added, advisories, replaced }) => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [WS]: { [added]: FRESH } })
    const { base, repository } = repositoryThatReplaces({ added: [`${WS}@${added}`], removed: [`${WS}@${replaced}`] })
    withScriptArguments([base])
    answerAdvisories({ args: advisoriesCall(`${WS}@${replaced}`), stdout: advisories })

    await verifyReleaseAge(repository.path)

    expect(output.stdout()).toContain(`${WS}@${added} does not have to wait`)
    expect(output.exitCode()).toBeUndefined()
  })

  it.each([
    { advisories: [], reason: "no advisory affects the version it replaces" },
    { advisories: [advisory({ fix: "8.23.3", range: "< 8.23.3" })], reason: "it is newer than the first fixed release" },
    {
      advisories: [advisory({ fix: "8.23.2", range: "<= 8.23.1" }, { fix: "8.23.4", range: "< 8.23.4" })],
      reason: "the advisory names an earlier fix as well",
    },
    { advisories: [advisory({ range: "<= 8.23.3" })], reason: "the advisory names no fixed release" },
    {
      advisories: [advisory({ fix: "8.23.4", name: "isows", range: "< 8.23.4" })],
      reason: "the advisory names that version of another package",
    },
    {
      advisories: [advisory({ ecosystem: "pip", fix: "8.23.4", range: "< 8.23.4" }, { fix: "9.0.1", range: "< 9.0.1" })],
      reason: "it is the fix of a package with the same name in another ecosystem",
    },
    {
      advisories: [advisory({ fix: "8.23.4", range: ">= 8.23.2, < 8.23.4" })],
      reason: "the version it replaces is not in the vulnerable range",
    },
    { advisories: [ADVISORY_OF_TWO_MAJORS], reason: "it fixes a newer major version than the one it replaces", replaced: "7.5.9" },
    { added: "7.5.16", advisories: [ADVISORY_OF_TWO_MAJORS], reason: "it fixes an older major version than the one it replaces" },
    {
      added: "10.0.1",
      advisories: [ADVISORY_OF_PRERELEASES],
      reason: "a prerelease before it is the first fix",
      replaced: "9.0.0-beta.1",
    },
  ])("refuses a young release when $reason", async ({ added = "8.23.4", advisories, replaced = "8.23.1" }) => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [WS]: { [added]: FRESH } })
    const { base, repository } = repositoryThatReplaces({ added: [`${WS}@${added}`], removed: [`${WS}@${replaced}`] })
    withScriptArguments([base])
    answerAdvisories({ args: advisoriesCall(`${WS}@${replaced}`), stdout: advisories })

    await verifyReleaseAge(repository.path)

    expect(output.stderr()).toContain(`${WS}@${added}, published ${FRESH}`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("refuses another young package that comes with a fix, and asks for no advisories of it", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [RESEND]: { "6.41.0": FRESH }, [WS]: { "8.23.4": FRESH } })
    const { base, repository } = repositoryThatReplaces({ added: [`${WS}@8.23.4`, `${RESEND}@6.41.0`], removed: [`${WS}@8.23.1`] })
    withScriptArguments([base])
    const gh = answerAdvisories({ args: advisoriesCall(`${WS}@8.23.1`), stdout: [ADVISORY_OF_TWO_MAJORS] })

    await verifyReleaseAge(repository.path)

    expect(output.stdout()).toContain(`${WS}@8.23.4 does not have to wait`)
    expect(output.stderr()).toContain(`${RESEND}@6.41.0, published ${FRESH}`)
    expect(output.stderr()).not.toContain(WS)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
    expect(gh.calls()).toStrictEqual([advisoriesCall(`${WS}@8.23.1`)])
  })

  it("fails when the advisories of a young release cannot be read", async () => {
    vi.setSystemTime(NOW)
    const output = captureProgramOutput()
    mockReleases({ [WS]: { "8.23.4": FRESH } })
    const { base, repository } = repositoryThatReplaces({ added: [`${WS}@8.23.4`], removed: [`${WS}@8.23.1`] })
    withScriptArguments([base])
    answerAdvisories({ args: advisoriesCall(`${WS}@8.23.1`), status: PROGRAMS.EXIT_CODE.FAILURE })

    await expect(verifyReleaseAge(repository.path)).rejects.toThrow("gh api failed")
    expect(output.stdout()).toBe("")
  })
})
