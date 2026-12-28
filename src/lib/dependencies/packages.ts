import { type ParseError, parse } from "jsonc-parser"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import type * as zod from "zod"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { TIME } from "~/src/modules/_core/constants/time"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"
import { dependenciesZodSchemas } from "~/src/modules/_core/zod/dependencies"

import { firstDifference } from "~/src/lib/collections/sort-order"

const VITE_PLUS_BUNDLED: ReadonlySet<string> = new Set(["vite", "vitest"])
const RANGE_SPEC = /^[\^~]/u
const SCRIPT_TOOL = /\bbunx (?:--bun )?(?<name>@?[\w.-]+(?:\/[\w.-]+)?)@(?<version>\d+\.\d+\.\d+[\w.-]*)/gu
const VERSION_SEPARATOR = "@"
const SEMVER = /^(?<major>\d+)\.(?<minor>\d+)\.(?<patch>\d+)(?<prerelease>-.+)?$/u
const MINIMUM_RELEASE_AGE = /^\[install\][^[]*?^minimumReleaseAge = (?<seconds>\d+)$/mu
const RELEASE_AGE_EXCLUDES = /^minimumReleaseAgeExcludes = (?<names>\[[^\]]*\])$/mu

const parseManifest = (source: string): zod.infer<typeof dependenciesZodSchemas.manifest> => {
  const manifest: unknown = JSON.parse(source)

  return dependenciesZodSchemas.manifest.parse(manifest)
}

export const readManifest = (root: string): zod.infer<typeof dependenciesZodSchemas.manifest> =>
  parseManifest(readFileSync(join(root, DEPENDENCIES.FILE.PACKAGE_JSON), "utf8"))

const parseBunLock = (source: string): zod.infer<typeof dependenciesZodSchemas.bunLock> => {
  const errors: ParseError[] = []
  const value: unknown = parse(source, errors, { allowTrailingComma: true })

  const [error] = errors

  if (error) {
    throw new Error(`${DEPENDENCIES.FILE.BUN_LOCK} is not valid JSONC`)
  }

  return dependenciesZodSchemas.bunLock.parse(value)
}

export const lockedPackages = (source: string): string[] => [
  ...new Set(Object.values(parseBunLock(source).packages).map(([resolved]) => resolved)),
]

const readResolved = (resolved: string): Pick<Dependencies["dependency"], "package" | "version"> => {
  const separator = resolved.lastIndexOf(VERSION_SEPARATOR)

  return { package: resolved.slice(0, separator), version: resolved.slice(separator + 1) }
}

export const readScriptTools = (scripts: Readonly<Record<string, string>>): Dependencies["dependency"][] =>
  Object.values(scripts)
    .flatMap((script) => Array.from(script.matchAll(SCRIPT_TOOL), (match) => dependenciesZodSchemas.scriptTool.parse(match.groups)))
    .map(({ name, version }) => ({ name, package: name, spec: version, version }))

export const scriptReleases = (manifest: string): string[] =>
  readScriptTools(parseManifest(manifest).scripts).map(({ name, version }) => `${name}${VERSION_SEPARATOR}${version}`)

export const readDependencies = (root: string): Dependencies["dependency"][] => {
  const { dependencies, devDependencies, scripts } = readManifest(root)
  const { packages } = parseBunLock(readFileSync(join(root, DEPENDENCIES.FILE.BUN_LOCK), "utf8"))

  const installed = Object.entries({ ...dependencies, ...devDependencies }).map(([name, spec]) => {
    const [resolved] = packages[name] ?? []

    if (resolved) {
      const locked = readResolved(resolved)

      return { name, package: locked.package, spec, version: locked.version }
    }

    throw new Error(`${DEPENDENCIES.FILE.BUN_LOCK} has no entry for ${name}; run bun install`)
  })

  return [...installed, ...readScriptTools(scripts)].toSorted((left, right) => left.name.localeCompare(right.name))
}

