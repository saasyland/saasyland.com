import { spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, posix } from "node:path"
import process from "node:process"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { OPTIONAL_FEATURE } from "~/src/modules/_core/constants/optional-feature"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import type { Checks } from "~/src/modules/_core/types/checks"
import type { OptionalFeature } from "~/src/modules/_core/types/optional-feature"
import { checksZodSchemas } from "~/src/modules/_core/zod/checks"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { pruneProject } from "~/src/lib/features/prune-references"
import { referencesOf, scriptsOf, stepsOf } from "~/src/lib/features/prune-scripts"
import { runCommand, runProgram, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const MESSAGES = "messages"
const MESSAGE_EXTENSION = ".json"
const GENERATED = ":(attr:linguist-generated)"
const INSTALLED_PACKAGES = "node_modules"
const BINARIES = ".bin"
const DERIVED_SCRIPTS = ["generate:cn", "generate:routes"]
const TYPE_CHECK = ["run", "check:types"]
const FORMAT = ["x", "vp", "fmt"]
const TRANSLATION_CHECK = ["run", "check:i18n"]

interface FeatureRemoval {
  readonly kept: readonly string[]
  readonly problems: readonly OptionalFeature["pruneProblem"][]
  readonly removed: readonly OptionalFeature["name"][]
  readonly sources: ReadonlyMap<string, string>
}

interface ProjectSource {
  readonly generated: ReadonlySet<string>
  readonly read: (file: string) => string
}

export const removedFeatures = (features: readonly OptionalFeature["name"][]): OptionalFeature["name"][] => {
  const removed = new Set(features)
  const dependents = Object.values(OPTIONAL_FEATURE.NAME).filter(
    (feature) => !removed.has(feature) && OPTIONAL_FEATURE.LIST[feature].requires.some((required) => removed.has(required)),
  )

  return dependents.length === 0 ? features.toSorted(codeUnitOrder) : removedFeatures([...features, ...dependents])
}

export const isInFootprint = ({
  features,
  file,
}: {
  readonly features: readonly OptionalFeature["name"][]
  readonly file: string
}): boolean => features.some((feature) => OPTIONAL_FEATURE.LIST[feature].files.some((glob) => posix.matchesGlob(file, glob)))

export const removedNames = (features: readonly OptionalFeature["name"][]): Map<string, string[]> =>
  new Map(
    [
      ...Map.groupBy(
        features.flatMap((feature) => Object.entries<readonly string[]>(OPTIONAL_FEATURE.LIST[feature].names)),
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
  readonly features: readonly OptionalFeature["name"][]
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

export const problemLines = (problems: readonly OptionalFeature["pruneProblem"][]): string[] =>
  problems.map(({ column, file, line, reason }) => `${file}:${line}:${column}: ${reason}`)

export const danglingScripts = ({
  scriptTargets: { isBinary, isGone },
  source,
}: {
  readonly scriptTargets: Checks["scriptTargets"]
  readonly source: string
}): string[] => {
  const scripts = scriptsOf(source)
  const steps = Object.entries(scripts).flatMap(([name, command]) =>
    stepsOf(command).map((step): [string, OptionalFeature["scriptReferences"]] => [name, referencesOf({ directory: ".", step })]),
  )
  const goneFiles = steps.flatMap(([name, { files }]) =>
    files
      .filter((file) => isGone(file))
      .map((file) => `${DEPENDENCIES.FILE.PACKAGE_JSON}: \`${name}\` names ${file}, which the removed features delete`),
  )
  const unknownRuns = steps.flatMap(([name, { runs }]) =>
    runs
      .filter((script) => !Object.hasOwn(scripts, script) && !isBinary(script))
      .map(
        (script) =>
          `${DEPENDENCIES.FILE.PACKAGE_JSON}: \`${name}\` runs \`${script}\`, which is neither one of its scripts nor an installed binary`,
      ),
  )

  return [...goneFiles, ...unknownRuns]
}

const gitFiles = ({ pathspecs, root }: { pathspecs: readonly string[]; root: string }): string[] => {
  const { stdout } = spawnSync(
    systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate", "--", ...pathspecs],
    {
      cwd: root,
      encoding: "utf8",
    },
  )

  return stdout.split("\0").filter((file) => Boolean(file) && existsSync(join(root, file)))
}

interface ProjectCopy {
  readonly copy: string
  readonly removal: FeatureRemoval
  readonly root: string
}

const copyProject = ({ copy, removal: { kept, sources }, root }: ProjectCopy): void => {
  for (const file of kept) {
    mkdirSync(posix.dirname(join(copy, file)), { recursive: true })
    cpSync(join(root, file), join(copy, file))
  }

  for (const [file, source] of sources) {
    writeFileSync(join(copy, file), source)
  }

  symlinkSync(join(root, INSTALLED_PACKAGES), join(copy, INSTALLED_PACKAGES))
}

const siteChecks = ({ copy, removal }: Omit<ProjectCopy, "root">): boolean =>
  DERIVED_SCRIPTS.every((script) => runCommand({ args: ["run", script], command: process.execPath, cwd: copy }).status === 0) &&
  runCommand({ args: [...FORMAT, ...removal.sources.keys()], command: process.execPath, cwd: copy }).status === 0 &&
  runCommand({ args: TYPE_CHECK, command: process.execPath, cwd: copy }).status === 0 &&
  runCommand({ args: TRANSLATION_CHECK, command: process.execPath, cwd: copy }).status === 0

const checkScenario = ({
  files,
  project,
  root,
  scenario,
}: {
  readonly files: readonly string[]
  readonly project: ProjectSource
  readonly root: string
  readonly scenario: OptionalFeature["scenario"]
}): boolean => {
  const removal = featureRemoval({ features: OPTIONAL_FEATURE.SCENARIO_FEATURES[scenario], files, projectSource: project })

  console.log(
    `check:features ${scenario}: without ${removal.removed.join(", ")}; ${files.length - removal.kept.length} files deleted, ${removal.sources.size} files pruned, ${removal.problems.length} references left that cannot be pruned`,
  )

  const projectFiles = new Set(files)
  const kept = new Set(removal.kept)
  const dangling = danglingScripts({
    scriptTargets: {
      isBinary: (name) => existsSync(join(root, INSTALLED_PACKAGES, BINARIES, name)),
      isGone: (file) => projectFiles.has(file) && !kept.has(file),
    },
    source: removal.sources.get(DEPENDENCIES.FILE.PACKAGE_JSON) ?? project.read(DEPENDENCIES.FILE.PACKAGE_JSON),
  })

  const problems = [...problemLines(removal.problems), ...dangling]
  const [problem] = problems

  if (problem) {
    console.error(problems.join("\n"))
  }

  using copy = mkdtempDisposableSync(join(tmpdir(), `check-features-${scenario}-`))
  copyProject({ copy: copy.path, removal, root })

  return siteChecks({ copy: copy.path, removal }) && problems.length === 0
}

export const checkFeatures = (root = process.cwd()): void => {
  const requested = scriptArguments().map((scenario) => checksZodSchemas.scenario.parse(scenario))
  const files = gitFiles({ pathspecs: [], root })
  const project: ProjectSource = {
    generated: new Set(gitFiles({ pathspecs: [GENERATED], root })),
    read: (file) => readFileSync(join(root, file), "utf8"),
  }
  const scenarios = requested.length === 0 ? Object.values(OPTIONAL_FEATURE.SCENARIO) : requested
  const failures = scenarios.filter((scenario) => !checkScenario({ files, project, root, scenario })).map((scenario) => `in ${scenario}`)
  const [failure] = failures

  if (failure) {
    console.error(`check:features: the site does not check ${failures.join(", ")}`)
    process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
  }
}

runProgram({ main: checkFeatures, meta: import.meta })
