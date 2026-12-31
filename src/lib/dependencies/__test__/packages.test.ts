import { describe, expect, it, vi } from "vite-plus/test"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { HTTP } from "~/src/modules/_core/constants/http"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import {
  isNewer,
  isRange,
  isUpdatedByCommand,
  latestVersion,
  lockedPackages,
  outdatedDependencies,
  packageRelease,
  readDependencies,
  readMinimumReleaseAge,
  readReleaseAgeExcludes,
  readScriptTools,
  settledVersion,
} from "~/src/lib/dependencies/packages"
import { createContentDirectory } from "~/src/lib/testing/lib/content-directory"

import { createSkillsRepository } from "~/src/__test__/fixtures/skills-repository"

const RESEND = "resend"
const SDK = "@polar-sh/sdk"
const VITE = "vite"
const VITE_CORE = "@voidzero-dev/vite-plus-core"
const CDXGEN = "@cdxgen/cdxgen"
const CDXGEN_VERSION = "13.8.0"
const THREE_DAYS = 259_200
const NOW = Date.parse("2026-12-12T12:00:00.000Z")
const RELEASED_BY = Date.parse("2026-12-09T12:00:00.000Z")
const SETTLED = "2026-12-01T00:00:00.000Z"
const FRESH = "2026-12-11T00:00:00.000Z"

const packument = ({ latest, time }: { readonly latest: string; readonly time: Readonly<Record<string, string>> }) => ({
  "dist-tags": { latest },
  time: { created: "2020-01-01T00:00:00.000Z", modified: FRESH, ...time },
})

const dependency = (overrides: Partial<Dependencies["dependency"]>): Dependencies["dependency"] => ({
  name: RESEND,
  package: RESEND,
  spec: "^6.39.0",
  version: "6.39.0",
  ...overrides,
})

describe(readDependencies, () => {
  it("lists every direct dependency with the version bun.lock resolves it to, under the name an alias points at", () => {
    const root = createSkillsRepository({
      dependencies: { [RESEND]: "^6.39.0" },
      devDependencies: { [SDK]: "1.3.2", [VITE]: `npm:${VITE_CORE}@8.3.8000` },
      resolved: { [RESEND]: `${RESEND}@6.40.1`, [SDK]: `${SDK}@1.3.2`, [VITE]: `${VITE_CORE}@8.3.8000` },
    })

    expect(readDependencies(root)).toStrictEqual([
      { name: SDK, package: SDK, spec: "1.3.2", version: "1.3.2" },
      { name: RESEND, package: RESEND, spec: "^6.39.0", version: "6.40.1" },
      { name: VITE, package: VITE_CORE, spec: `npm:${VITE_CORE}@8.3.8000`, version: "8.3.8000" },
    ])
  })

  it("reads a manifest without dependency lists", () => {
    const root = createContentDirectory({ [DEPENDENCIES.FILE.BUN_LOCK]: '{ "packages": {} }', [DEPENDENCIES.FILE.PACKAGE_JSON]: "{}" })

    expect(readDependencies(root)).toStrictEqual([])
  })

  it("lists a tool a script runs with bunx at an exact version as a pinned dependency", () => {
    const root = createContentDirectory({
      [DEPENDENCIES.FILE.BUN_LOCK]: '{ "packages": {} }',
      [DEPENDENCIES.FILE.PACKAGE_JSON]: { scripts: { sbom: `bunx --bun ${CDXGEN}@${CDXGEN_VERSION} --type js .` } },
    })

    expect(readDependencies(root)).toStrictEqual([{ name: CDXGEN, package: CDXGEN, spec: CDXGEN_VERSION, version: CDXGEN_VERSION }])
  })

  it("asks for an install when bun.lock has not resolved a dependency", () => {
    const root = createSkillsRepository({ dependencies: { [RESEND]: "^6.39.0" } })

    expect(() => readDependencies(root)).toThrow(`${DEPENDENCIES.FILE.BUN_LOCK} has no entry for ${RESEND}; run bun install`)
  })

  it("refuses a bun.lock that is not JSONC", () => {
    const root = createContentDirectory({ [DEPENDENCIES.FILE.BUN_LOCK]: "{ packages: [", [DEPENDENCIES.FILE.PACKAGE_JSON]: "{}" })

    expect(() => readDependencies(root)).toThrow(`${DEPENDENCIES.FILE.BUN_LOCK} is not valid JSONC`)
  })

  it("refuses a bun.lock without the list of packages", () => {
    const root = createContentDirectory({ [DEPENDENCIES.FILE.BUN_LOCK]: "{}", [DEPENDENCIES.FILE.PACKAGE_JSON]: "{}" })

    expect(() => readDependencies(root)).toThrow("packages")
  })
})

