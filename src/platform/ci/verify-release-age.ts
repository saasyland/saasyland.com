import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"

import { FAILURE_EXIT_CODE, SYSTEM_EXECUTABLE, runProgramAsync, scriptArguments, systemExecutable } from "~/src/platform/executables"
import {
  BUNFIG,
  BUN_LOCK,
  PACKAGE_JSON,
  lockedPackages,
  packageRelease,
  readMinimumReleaseAge,
  readReleaseAgeExcludes,
  scriptReleases,
} from "~/src/platform/toolchain/dependencies"

import { MILLISECONDS_PER_SECOND } from "~/src/modules/_core/constants/time"

const DEFAULT_BASE = "origin/main"

type ReadFile = (file: string) => string

const releasesIn = (read: ReadFile): Set<string> => new Set([...lockedPackages(read(BUN_LOCK)), ...scriptReleases(read(PACKAGE_JSON))])

const addedReleases = ({ base, root }: { readonly base: string; readonly root: string }): Set<string> => {
  const git = systemExecutable({ name: SYSTEM_EXECUTABLE.GIT })
  const known = releasesIn((file) => execFileSync(git, ["show", `${base}:${file}`], { cwd: root, encoding: "utf8" }))

  return releasesIn((file) => readFileSync(join(root, file), "utf8")).difference(known)
}

export const verifyReleaseAge = async (root = process.cwd()): Promise<void> => {
  const [base = DEFAULT_BASE] = scriptArguments()
  const releasedBy = Date.now() - readMinimumReleaseAge(root) * MILLISECONDS_PER_SECOND
  const excludes = new Set(readReleaseAgeExcludes(root))
  const releases = await Promise.all(Array.from(addedReleases({ base, root }), (resolved) => packageRelease(resolved)))
  const young = releases.filter(({ name, published }) => Date.parse(published) > releasedBy && !excludes.has(name))

  if (young.length > 0) {
    console.error(
      [
        `These new releases are younger than the minimumReleaseAge of ${BUNFIG}:`,
        ...young.map(({ published, resolved }) => `  ${resolved}, published ${published}`),
        "Wait until they are old enough. A security fix that cannot wait goes into minimumReleaseAgeExcludes, with the reason in the pull request.",
      ].join("\n"),
    )
    process.exitCode = FAILURE_EXIT_CODE
  } else {
    console.log(`Every one of the ${String(releases.length)} releases new since ${base} is old enough or excluded in ${BUNFIG}.`)
  }
}

await runProgramAsync({ main: verifyReleaseAge, meta: import.meta })
