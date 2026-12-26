import { type ParseError, parse } from "jsonc-parser"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import * as zod from "zod"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

import { firstDifference } from "~/src/lib/collections/sort-order"

export const BUNFIG = "bunfig.toml"
export const PACKAGE_JSON = "package.json"
export const BUN_LOCK = "bun.lock"
export const NPM_REGISTRY = "https://registry.npmjs.org"
export const VITE_PLUS = "vite-plus"
export const VITE_PLUS_BUNDLED: readonly string[] = ["vite", "vitest"]
export const UPDATES_ISSUE_TITLE = "Dependency and skills updates available"
export const UPDATES_REPORT_MODE = { FIND: "find", ISSUE: "issue" } as const

const RANGE_SPEC = /^[\^~]/u
const SCRIPT_TOOL = /\bbunx (?:--bun )?(?<name>@?[\w.-]+(?:\/[\w.-]+)?)@(?<version>\d+\.\d+\.\d+[\w.-]*)/gu
const VERSION_SEPARATOR = "@"
const SEMVER = /^(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)(?<prerelease>-.+)?$/u
const MINIMUM_RELEASE_AGE = /^\[install\][^[]*?^minimumReleaseAge = (?<seconds>\d+)$/mu
const RELEASE_AGE_EXCLUDES = /^minimumReleaseAgeExcludes = (?<names>\[[^\]]*\])$/mu

const specsSchema = zod.record(zod.string(), zod.string()).default({})
const manifestSchema = zod.object({ dependencies: specsSchema, devDependencies: specsSchema, scripts: specsSchema })
const scriptToolSchema = zod.object({ name: zod.string(), version: zod.string() })
const lockedPackageSchema = zod.tuple([zod.string()], zod.unknown())
const bunLockSchema = zod.object({ packages: zod.record(zod.string(), lockedPackageSchema) })
const packumentSchema = zod.object({
  "dist-tags": zod.object({ latest: zod.string() }),
  time: zod.record(zod.string(), zod.string()),
})
const packageNamesSchema = zod.array(zod.string())
const releaseAgeSchema = zod.object({ seconds: zod.coerce.number().int().positive() })
const semverSchema = zod.object({
  major: zod.coerce.number(),
  minor: zod.coerce.number(),
  patch: zod.coerce.number(),
  prerelease: zod.string().default(""),
})

export interface Dependency {
  readonly name: string
  readonly package: string
  readonly spec: string
  readonly version: string
}

export interface OutdatedDependency extends Dependency {
  readonly latest: string
}

export interface PackageRelease {
  readonly name: string
  readonly published: string
  readonly resolved: string
}

export type LatestVersion = (name: string) => Promise<string>

const parseManifest = (source: string): zod.infer<typeof manifestSchema> => {
  const manifest: unknown = JSON.parse(source)

  return manifestSchema.parse(manifest)
}

export const readManifest = (root: string): zod.infer<typeof manifestSchema> =>
  parseManifest(readFileSync(join(root, PACKAGE_JSON), "utf8"))

const parseBunLock = (source: string): zod.infer<typeof bunLockSchema> => {
  const errors: ParseError[] = []
  const value: unknown = parse(source, errors, { allowTrailingComma: true })

  const [error] = errors

  if (error) {
    throw new Error(`${BUN_LOCK} is not valid JSONC`)
  }

  return bunLockSchema.parse(value)
}

export const lockedPackages = (source: string): string[] => [
  ...new Set(Object.values(parseBunLock(source).packages).map(([resolved]) => resolved)),
]

const readResolved = (resolved: string): Pick<Dependency, "package" | "version"> => {
  const separator = resolved.lastIndexOf(VERSION_SEPARATOR)

  return { package: resolved.slice(0, separator), version: resolved.slice(separator + 1) }
}

export const readScriptTools = (scripts: Readonly<Record<string, string>>): Dependency[] =>
  Object.values(scripts)
    .flatMap((script) => Array.from(script.matchAll(SCRIPT_TOOL), (match) => scriptToolSchema.parse(match.groups)))
    .map(({ name, version }) => ({ name, package: name, spec: version, version }))

export const scriptReleases = (manifest: string): string[] =>
  readScriptTools(parseManifest(manifest).scripts).map(({ name, version }) => `${name}${VERSION_SEPARATOR}${version}`)