describe(readScriptTools, () => {
  it("reads every bunx call with an exact version, scoped or not, and skips one that runs an installed binary", () => {
    expect(
      readScriptTools({
        fmt: "bunx vp fmt",
        sbom: `bunx ${CDXGEN}@${CDXGEN_VERSION} . && bunx --bun skills@1.9.0-beta.1 list`,
        test: "vp test",
      }),
    ).toStrictEqual([
      { name: CDXGEN, package: CDXGEN, spec: CDXGEN_VERSION, version: CDXGEN_VERSION },
      { name: "skills", package: "skills", spec: "1.9.0-beta.1", version: "1.9.0-beta.1" },
    ])
  })
})

describe("isRange and isUpdatedByCommand", () => {
  it("treats a caret or tilde range as one the update command may move", () => {
    expect(isRange("^1.0.0")).toBe(true)
    expect(isRange("~1.0.0")).toBe(true)
    expect(isRange("1.0.0")).toBe(false)
    expect(isRange(`npm:${VITE_CORE}@8.3.8000`)).toBe(false)
  })

  it("lets the update command move a range and Vite+ itself, and leaves every other pin to a person", () => {
    expect(isUpdatedByCommand({ name: RESEND, spec: "^6.39.0" })).toBe(true)
    expect(isUpdatedByCommand({ name: DEPENDENCIES.VITE_PLUS, spec: "1.7.0" })).toBe(true)
    expect(isUpdatedByCommand({ name: "better-auth", spec: "1.7.27" })).toBe(false)
  })
})

describe(isNewer, () => {
  it("compares the major, minor and patch numbers in turn", () => {
    expect(isNewer({ candidate: "2.0.0", current: "1.9.9" })).toBe(true)
    expect(isNewer({ candidate: "1.10.0", current: "1.9.9" })).toBe(true)
    expect(isNewer({ candidate: "1.9.10", current: "1.9.9" })).toBe(true)
    expect(isNewer({ candidate: "1.9.8", current: "1.9.9" })).toBe(false)
    expect(isNewer({ candidate: "1.9.9", current: "1.9.9" })).toBe(false)
  })

  it("counts the release as newer than its prerelease, and not the other way round", () => {
    expect(isNewer({ candidate: "0.1.0", current: "0.1.0-beta.5" })).toBe(true)
    expect(isNewer({ candidate: "0.1.0-beta.6", current: "0.1.0" })).toBe(false)
    expect(isNewer({ candidate: "0.1.0-beta.4", current: "0.1.0-beta.5" })).toBe(false)
  })

  it("compares two prereleases of one version by their numbers", () => {
    expect(isNewer({ candidate: "0.1.0-beta.10", current: "0.1.0-beta.9" })).toBe(true)
    expect(isNewer({ candidate: "0.1.0-rc.1", current: "0.1.0-beta.9" })).toBe(true)
  })

  it("reports any other version when either one is not semver", () => {
    expect(isNewer({ candidate: "next", current: "1.0.0" })).toBe(true)
    expect(isNewer({ candidate: "next", current: "next" })).toBe(false)
  })
})

