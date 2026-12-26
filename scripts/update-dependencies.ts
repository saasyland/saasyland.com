import process from "node:process"

import { type ActionChange, type LatestRelease, latestRelease, updateActions } from "~/src/lib/dependencies/github-actions"
import {
  type Dependency,
  type LatestVersion,
  type OutdatedDependency,
  VITE_PLUS,
  isRange,
  isUpdatedByCommand,
  latestVersion,
  outdatedDependencies,
  readDependencies,
  readMinimumReleaseAge,
} from "~/src/lib/dependencies/packages"
import { SKILLS_UPDATE_SCRIPT } from "~/src/lib/dependencies/skills"
import { runCommand, runProgramAsync } from "~/src/lib/programs/executables"

const SUCCESS_EXIT_CODE = 0

export const MIGRATE_OPTIONS: readonly string[] = ["--no-interactive", "--no-agent", "--no-editor", "--no-hooks"]

export type Run = (args: readonly string[]) => number

const migrateCommands = ({
  dependencies,
  latestVitePlus,
}: {
  readonly dependencies: readonly Dependency[]
  readonly latestVitePlus: string
}): string[][] => {
  if (dependencies.every(({ name, version }) => name !== VITE_PLUS || version === latestVitePlus)) {
    return []
  }

  return [["x", `--package=${VITE_PLUS}@${latestVitePlus}`, "vp", "migrate", ...MIGRATE_OPTIONS]]
}

const rangeUpdateCommands = (dependencies: readonly Dependency[]): string[][] => {
  const ranges = dependencies.filter(({ spec }) => isRange(spec)).map(({ name }) => name)

  return ranges.length === 0 ? [] : [["update", "--latest", ...ranges]]
}

export const updateCommands = ({
  dependencies,
  latestVitePlus,
}: {
  readonly dependencies: readonly Dependency[]
  readonly latestVitePlus: string
}): string[][] => [...migrateCommands({ dependencies, latestVitePlus }), ...rangeUpdateCommands(dependencies), [...SKILLS_UPDATE_SCRIPT]]

export const pinnedReport = (outdated: readonly OutdatedDependency[]): string[] =>
  outdated
    .filter((dependency) => !isUpdatedByCommand(dependency))
    .map(
      ({ latest, name, spec }) =>
        `${name} is pinned to ${spec}; ${latest} is out. Read why it is pinned in the Dependencies docs before moving it.`,
    )

export interface UpdateReport {
  readonly actions: readonly ActionChange[]
  readonly pinned: readonly string[]
}

export const updateDependencies = async ({
  latestOf,
  releaseOf,
  root,
  run,
}: {
  latestOf: LatestVersion
  releaseOf: LatestRelease
  root: string
  run: Run
}): Promise<UpdateReport> => {
  const commands = updateCommands({ dependencies: readDependencies(root), latestVitePlus: await latestOf(VITE_PLUS) })
  const failed = commands.find((args) => run(args) !== SUCCESS_EXIT_CODE)

  if (failed) {
    throw new Error(`bun ${failed.join(" ")} failed`)
  }

  const actions = updateActions({ latestOf: releaseOf, root })

  return { actions, pinned: pinnedReport(await outdatedDependencies({ dependencies: readDependencies(root), latestOf })) }
}

const main = async (): Promise<void> => {
  const root = process.cwd()
  const { actions, pinned } = await updateDependencies({
    latestOf: latestVersion(readMinimumReleaseAge(root)),
    releaseOf: latestRelease,
    root,
    run: (args) => runCommand({ args, command: process.execPath }).status,
  })

  for (const { from, name, to } of actions) {
    console.log(`↑ ${name} ${from} → ${to}`)
  }

  for (const line of pinned) {
    console.log(`! ${line}`)
  }

  console.log(
    "\n✓ Dependencies, agent skills and GitHub Actions updated. Run bun run check, bun run test:coverage and bun run build:test next.",
  )
}

await runProgramAsync({ main, meta: import.meta })
