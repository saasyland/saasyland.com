import process from "node:process"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { SKILLS } from "~/src/modules/_core/constants/skills"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"

import { latestRelease, updateActions } from "~/src/lib/dependencies/github-actions"
import {
  isRange,
  isUpdatedByCommand,
  latestVersion,
  outdatedDependencies,
  readDependencies,
  readMinimumReleaseAge,
} from "~/src/lib/dependencies/packages"
import { runCommand, runProgramAsync } from "~/src/lib/programs/executables"

const SUCCESS_EXIT_CODE = 0

const migrateCommands = ({
  dependencies,
  latestVitePlus,
}: {
  readonly dependencies: readonly Dependencies["dependency"][]
  readonly latestVitePlus: string
}): string[][] => {
  if (dependencies.every(({ name, version }) => name !== DEPENDENCIES.VITE_PLUS || version === latestVitePlus)) {
    return []
  }

  return [["x", `--package=${DEPENDENCIES.VITE_PLUS}@${latestVitePlus}`, "vp", "migrate", ...DEPENDENCIES.MIGRATE_OPTIONS]]
}

const rangeUpdateCommands = (dependencies: readonly Dependencies["dependency"][]): string[][] => {
  const ranges = dependencies.filter(({ spec }) => isRange(spec)).map(({ name }) => name)

  return ranges.length === 0 ? [] : [["update", "--latest", ...ranges]]
}

export const updateCommands = ({
  dependencies,
  latestVitePlus,
}: {
  readonly dependencies: readonly Dependencies["dependency"][]
  readonly latestVitePlus: string
}): string[][] => [
  ...migrateCommands({ dependencies, latestVitePlus }),
  ...rangeUpdateCommands(dependencies),
  [...DEPENDENCIES.AUDIT_FIX_SCRIPT],
  [...SKILLS.UPDATE_SCRIPT],
]

export const pinnedReport = (outdated: readonly Dependencies["outdatedDependency"][]): string[] =>
  outdated
    .filter((dependency) => !isUpdatedByCommand(dependency))
    .map(
      ({ latest, name, spec }) =>
        `${name} is pinned to ${spec}; ${latest} is out. Read why it is pinned in the Dependencies docs before moving it.`,
    )

export const updateDependencies = async ({
  latestOf,
  releaseOf,
  root,
  run,
}: {
  latestOf: Dependencies["latestVersion"]
  releaseOf: Dependencies["latestRelease"]
  root: string
  run: (args: readonly string[]) => number
}) => {
  const commands = updateCommands({ dependencies: readDependencies(root), latestVitePlus: await latestOf(DEPENDENCIES.VITE_PLUS) })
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
