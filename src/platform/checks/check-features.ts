import { spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, posix, resolve } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runCommand, scriptArguments, systemExecutable } from "~/src/platform/executables"
import {
  FEATURE,
  FEATURES,
  FEATURE_SCENARIO,
  FEATURE_SCENARIOS,
  type Feature,
  type FeatureScenario,
} from "~/src/platform/features/features"
import { type PruneProblem, pruneProject } from "~/src/platform/features/prune-references"
import { PACKAGE_FILE, type ScriptReferences, referencesOf, scriptsOf, stepsOf } from "~/src/platform/features/prune-scripts"

import { codeUnitOrder } from "~/src/lib/sort-order"

const MESSAGES = "messages"
const MESSAGE_EXTENSION = ".json"
const GENERATED = ":(attr:linguist-generated)"
const DEPENDENCIES = "node_modules"
const BINARIES = ".bin"
const DERIVED_SCRIPTS = ["generate:cn", "generate:routes"]
const TYPE_CHECK = ["run", "check:types"]
const FORMAT = ["x", "vp", "fmt"]
const TRANSLATION_CHECK = ["run", "check:i18n"]

const scenarioSchema = zod.enum(FEATURE_SCENARIO)

export interface FeatureRemoval {
  readonly kept: readonly string[]
  readonly problems: readonly PruneProblem[]
  readonly removed: readonly Feature[]
  readonly sources: ReadonlyMap<string, string>
}

export interface ProjectSource {
  readonly generated: ReadonlySet<string>
  readonly read: (file: string) => string
}

export interface ScriptTargets {
  readonly isBinary: (name: string) => boolean
  readonly isGone: (file: string) => boolean
}

export const removedFeatures = (features: readonly Feature[]): Feature[] => {
  const dependents = Object.values(FEATURE).filter(
    (feature) => !features.includes(feature) && FEATURES[feature].requires.some((required) => features.includes(required)),
  )

  return dependents.length > 0 ? removedFeatures([...features, ...dependents]) : features.toSorted(codeUnitOrder)
}

export const isInFootprint = ({ features, file }: { readonly features: readonly Feature[]; readonly file: string }): boolean =>
  features.some((feature) => FEATURES[feature].files.some((glob) => posix.matchesGlob(file, glob)))

export const removedNames = (features: readonly Feature[]): Map<string, string[]> =>
  new Map(
    [
      ...Map.groupBy(
        features.flatMap((feature) => Object.entries(FEATURES[feature].names ?? {})),
        ([file]) => file,
      ),
    ].map(([file, entries]) => [file, entries.flatMap(([, names]) => names)]),
  )

const namespacesOf = (files: readonly string[]): Set<string> =>
  new Set(
    files
      .filter((file) => posix.dirname(posix.dirname(file)) === MESSAGES && file.endsWith(MESSAGE_EXTENSION))
      .map((file) => posix.basename(file, MESSAGE_EXTENSION)),
  )

export const removedNamespaces = ({
  deleted,
  kept,
}: {
  readonly deleted: readonly string[]
  readonly kept: readonly string[]
}): Set<string> => {
  const keptNamespaces = namespacesOf(kept)

  return new Set([...namespacesOf(deleted)].filter((namespace) => !keptNamespaces.has(namespace)))
}

export const featureRemoval = ({
  features,
  files,
  projectSource: { generated, read },
}: {
  readonly features: readonly Feature[]
  readonly files: readonly string[]
  readonly projectSource: ProjectSource
}): FeatureRemoval => {
  const removed = removedFeatures(features)
  const kept = files.filter((file) => !isInFootprint({ features: removed, file }))
  const deleted = files.filter((file) => isInFootprint({ features: removed, file }))
  const pruned = pruneProject({
    deleted: new Set(deleted),
    generated,
    kept,
    names: removedNames(removed),
    namespaces: removedNamespaces({ deleted, kept }),
    read,
  })

  return { kept: kept.filter((file) => !pruned.deleted.has(file)), problems: pruned.problems, removed, sources: pruned.sources }
}

export const problemLines = (problems: readonly PruneProblem[]): string[] =>
  problems.map(({ column, file, line, reason }) => `${file}:${String(line)}:${String(column)}: ${reason}`)