export const readDependencies = (root: string): Dependency[] => {
  const { dependencies, devDependencies, scripts } = readManifest(root)
  const { packages } = parseBunLock(readFileSync(join(root, BUN_LOCK), "utf8"))

  const installed = Object.entries({ ...dependencies, ...devDependencies }).map(([name, spec]) => {
    const [resolved = ""] = packages[name] ?? []

    if (resolved === "") {
      throw new Error(`${BUN_LOCK} has no entry for ${name}; run bun install`)
    }

    const locked = readResolved(resolved)

    return { name, package: locked.package, spec, version: locked.version }
  })

  return [...installed, ...readScriptTools(scripts)].toSorted((left, right) => left.name.localeCompare(right.name))
}

export const isRange = (spec: string): boolean => RANGE_SPEC.test(spec)

export const isUpdatedByCommand = ({ name, spec }: Pick<Dependency, "name" | "spec">): boolean => isRange(spec) || name === VITE_PLUS

export const isNewer = ({ candidate, current }: { readonly candidate: string; readonly current: string }): boolean => {
  const next = semverSchema.safeParse(SEMVER.exec(candidate)?.groups)
  const now = semverSchema.safeParse(SEMVER.exec(current)?.groups)

  if (!next.success || !now.success) {
    return candidate !== current
  }

  const order = firstDifference(next.data.major - now.data.major, next.data.minor - now.data.minor, next.data.patch - now.data.patch)

  if (order !== 0) {
    return order > 0
  }

  return now.data.prerelease !== "" && next.data.prerelease === ""
}

export const newestVersion = ([first = "", ...rest]: readonly string[]): string => {
  let newest = first

  for (const version of rest) {
    if (isNewer({ candidate: version, current: newest })) {
      newest = version
    }
  }

  return newest
}

export const readMinimumReleaseAge = (root: string): number => {
  const source = readFileSync(join(root, BUNFIG), "utf8")
  const age = releaseAgeSchema.safeParse(MINIMUM_RELEASE_AGE.exec(source)?.groups)

  if (age.success) {
    return age.data.seconds
  }

  throw new Error(`${BUNFIG} sets no minimumReleaseAge in seconds under [install]`)
}

export const readReleaseAgeExcludes = (root: string): string[] => {
  const { names = "[]" } = RELEASE_AGE_EXCLUDES.exec(readFileSync(join(root, BUNFIG), "utf8"))?.groups ?? {}

  return packageNamesSchema.parse(JSON.parse(names))
}

const isStable = (version: string): boolean => (SEMVER.exec(version)?.groups?.["prerelease"] ?? "").length === 0

export const settledVersion = ({
  name,
  packument,
  releasedBy,
}: {
  readonly name: string
  readonly packument: zod.infer<typeof packumentSchema>
  readonly releasedBy: number
}): string => {
  const { latest } = packument["dist-tags"]
  const released = Object.entries(packument.time)
    .filter(
      ([version]) => SEMVER.test(version) && !isNewer({ candidate: version, current: latest }) && (version === latest || isStable(version)),
    )
    .filter(([, published]) => Date.parse(published) <= releasedBy)
    .map(([version]) => version)

  if (released.length === 0) {
    throw new Error(`${name} has no release published before ${new Date(releasedBy).toISOString()}`)
  }

  return newestVersion(released)
}

const readPackument = async (name: string): Promise<zod.infer<typeof packumentSchema>> => {
  const response = await fetch(`${NPM_REGISTRY}/${name}`)

  if (response.ok) {
    return packumentSchema.parse(await response.json())
  }

  throw new Error(`${NPM_REGISTRY} answered ${response.status} for ${name}`)
}

export const latestVersion =
  (minimumReleaseAge: number): LatestVersion =>
  async (name) =>
    settledVersion({
      name,
      packument: await readPackument(name),
      releasedBy: Date.now() - minimumReleaseAge * MILLISECONDS_PER_SECOND,
    })

export const packageRelease = async (resolved: string): Promise<PackageRelease> => {
  const locked = readResolved(resolved)
  const { time } = await readPackument(locked.package)
  const published = time[locked.version] ?? ""

  if (published === "") {
    throw new Error(`${NPM_REGISTRY} does not say when ${resolved} was published`)
  }

  return { name: locked.package, published, resolved }
}

const withLatest = ({ dependency, latest }: { readonly dependency: Dependency; readonly latest: string }): OutdatedDependency => ({
  ...dependency,
  latest,
})

export const outdatedDependencies = async ({
  dependencies,
  latestOf,
}: {
  readonly dependencies: readonly Dependency[]
  readonly latestOf: LatestVersion
}): Promise<OutdatedDependency[]> => {
  const checked = await Promise.all(
    dependencies
      .filter(({ name }) => !VITE_PLUS_BUNDLED.includes(name))
      .map(async (dependency) => withLatest({ dependency, latest: await latestOf(dependency.package) })),
  )

  return checked.filter(({ latest, version }) => isNewer({ candidate: latest, current: version }))
}