describe(readMinimumReleaseAge, () => {
  it("reads the minimum release age in seconds from the install table of bunfig.toml", () => {
    const root = createContentDirectory({
      [DEPENDENCIES.FILE.BUNFIG]: `[install]\nfrozenLockfile = false\nminimumReleaseAge = ${THREE_DAYS}\n`,
    })

    expect(readMinimumReleaseAge(root)).toBe(THREE_DAYS)
  })

  it("fails when bunfig.toml sets no minimum release age under [install]", () => {
    const root = createContentDirectory({ [DEPENDENCIES.FILE.BUNFIG]: `[test]\nminimumReleaseAge = ${THREE_DAYS}\n` })

    expect(() => readMinimumReleaseAge(root)).toThrow(`${DEPENDENCIES.FILE.BUNFIG} sets no minimumReleaseAge in seconds under [install]`)
  })

  it("reads the repository's own bunfig.toml", () => {
    expect(readMinimumReleaseAge(".")).toBeGreaterThan(0)
  })
})

describe(settledVersion, () => {
  it("returns the latest version once it is older than the minimum release age", () => {
    expect(
      settledVersion({
        name: SDK,
        packument: packument({ latest: "1.4.0", time: { "1.3.0": SETTLED, "1.4.0": SETTLED } }),
        releasedBy: RELEASED_BY,
      }),
    ).toBe("1.4.0")
  })

  it("falls back to the newest stable version old enough while the latest one is too new", () => {
    const versions = { "1.2.0": SETTLED, "1.3.0": SETTLED, "1.3.1-beta.1": SETTLED, "1.4.0": FRESH, "2.0.0-rc.1": SETTLED }

    expect(settledVersion({ name: SDK, packument: packument({ latest: "1.4.0", time: versions }), releasedBy: RELEASED_BY })).toBe("1.3.0")
  })

  it("picks the highest version, not the one published last, when a backport follows a newer release", () => {
    const publishedInOrder = Object.fromEntries([
      ["1.3.0", SETTLED],
      ["1.2.9", SETTLED],
    ])

    expect(settledVersion({ name: SDK, packument: packument({ latest: "1.3.0", time: publishedInOrder }), releasedBy: RELEASED_BY })).toBe(
      "1.3.0",
    )
  })

  it("keeps a prerelease that the latest tag points at", () => {
    expect(
      settledVersion({
        name: SDK,
        packument: packument({ latest: "0.1.0-beta.6", time: { "0.1.0-beta.5": SETTLED, "0.1.0-beta.6": SETTLED } }),
        releasedBy: RELEASED_BY,
      }),
    ).toBe("0.1.0-beta.6")
  })

  it("fails when every release is too new", () => {
    expect(() =>
      settledVersion({ name: SDK, packument: packument({ latest: "1.0.0", time: { "1.0.0": FRESH } }), releasedBy: RELEASED_BY }),
    ).toThrow(`${SDK} has no release published before 2026-12-09T12:00:00.000Z`)
  })
})

describe(latestVersion, () => {
  it("reads the newest version of a package older than the minimum release age from the npm registry", async () => {
    vi.setSystemTime(NOW)
    const fetch = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(Response.json(packument({ latest: "1.4.0", time: { "1.3.0": SETTLED, "1.4.0": FRESH } })))

    await expect(latestVersion(THREE_DAYS)(SDK)).resolves.toBe("1.3.0")
    expect(fetch).toHaveBeenCalledWith(`${DEPENDENCIES.NPM_REGISTRY}/${SDK}`)
  })

  it("fails when no release of the package is old enough", async () => {
    vi.setSystemTime(NOW)
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(packument({ latest: "1.0.0", time: { "1.0.0": FRESH } })))

    await expect(latestVersion(THREE_DAYS)(SDK)).rejects.toThrow(`${SDK} has no release published before 2026-12-09T12:00:00.000Z`)
  })

  it("fails when the registry does not answer with the package", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response("", { status: HTTP.STATUS.NOT_FOUND }))

    await expect(latestVersion(THREE_DAYS)(SDK)).rejects.toThrow(
      `${DEPENDENCIES.NPM_REGISTRY} answered ${HTTP.STATUS.NOT_FOUND} for ${SDK}`,
    )
  })
})

