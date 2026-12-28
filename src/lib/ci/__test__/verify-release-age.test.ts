import { describe, expect, it, vi } from "vite-plus/test"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { verifyReleaseAge } from "~/src/lib/ci/verify-release-age"
import { createGitRepository } from "~/src/lib/testing/lib/git-repository"
import { captureProgramOutput, withScriptArguments } from "~/src/lib/testing/lib/program-output"

const RESEND = "resend"
const SDK = "@polar-sh/sdk"
const SBOM = "@cdxgen/cdxgen"
const NOW = Date.parse("2026-12-12T12:00:00.000Z")
const SETTLED = "2026-12-09T11:59:59.000Z"
const FRESH = "2026-12-09T12:00:01.000Z"
const COOLDOWN = "[install]\nminimumReleaseAge = 259200\n"

const lockfile = (...resolved: readonly string[]): string =>
  JSON.stringify({ packages: Object.fromEntries(resolved.map((name) => [name, [name, ""]])) })

const manifest = (tool: string): string => JSON.stringify({ scripts: { "deps:sbom": `bunx ${tool} --no-recurse` } })

const repositoryThatAdds = (added: readonly string[]) => {
  const repository = createGitRepository()
  repository.writeFile({ file: DEPENDENCIES.FILE.BUNFIG, source: COOLDOWN })
  repository.writeFile({ file: DEPENDENCIES.FILE.BUN_LOCK, source: lockfile(`${RESEND}@6.40.0`) })
  repository.writeFile({ file: DEPENDENCIES.FILE.PACKAGE_JSON, source: manifest(`${SBOM}@13.1.0`) })
  const base = repository.commit({ committedAt: SETTLED, subject: "The base" })
  repository.writeFile({ file: DEPENDENCIES.FILE.BUN_LOCK, source: lockfile(`${RESEND}@6.40.0`, ...added) })

  return { base, repository }
}

const mockReleases = (published: Readonly<Record<string, Readonly<Record<string, string>>>>) =>
  vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
    const name = new Request(input).url.slice(`${DEPENDENCIES.NPM_REGISTRY}/`.length)

    return Promise.resolve(Response.json({ "dist-tags": { latest: "1.0.0" }, time: published[name] }))
  })

describe(verifyReleaseAge, () => {
  it("passes releases that are old enough, and asks the registry only about the ones the lockfile adds", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
    const output = captureProgramOutput()
    const fetch = mockReleases({ [RESEND]: { "6.41.0": SETTLED } })
    const { base, repository } = repositoryThatAdds([`${RESEND}@6.41.0`])
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.stdout()).toBe(
      `Every one of the 1 releases new since ${base} is old enough or excluded in ${DEPENDENCIES.FILE.BUNFIG}.\n`,
    )
    expect(output.exitCode()).toBeUndefined()
    expect(fetch).toHaveBeenCalledOnce()
  })

  it("names every added release that is too young, with the time it was published, and fails", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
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
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
    const output = captureProgramOutput()
    mockReleases({ [SBOM]: { "13.2.0": FRESH } })
    const { base, repository } = repositoryThatAdds([])
    repository.writeFile({ file: DEPENDENCIES.FILE.PACKAGE_JSON, source: manifest(`${SBOM}@13.2.0`) })
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.stderr()).toContain(`${SBOM}@13.2.0, published ${FRESH}`)
    expect(output.exitCode()).toBe(PROGRAMS.EXIT_CODE.FAILURE)
  })

  it("lets a package named in minimumReleaseAgeExcludes be younger", async () => {
    vi.useFakeTimers({ now: NOW, toFake: ["Date"] })
    const output = captureProgramOutput()
    mockReleases({ [RESEND]: { "6.41.0": FRESH } })
    const { base, repository } = repositoryThatAdds([`${RESEND}@6.41.0`])
    repository.writeFile({ file: DEPENDENCIES.FILE.BUNFIG, source: `${COOLDOWN}minimumReleaseAgeExcludes = ["${RESEND}"]\n` })
    withScriptArguments([base])

    await verifyReleaseAge(repository.path)

    expect(output.exitCode()).toBeUndefined()
  })

  it("compares with origin/main when it is given no base", async () => {
    const output = captureProgramOutput()
    const { repository } = repositoryThatAdds([])
    withScriptArguments([])

    await verifyReleaseAge(repository.cloneShallow())

    expect(output.stdout()).toBe(
      `Every one of the 0 releases new since origin/main is old enough or excluded in ${DEPENDENCIES.FILE.BUNFIG}.\n`,
    )
  })
})