export const danglingScripts = ({
  scriptTargets: { isBinary, isGone },
  source,
}: {
  readonly scriptTargets: ScriptTargets
  readonly source: string
}): string[] => {
  const scripts = scriptsOf(source)
  const steps = Object.entries(scripts).flatMap(([name, command]) =>
    stepsOf(command).map((step): [string, ScriptReferences] => [name, referencesOf({ directory: ".", step })]),
  )
  const files = steps.flatMap(([name, { files: named }]) =>
    named.filter((file) => isGone(file)).map((file) => `${PACKAGE_FILE}: \`${name}\` names ${file}, which the removed features delete`),
  )
  const runs = steps.flatMap(([name, { runs: run }]) =>
    run
      .filter((script) => !Object.hasOwn(scripts, script) && !isBinary(script))
      .map((script) => `${PACKAGE_FILE}: \`${name}\` runs \`${script}\`, which is neither one of its scripts nor an installed binary`),
  )

  return [...files, ...runs]
}

const gitFiles = (pathspecs: readonly string[]): string[] => {
  const { stdout } = spawnSync(
    systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate", "--", ...pathspecs],
    {
      encoding: "utf8",
    },
  )

  return stdout.split("\0").filter((file) => file.length > 0 && existsSync(file))
}

const copyProject = ({
  featureRemoval: { kept, sources },
  root,
}: {
  readonly featureRemoval: FeatureRemoval
  readonly root: string
}): void => {
  for (const file of kept) {
    mkdirSync(posix.dirname(join(root, file)), { recursive: true })
    cpSync(file, join(root, file))
  }

  for (const [file, source] of sources) {
    writeFileSync(join(root, file), source)
  }

  symlinkSync(resolve(DEPENDENCIES), join(root, DEPENDENCIES))
}

const siteChecks = ({ removal, root }: { readonly removal: FeatureRemoval; readonly root: string }): boolean =>
  DERIVED_SCRIPTS.every((script) => runCommand({ args: ["run", script], command: process.execPath, cwd: root }).status === 0) &&
  runCommand({ args: [...FORMAT, ...removal.sources.keys()], command: process.execPath, cwd: root }).status === 0 &&
  runCommand({ args: TYPE_CHECK, command: process.execPath, cwd: root }).status === 0 &&
  runCommand({ args: TRANSLATION_CHECK, command: process.execPath, cwd: root }).status === 0

const checkScenario = ({
  files,
  project,
  scenario,
}: {
  readonly files: readonly string[]
  readonly project: ProjectSource
  readonly scenario: FeatureScenario
}): boolean => {
  const removal = featureRemoval({ features: FEATURE_SCENARIOS[scenario], files, projectSource: project })
  const root = mkdtempSync(join(tmpdir(), `check-features-${scenario}-`))

  console.log(
    `check:features ${scenario}: without ${removal.removed.join(", ")}; ${String(files.length - removal.kept.length)} files deleted, ${String(removal.sources.size)} files pruned, ${String(removal.problems.length)} references left that cannot be pruned`,
  )

  const projectFiles = new Set(files)
  const kept = new Set(removal.kept)
  const dangling = danglingScripts({
    scriptTargets: {
      isBinary: (name) => existsSync(join(DEPENDENCIES, BINARIES, name)),
      isGone: (file) => projectFiles.has(file) && !kept.has(file),
    },
    source: removal.sources.get(PACKAGE_FILE) ?? project.read(PACKAGE_FILE),
  })

  if (removal.problems.length > 0 || dangling.length > 0) {
    console.error([...problemLines(removal.problems), ...dangling].join("\n"))
  }

  try {
    copyProject({ featureRemoval: removal, root })

    return siteChecks({ removal, root }) && removal.problems.length === 0 && dangling.length === 0
  } finally {
    rmSync(root, { force: true, recursive: true })
  }
}

if (import.meta.main) {
  const requested = scriptArguments().map((scenario) => scenarioSchema.parse(scenario))
  const files = gitFiles([])
  const project: ProjectSource = { generated: new Set(gitFiles([GENERATED])), read: (file) => readFileSync(file, "utf8") }
  const scenarios = requested.length > 0 ? requested : Object.values(FEATURE_SCENARIO)
  const failed = scenarios.filter((scenario) => !checkScenario({ files, project, scenario }))

  if (failed.length > 0) {
    const failures = failed.map((scenario) => `in ${scenario}`).join(", ")
    console.error(`check:features: the site does not check ${failures}`)
    process.exitCode = FAILURE_EXIT_CODE
  }
}