export const isRange = (spec: string): boolean => RANGE_SPEC.test(spec)

export const isUpdatedByCommand = ({ name, spec }: Pick<Dependencies["dependency"], "name" | "spec">): boolean =>
  isRange(spec) || name === DEPENDENCIES.VITE_PLUS

export const isNewer = ({ candidate, current }: { readonly candidate: string; readonly current: string }): boolean => {
  const next = dependenciesZodSchemas.semver.safeParse(SEMVER.exec(candidate)?.groups)
  const now = dependenciesZodSchemas.semver.safeParse(SEMVER.exec(current)?.groups)

  if (!next.success || !now.success) {
    return candidate !== current
  }

  const order = firstDifference(next.data.major - now.data.major, next.data.minor - now.data.minor, next.data.patch - now.data.patch)

  if (order !== 0) {
    return order > 0
  }

  return Boolean(now.data.prerelease) && !next.data.prerelease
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
  const source = readFileSync(join(root, DEPENDENCIES.FILE.BUNFIG), "utf8")
  const age = dependenciesZodSchemas.releaseAge.safeParse(MINIMUM_RELEASE_AGE.exec(source)?.groups)

  if (age.success) {
    return age.data.seconds
  }

  throw new Error(`${DEPENDENCIES.FILE.BUNFIG} sets no minimumReleaseAge in seconds under [install]`)
}

export const readReleaseAgeExcludes = (root: string): string[] => {
  const { names = "[]" } = RELEASE_AGE_EXCLUDES.exec(readFileSync(join(root, DEPENDENCIES.FILE.BUNFIG), "utf8"))?.groups ?? {}

  return dependenciesZodSchemas.packageNames.parse(JSON.parse(names))
}

const isStable = (version: string): boolean => (SEMVER.exec(version)?.groups?.["prerelease"] ?? "").length === 0

export const settledVersion = ({
  name,
  packument,
  releasedBy,
}: {
  readonly name: string
  readonly packument: zod.infer<typeof dependenciesZodSchemas.packument>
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

const readPackument = async (name: string): Promise<zod.infer<typeof dependenciesZodSchemas.packument>> => {
  const response = await fetch(`${DEPENDENCIES.NPM_REGISTRY}/${name}`)

  if (response.ok) {
    return dependenciesZodSchemas.packument.parse(await response.json())
  }

  throw new Error(`${DEPENDENCIES.NPM_REGISTRY} answered ${response.status} for ${name}`)
}

export const latestVersion =
  (minimumReleaseAge: number): Dependencies["latestVersion"] =>
  async (name) =>
    settledVersion({
      name,
      packument: await readPackument(name),
      releasedBy: Date.now() - minimumReleaseAge * TIME.MILLISECONDS_PER_SECOND,
    })

export const packageRelease = async (resolved: string) => {
  const locked = readResolved(resolved)
  const { time } = await readPackument(locked.package)
  const published = time[locked.version]

  if (published) {
    return { name: locked.package, published, resolved }
  }

  throw new Error(`${DEPENDENCIES.NPM_REGISTRY} does not say when ${resolved} was published`)
}

const withLatest = ({
  dependency,
  latest,
}: {
  readonly dependency: Dependencies["dependency"]
  readonly latest: string
}): Dependencies["outdatedDependency"] => ({
  ...dependency,
  latest,
})

export const outdatedDependencies = async ({
  dependencies,
  latestOf,
}: {
  readonly dependencies: readonly Dependencies["dependency"][]
  readonly latestOf: Dependencies["latestVersion"]
}): Promise<Dependencies["outdatedDependency"][]> => {
  const checked = await Promise.all(
    dependencies
      .filter(({ name }) => !VITE_PLUS_BUNDLED.has(name))
      .map(async (dependency) => withLatest({ dependency, latest: await latestOf(dependency.package) })),
  )

  return checked.filter(({ latest, version }) => isNewer({ candidate: latest, current: version }))
}
