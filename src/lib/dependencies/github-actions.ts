import { globSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import type * as zod from "zod"

import { DEPENDENCIES } from "~/src/modules/_core/constants/dependencies"
import { PROGRAMS } from "~/src/modules/_core/constants/programs"
import { TEXT } from "~/src/modules/_core/constants/text"
import type { Dependencies } from "~/src/modules/_core/types/dependencies"
import { dependenciesZodSchemas } from "~/src/modules/_core/zod/dependencies"

import { newestVersion } from "~/src/lib/dependencies/packages"
import { runCommand, systemExecutable } from "~/src/lib/programs/executables"

const WORKFLOW_FILES: readonly string[] = [".github/workflows/*.yml", ".github/actions/**/action.yml"]
const PEELED_SUFFIX = "^{}"
const VERSION_PREFIX = /^v/u
const REFERENCE_LINE =
  /^(?<prefix>\s*(?:-\s+)?uses:\s+)(?<action>(?<repository>[\w-][\w.-]*\/[\w.-]+)(?:\/[^\s@]+)?)@(?<ref>\S+)(?: # (?<tag>\S+))?\s*$/u
const REMOTE_TAG = /^(?<commit>[\da-f]{40})\trefs\/tags\/(?<name>\S+)$/u

interface ActionReference {
  readonly action: string
  readonly file: string
  readonly ref: string
  readonly repository: string
  readonly tag?: string
}

interface UsedAction {
  readonly name: string
  readonly references: readonly ActionReference[]
  readonly release: Dependencies["actionRelease"]
}

interface ActionChange {
  readonly from: string
  readonly name: string
  readonly to: string
}

type ReferenceLine = zod.infer<typeof dependenciesZodSchemas.referenceLine>

type RemoteTag = zod.infer<typeof dependenciesZodSchemas.remoteTag>

const parseLine = (line: string): ReferenceLine[] => {
  const { data } = dependenciesZodSchemas.referenceLine.safeParse(REFERENCE_LINE.exec(line)?.groups)

  return data ? [data] : []
}

const toReference = ({
  file,
  referenceLine: { action, ref, repository, tag },
}: {
  readonly file: string
  readonly referenceLine: ReferenceLine
}): ActionReference => {
  if (tag) {
    return { action, file, ref, repository, tag }
  }

  return { action, file, ref, repository }
}

export const referencesIn = ({ file, source }: { readonly file: string; readonly source: string }): ActionReference[] =>
  source
    .split(TEXT.LINE_BREAK)
    .flatMap((line) => parseLine(line))
    .map((reference) => toReference({ file, referenceLine: reference }))

export const workflowPaths = (root: string): string[] =>
  WORKFLOW_FILES.flatMap((pattern) => globSync(pattern, { cwd: root })).toSorted((left, right) => left.localeCompare(right))

export const actionReferences = (root: string): ActionReference[] =>
  workflowPaths(root).flatMap((file) => referencesIn({ file, source: readFileSync(join(root, file), "utf8") }))

const remoteTag = (line: string): RemoteTag[] => {
  const { data } = dependenciesZodSchemas.remoteTag.safeParse(REMOTE_TAG.exec(line)?.groups)

  return data ? [data] : []
}

const isPeeled = ({ name }: RemoteTag): boolean => name.endsWith(PEELED_SUFFIX)

const tagName = ({ name }: RemoteTag): string => (name.endsWith(PEELED_SUFFIX) ? name.slice(0, -PEELED_SUFFIX.length) : name)

export const releaseFromTags = ({
  output,
  repository,
}: {
  readonly output: string
  readonly repository: string
}): Dependencies["actionRelease"] => {
  const tags = output.split(TEXT.LINE_BREAK).flatMap((line) => remoteTag(line))
  const commits = new Map(
    [...tags.filter((tag) => !isPeeled(tag)), ...tags.filter((tag) => isPeeled(tag))].map((tag) => [tagName(tag), tag.commit]),
  )
  const releases = new Map(
    [...commits.entries()]
      .filter(([name]) => DEPENDENCIES.GITHUB_ACTION.RELEASE_TAG.test(name))
      .map(([name, commit]) => [name.replace(VERSION_PREFIX, ""), { commit, version: name }]),
  )
  const release = releases.get(newestVersion([...releases.keys()]))

  if (release) {
    return release
  }

  throw new Error(`${repository} has no release tag`)
}

export const latestRelease: Dependencies["latestRelease"] = (repository) => {
  const { status, stdout } = runCommand({
    args: ["ls-remote", "--tags", `https://github.com/${repository}.git`],
    capture: true,
    command: systemExecutable({ name: PROGRAMS.SYSTEM.GIT }),
  })

  if (status === PROGRAMS.EXIT_CODE.SUCCESS) {
    return releaseFromTags({ output: stdout, repository })
  }

  throw new Error(`git ls-remote --tags failed for ${repository}`)
}

const usedActions = ({ latestOf, root }: { readonly latestOf: Dependencies["latestRelease"]; readonly root: string }): UsedAction[] =>
  [...Map.groupBy(actionReferences(root), ({ repository }) => repository)].map(([name, references]) => ({
    name,
    references,
    release: latestOf(name),
  }))

const changeOf = ({ name, references, release: { commit, version } }: UsedAction): ActionChange[] => {
  const outdated = references.find(({ ref, tag }) => ref !== commit || tag !== version)

  return outdated ? [{ from: outdated.tag ?? outdated.ref, name, to: version }] : []
}

export const outdatedActions = ({
  latestOf,
  root,
}: {
  readonly latestOf: Dependencies["latestRelease"]
  readonly root: string
}): ActionChange[] => usedActions({ latestOf, root }).flatMap((action) => changeOf(action))

const pinLine = ({
  line,
  releases,
}: {
  readonly line: string
  readonly releases: ReadonlyMap<string, Dependencies["actionRelease"]>
}): string => {
  const [reference] = parseLine(line)
  const release = releases.get(reference?.repository ?? "")

  return reference && release ? `${reference.prefix}${reference.action}@${release.commit} # ${release.version}` : line
}

export const pinActions = ({
  releases,
  source,
}: {
  readonly releases: ReadonlyMap<string, Dependencies["actionRelease"]>
  readonly source: string
}): string =>
  source
    .split(TEXT.LINE_BREAK)
    .map((line) => pinLine({ line, releases }))
    .join(TEXT.LINE_BREAK)

export const updateActions = ({
  latestOf,
  root,
}: {
  readonly latestOf: Dependencies["latestRelease"]
  readonly root: string
}): ActionChange[] => {
  const actions = usedActions({ latestOf, root })
  const releases = new Map(actions.map(({ name, release }) => [name, release]))
  for (const file of workflowPaths(root)) {
    const path = join(root, file)
    const source = readFileSync(path, "utf8")
    const pinned = pinActions({ releases, source })

    if (pinned !== source) {
      writeFileSync(path, pinned)
    }
  }

  return actions.flatMap((action) => changeOf(action))
}
