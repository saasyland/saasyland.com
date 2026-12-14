import { type ParseError, parse } from "jsonc-parser"
import { readFileSync } from "node:fs"
import { join, posix } from "node:path"
import * as zod from "zod"

import { SONAR_TOOL_DIRECTORY } from "../src/data/sonar.ts"
import { MILLISECONDS_PER_SECOND } from "../src/lib/duration.ts"
import { firstDifference } from "../src/lib/sort-order.ts"

export const BUNFIG = "bunfig.toml"
export const PACKAGE_JSON = "package.json"
export const BUN_LOCK = "bun.lock"
export const NPM_REGISTRY = "https://registry.npmjs.org"
export const VITE_PLUS = "vite-plus"
export const VITE_PLUS_BUNDLED: readonly string[] = ["vite", "vitest"]
export const TOOL_PACKAGES: readonly string[] = [SONAR_TOOL_DIRECTORY]

const RANGE_SPEC = /^[\^~]/u
const SCRIPT_TOOL = /\bbunx (?:--bun )?(?<name>@?[\w.-]+(?:\/[\w.-]+)?)@(?<version>\d+\.\d+\.\d+[\w.-]*)/gu
const VERSION_SEPARATOR = "@"
const SEMVER = /^(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)(?<prerelease>-.+)?$/u
const MINIMUM_RELEASE_AGE = /^\[install\][^[]*?^minimumReleaseAge = (?<seconds>\d+)$/mu

const specsSchema = zod.record(zod.string(), zod.string()).default({})
const manifestSchema = zod.object({ dependencies: specsSchema, devDependencies: specsSchema, scripts: specsSchema })
const scriptToolSchema = zod.object({ name: zod.string(), version: zod.string() })
const lockedPackageSchema = zod.tuple([zod.string()], zod.unknown())
const bunLockSchema = zod.object({ packages: zod.record(zod.string(), lockedPackageSchema) })
const packumentSchema = zod.object({
  "dist-tags": zod.object({ latest: zod.string() }),
  time: zod.record(zod.string(), zod.string()),
})
const releaseAgeSchema = zod.object({ seconds: zod.coerce.number().int().positive() })
const semverSchema = zod.object({
  major: zod.coerce.number(),
  minor: zod.coerce.number(),
  patch: zod.coerce.number(),
  prerelease: zod.string().optional(),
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

export type LatestVersion = (name: string) => Promise<string>

export const readManifest = (root: string): zod.infer<typeof manifestSchema> => {
  const manifest: unknown = JSON.parse(readFileSync(join(root, PACKAGE_JSON), "utf8"))

  return manifestSchema.parse(manifest)
}

const readBunLock = (root: string): zod.infer<typeof bunLockSchema> => {
  const errors: ParseError[] = []
  const value: unknown = parse(readFileSync(join(root, BUN_LOCK), "utf8"), errors, { allowTrailingComma: true })

  if (errors.length > 0) {
    throw new Error(`${BUN_LOCK} is not valid JSONC`)
  }

  return bunLockSchema.parse(value)
}

export const readScriptTools = (scripts: Readonly<Record<string, string>>): Dependency[] =>
  Object.values(scripts)
    .flatMap((script) => Array.from(script.matchAll(SCRIPT_TOOL), (match) => scriptToolSchema.parse(match.groups)))
    .map(({ name, version }) => ({ name, package: name, spec: version, version }))

export const readDependencies = (root: string): Dependency[] => {
  const { dependencies, devDependencies, scripts } = readManifest(root)
  const { packages } = readBunLock(root)

  const installed = Object.entries({ ...dependencies, ...devDependencies }).map(([name, spec]) => {
    const resolved = packages[name]?.[0]

    if (resolved === undefined) {
      throw new Error(`${BUN_LOCK} has no entry for ${name}; run bun install`)
    }

    const separator = resolved.lastIndexOf(VERSION_SEPARATOR)

    return { name, package: resolved.slice(0, separator), spec, version: resolved.slice(separator + 1) }
  })

  return [...installed, ...readScriptTools(scripts)].toSorted((left, right) => left.name.localeCompare(right.name))
}

export interface ToolPackage {
  readonly dependencies: readonly Dependency[]
  readonly directory: string
}

export const bunfigOption = (directory: string): string => `--config=${posix.relative(directory, BUNFIG)}`

export const readToolPackages = (root: string): ToolPackage[] =>
  TOOL_PACKAGES.map((directory) => ({ dependencies: readDependencies(join(root, directory)), directory }))

export const readRepositoryDependencies = (root: string): Dependency[] => [
  ...readDependencies(root),
  ...readToolPackages(root).flatMap(({ dependencies }) => dependencies),
]

export const isRange = (spec: string): boolean => RANGE_SPEC.test(spec)

export const isUpdatedByCommand = ({ name, spec }: Pick<Dependency, "name" | "spec">): boolean => isRange(spec) || name === VITE_PLUS

export const isNewer = (candidate: string, current: string): boolean => {
  const next = semverSchema.safeParse(SEMVER.exec(candidate)?.groups)
  const now = semverSchema.safeParse(SEMVER.exec(current)?.groups)

  if (!next.success || !now.success) {
    return candidate !== current
  }

  const order = firstDifference(next.data.major - now.data.major, next.data.minor - now.data.minor, next.data.patch - now.data.patch)

  if (order !== 0) {
    return order > 0
  }

  return now.data.prerelease !== undefined && next.data.prerelease === undefined
}

export const readMinimumReleaseAge = (root: string): number => {
  const source = readFileSync(join(root, BUNFIG), "utf8")
  const age = releaseAgeSchema.safeParse(MINIMUM_RELEASE_AGE.exec(source)?.groups)

  if (!age.success) {
    throw new Error(`${BUNFIG} sets no minimumReleaseAge in seconds under [install]`)
  }

  return age.data.seconds
}

const isStable = (version: string): boolean => SEMVER.exec(version)?.groups?.["prerelease"] === undefined

export const settledVersion = (name: string, packument: zod.infer<typeof packumentSchema>, releasedBy: number): string => {
  const { latest } = packument["dist-tags"]
  const [first, ...rest] = Object.entries(packument.time)
    .filter(([version]) => SEMVER.test(version) && !isNewer(version, latest) && (version === latest || isStable(version)))
    .filter(([, published]) => Date.parse(published) <= releasedBy)
    .map(([version]) => version)

  if (first === undefined) {
    throw new Error(`${name} has no release published before ${new Date(releasedBy).toISOString()}`)
  }

  return rest.reduce((newest, version) => (isNewer(version, newest) ? version : newest), first)
}

export const latestVersion =
  (minimumReleaseAge: number): LatestVersion =>
  async (name) => {
    const response = await fetch(`${NPM_REGISTRY}/${name}`)

    if (!response.ok) {
      throw new Error(`${NPM_REGISTRY} answered ${String(response.status)} for ${name}`)
    }

    return settledVersion(name, packumentSchema.parse(await response.json()), Date.now() - minimumReleaseAge * MILLISECONDS_PER_SECOND)
  }

const withLatest = (dependency: Dependency, latest: string): OutdatedDependency => ({ ...dependency, latest })

export const outdatedDependencies = async (dependencies: readonly Dependency[], latestOf: LatestVersion): Promise<OutdatedDependency[]> => {
  const checked = await Promise.all(
    dependencies
      .filter(({ name }) => !VITE_PLUS_BUNDLED.includes(name))
      .map(async (dependency) => withLatest(dependency, await latestOf(dependency.package))),
  )

  return checked.filter(({ latest, version }) => isNewer(latest, version))
}
