import { spawnSync } from "node:child_process"
import { cpSync, existsSync, mkdirSync, mkdtempDisposableSync, readFileSync, symlinkSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, posix } from "node:path"
import process from "node:process"
import * as zod from "zod"

import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { FEATURE, FEATURES, FEATURE_SCENARIO, FEATURE_SCENARIOS, type Feature, type FeatureScenario } from "~/src/lib/features/features"
import { type PruneProblem, pruneProject } from "~/src/lib/features/prune-references"
import { PACKAGE_FILE, type ScriptReferences, referencesOf, scriptsOf, stepsOf } from "~/src/lib/features/prune-scripts"
import {
  FAILURE_EXIT_CODE,
  SYSTEM_EXECUTABLE,
  runCommand,
  runProgram,
  scriptArguments,
  systemExecutable,
} from "~/src/lib/programs/executables"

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
  const removed = new Set(features)
  const dependents = Object.values(FEATURE).filter(
    (feature) => !removed.has(feature) && FEATURES[feature].requires.some((required) => removed.has(required)),
  )

  return dependents.length === 0 ? features.toSorted(codeUnitOrder) : removedFeatures([...features, ...dependents])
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
  problems.map(({ column, file, line, reason }) => `${file}:${line}:${column}: ${reason}`)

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
  const goneFiles = steps.flatMap(([name, { files }]) =>
    files.filter((file) => isGone(file)).map((file) => `${PACKAGE_FILE}: \`${name}\` names ${file}, which the removed features delete`),
  )
  const unknownRuns = steps.flatMap(([name, { runs }]) =>
    runs
      .filter((script) => !Object.hasOwn(scripts, script) && !isBinary(script))
      .map((script) => `${PACKAGE_FILE}: \`${name}\` runs \`${script}\`, which is neither one of its scripts nor an installed binary`),
  )

  return [...goneFiles, ...unknownRuns]
}

const gitFiles = ({ pathspecs, root }: { pathspecs: readonly string[]; root: string }): string[] => {
  const { stdout } = spawnSync(
    systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard", "--deduplicate", "--", ...pathspecs],
    {
      cwd: root,
      encoding: "utf8",
    },
  )

  return stdout.split("\0").filter((file) => file !== "" && existsSync(join(root, file)))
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

  symlinkSync(join(root, DEPENDENCIES), join(copy, DEPENDENCIES))
}

const siteChecks = ({ copy, removal }: Omit<ProjectCopy, "root">): boolean =>
  DERIVED_SCRIPTS.every((script) => runCommand({ args: ["run", script], command: process.execPath, cwd: copy }).status === 0) &&
  runCommand({ args: [...FORMAT, ...removal.sources.keys()], command: process.execPath, cwd: copy }).status === 0 &&
  runCommand({ args: TYPE_CHECK, command: process.execPath, cwd: copy }).status === 0 &&
  runCommand({ args: TRANSLATION_CHECK, command: process.execPath, cwd: copy }).status === 0

interface ScenarioCheck {
  readonly files: readonly string[]
  readonly project: ProjectSource
  readonly root: string
  readonly scenario: FeatureScenario
}

const checkScenario = ({ files, project, root, scenario }: ScenarioCheck): boolean => {
  const removal = featureRemoval({ features: FEATURE_SCENARIOS[scenario], files, projectSource: project })

  console.log(
    `check:features ${scenario}: without ${removal.removed.join(", ")}; ${files.length - removal.kept.length} files deleted, ${removal.sources.size} files pruned, ${removal.problems.length} references left that cannot be pruned`,
  )

  const projectFiles = new Set(files)
  const kept = new Set(removal.kept)
  const dangling = danglingScripts({
    scriptTargets: {
      isBinary: (name) => existsSync(join(root, DEPENDENCIES, BINARIES, name)),
      isGone: (file) => projectFiles.has(file) && !kept.has(file),
    },
    source: removal.sources.get(PACKAGE_FILE) ?? project.read(PACKAGE_FILE),
  })

  const problems = [...problemLines(removal.problems), ...dangling].join("\n")

  if (problems !== "") {
    console.error(problems)
  }

  using copy = mkdtempDisposableSync(join(tmpdir(), `check-features-${scenario}-`))
  copyProject({ copy: copy.path, removal, root })

  return siteChecks({ copy: copy.path, removal }) && problems === ""
}

export const checkFeatures = (root = process.cwd()): void => {
  const requested = scriptArguments().map((scenario) => scenarioSchema.parse(scenario))
  const files = gitFiles({ pathspecs: [], root })
  const project: ProjectSource = {
    generated: new Set(gitFiles({ pathspecs: [GENERATED], root })),
    read: (file) => readFileSync(join(root, file), "utf8"),
  }
  const scenarios = requested.length === 0 ? Object.values(FEATURE_SCENARIO) : requested
  const failures = scenarios
    .filter((scenario) => !checkScenario({ files, project, root, scenario }))
    .map((scenario) => `in ${scenario}`)
    .join(", ")

  if (failures !== "") {
    console.error(`check:features: the site does not check ${failures}`)
    process.exitCode = FAILURE_EXIT_CODE
  }
}

runProgram({ main: checkFeatures, meta: import.meta })