describe(packageRelease, () => {
  it("reads when a locked version was published, under the package's own name", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      Response.json(packument({ latest: "1.4.0", time: { "1.3.0": SETTLED, "1.4.0": FRESH } })),
    )

    await expect(packageRelease(`${SDK}@1.3.0`)).resolves.toStrictEqual({ name: SDK, published: SETTLED, resolved: `${SDK}@1.3.0` })
  })

  it("refuses a version that the registry does not list", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(Response.json(packument({ latest: "1.4.0", time: { "1.4.0": FRESH } })))

    await expect(packageRelease(`${SDK}@1.3.0`)).rejects.toThrow(
      `${DEPENDENCIES.NPM_REGISTRY} does not say when ${SDK}@1.3.0 was published`,
    )
  })
})

describe(lockedPackages, () => {
  it("lists every locked version once, however many packages need it", () => {
    const source = `{ "packages": { "${RESEND}": ["${RESEND}@6.40.1", ""], "${SDK}/${RESEND}": ["${RESEND}@6.40.1", ""], "${SDK}": ["${SDK}@1.3.2", ""], } }`

    expect(lockedPackages(source)).toStrictEqual([`${RESEND}@6.40.1`, `${SDK}@1.3.2`])
  })
})

describe(readReleaseAgeExcludes, () => {
  it("reads the packages that may be younger than the minimum release age", () => {
    const root = createContentDirectory({
      [DEPENDENCIES.FILE.BUNFIG]: `[install]\nminimumReleaseAge = ${THREE_DAYS}\nminimumReleaseAgeExcludes = ["${RESEND}", "${SDK}"]\n`,
    })

    expect(readReleaseAgeExcludes(root)).toStrictEqual([RESEND, SDK])
  })

  it("reads none when bunfig.toml names none", () => {
    expect(readReleaseAgeExcludes(createContentDirectory({ [DEPENDENCIES.FILE.BUNFIG]: "[install]\n" }))).toStrictEqual([])
  })
})

describe(outdatedDependencies, () => {
  it("returns the dependencies with a newer release, asking the registry under each real package name", async () => {
    const latest = new Map([
      [RESEND, "6.41.0"],
      [SDK, "1.3.2"],
      [VITE_CORE, "8.4.0000"],
      [DEPENDENCIES.VITE_PLUS, "1.8.0"],
    ])
    const latestOf = vi.fn<(name: string) => Promise<string>>((name) => Promise.resolve(testingZodSchemas.text.parse(latest.get(name))))
    const dependencies = [
      dependency({}),
      dependency({ name: SDK, package: SDK, spec: "1.3.2", version: "1.3.2" }),
      dependency({ name: VITE, package: VITE_CORE, spec: `npm:${VITE_CORE}@8.3.8000`, version: "8.3.8000" }),
      dependency({ name: DEPENDENCIES.VITE_PLUS, package: DEPENDENCIES.VITE_PLUS, spec: "1.7.0", version: "1.7.0" }),
    ]

    await expect(outdatedDependencies({ dependencies, latestOf })).resolves.toStrictEqual([
      { ...dependency({}), latest: "6.41.0" },
      {
        ...dependency({ name: DEPENDENCIES.VITE_PLUS, package: DEPENDENCIES.VITE_PLUS, spec: "1.7.0", version: "1.7.0" }),
        latest: "1.8.0",
      },
    ])
    expect(latestOf).not.toHaveBeenCalledWith(VITE_CORE)
  })
})
