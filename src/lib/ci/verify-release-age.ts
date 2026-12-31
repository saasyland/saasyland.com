import { execFileSync } from "node:child_process"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import process from "node:process"
import { satisfies, sort } from "semver"

import { GITHUB } from "~/src/integrations/github/github.constants"
import { githubZodSchemas } from "~/src/integrations/github/github.zod"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TIME } from "~/src/modules/_core/constants/time"

import { githubApi } from "~/src/lib/ci/github-api"
import {
  lockedPackages,
  packageRelease,
  readMinimumReleaseAge,
  readReleaseAgeExcludes,
  readResolved,
  scriptReleases,
} from "~/src/lib/dependencies/packages"
import { runProgramAsync, scriptArguments, systemExecutable } from "~/src/lib/programs/executables"

const DEFAULT_BASE = "origin/main"

interface AdvisoryFix {
  readonly advisory: string
  readonly replaced: string
  readonly resolved: string
}

const releasesIn = (read: (file: string) => string): Set<string> =>
  new Set([...lockedPackages(read(DEPENDENCIES.FILE.BUN_LOCK)), ...scriptReleases(read(DEPENDENCIES.FILE.PACKAGE_JSON))])

const changedReleases = ({
  base,
  root,
}: {
  readonly base: string
  readonly root: string
}): { readonly added: Set<string>; readonly removed: Set<string> } => {
  const git = systemExecutable({ name: PROGRAMS.SYSTEM.GIT })
  const known = releasesIn((file) => execFileSync(git, ["show", `${base}:${file}`], { cwd: root, encoding: "utf8" }))
  const current = releasesIn((file) => readFileSync(join(root, file), "utf8"))

  return { added: current.difference(known), removed: known.difference(current) }
}

const readAdvisoryFixes = async ({ replaced, resolved }: Omit<AdvisoryFix, "advisory">): Promise<AdvisoryFix[]> => {
  const before = readResolved(replaced)
  const after = readResolved(resolved)
  const query = new URLSearchParams({
    affects: replaced,
    ecosystem: GITHUB.ADVISORY.ECOSYSTEM,
    is_withdrawn: "false",
    per_page: "100",
    type: GITHUB.ADVISORY.TYPE,
  })
  const advisories = await githubApi({ args: [`advisories?${query}`], schema: githubZodSchemas.advisories })
  const fixed = advisories.filter(({ vulnerabilities }) => {
    const fixes = vulnerabilities
      .filter(({ ecosystem, name }) => ecosystem === GITHUB.ADVISORY.ECOSYSTEM && name === after.package)
      .filter(({ range }) => satisfies(before.version, range, { includePrerelease: true }))
      .flatMap(({ fix }) => fix ?? [])
    const [firstFix] = sort(fixes)

    return firstFix === after.version
  })

  return fixed.map(({ url }) => ({ advisory: url, replaced, resolved }))
}

const advisoryFixesOf = async ({
  added,
  removed,
}: {
  readonly added: readonly string[]
  readonly removed: ReadonlySet<string>
}): Promise<AdvisoryFix[]> => {
  const removedByName = Map.groupBy(removed, (resolved) => readResolved(resolved).package)
  const replacements = added.flatMap((resolved) =>
    (removedByName.get(readResolved(resolved).package) ?? []).map((replaced) => ({ replaced, resolved })),
  )
  const fixes = await Promise.all(replacements.map((replacement) => readAdvisoryFixes(replacement)))

  return fixes.flat()
}

export const verifyReleaseAge = async (root = process.cwd()): Promise<void> => {
  const [base = DEFAULT_BASE] = scriptArguments()
  const releasedBy = Date.now() - readMinimumReleaseAge(root) * TIME.MILLISECONDS_PER_SECOND
  const excludes = new Set(readReleaseAgeExcludes(root))
  const { added, removed } = changedReleases({ base, root })
  const releases = await Promise.all(Array.from(added, (resolved) => packageRelease(resolved)))
  const young = releases.filter(
    ({ name, published, resolved }) => Date.parse(published) > releasedBy && !excludes.has(name) && !excludes.has(resolved),
  )
  const fixes = await advisoryFixesOf({ added: young.map(({ resolved }) => resolved), removed })
  const fixing = new Set(fixes.map(({ resolved }) => resolved))
  const refused = young.filter(({ resolved }) => !fixing.has(resolved))

  for (const { advisory, replaced, resolved } of fixes) {
    console.log(`${resolved} does not have to wait: it is the first release that fixes ${advisory} for ${replaced}.`)
  }

  if (refused.length === 0) {
    console.log(
      `Every one of the ${releases.length} releases new since ${base} is old enough, excluded in ${DEPENDENCIES.FILE.BUNFIG} or the first fix of an advisory.`,
    )

    return
  }

  console.error(
    [
      `These new releases are younger than the minimumReleaseAge of ${DEPENDENCIES.FILE.BUNFIG}:`,
      ...refused.map(({ published, resolved }) => `  ${resolved}, published ${published}`),
      "Wait until they are old enough. Another fix that cannot wait goes into minimumReleaseAgeExcludes as <package>@<version>, with the reason in the pull request.",
    ].join("\n"),
  )
  process.exitCode = PROGRAMS.EXIT_CODE.FAILURE
}

await runProgramAsync({ main: verifyReleaseAge, meta: import.meta })
