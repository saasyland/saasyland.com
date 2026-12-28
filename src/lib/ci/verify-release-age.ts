import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TIME } from "~/src/modules/_core/constants/time"

import {
  lockedPackages,
  packageRelease,
  readMinimumReleaseAge,
  readReleaseAgeExcludes,
  scriptReleases,
} from "~/src/lib/dependencies/packages"
import { runProgramAsync, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const DEFAULT_BASE = "origin/main"

const releasesIn = (read: (file: string) => string): Set<string> =>
  new Set([...lockedPackages(read(DEPENDENCIES.FILE.BUN_LOCK)), ...scriptReleases(read(DEPENDENCIES.FILE.PACKAGE_JSON))])

const addedReleases = ({ base, root }: { readonly base: string; readonly root: string }): Set<string> => {
  const git = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })
  const known = releasesIn((file) => execFileSync(git, ["show", `${base}:${file}`], { cwd: root, encoding: "utf8" }))

  return releasesIn((file) => readFileSync(join(root, file), "utf8")).difference(known)
}

export const verifyReleaseAge = async (root = process.cwd()): Promise<void> => {
  const [base = DEFAULT_BASE] = scriptArguments()
  const releasedBy = Date.now() - readMinimumReleaseAge(root) * TIME.MILLISECONDS_PER_SECOND
  const excludes = new Set(readReleaseAgeExcludes(root))
  const releases = await Promise.all(Array.from(addedReleases({ base, root }), (resolved) => packageRelease(resolved)))
  const young = releases.filter(({ name, published }) => Date.parse(published) > releasedBy && !excludes.has(name))

  if (young.length === 0) {
    console.log(`Every one of the ${releases.length} releases new since ${base} is old enough or excluded in ${DEPENDENCIES.FILE.BUNFIG}.`)

    return
  }

  console.error(
    [
      `These new releases are younger than the minimumReleaseAge of ${DEPENDENCIES.FILE.BUNFIG}:`,
      ...young.map(({ published, resolved }) => `  ${resolved}, published ${published}`),
      "Wait until they are old enough. A security fix that cannot wait goes into minimumReleaseAgeExcludes, with the reason in the pull request.",
    ].join("\n"),
  )
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

await runProgramAsync({ main: verifyReleaseAge, meta: import.meta })
