import { globSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import * as zod from "zod"

import { SYSTEM_EXECUTABLE, runCommand, systemExecutable } from "~/src/platform/executables"
import { isNewer } from "~/src/platform/toolchain/dependencies"

export const WORKFLOW_FILES: readonly string[] = [".github/workflows/*.yml", ".github/actions/**/action.yml"]
export const COMMIT = /^[\da-f]{40}$/u
export const RELEASE_TAG = /^v?\d+\.\d+\.\d+$/u

const SUCCESS_EXIT_CODE = 0
const LINE_BREAK = "\n"
const PEELED_SUFFIX = "^{}"
const VERSION_PREFIX = /^v/u
const REFERENCE_LINE =
  /^(?<prefix>\s*(?:-\s+)?uses:\s+)(?<action>(?<repository>[\w-][\w.-]*\/[\w.-]+)(?:\/[^\s@]+)?)@(?<ref>\S+)(?: # (?<tag>\S+))?\s*$/u
const REMOTE_TAG = /^(?<commit>[\da-f]{40})\trefs\/tags\/(?<name>\S+)$/u

const referenceLineSchema = zod.object({
  action: zod.string(),
  prefix: zod.string(),
  ref: zod.string(),
  repository: zod.string(),
  tag: zod.string().optional(),
})
const remoteTagSchema = zod.object({ commit: zod.string(), name: zod.string() })

export interface ActionReference {
  readonly action: string
  readonly file: string
  readonly ref: string
  readonly repository: string
  readonly tag?: string
}

export interface ActionRelease {
  readonly commit: string
  readonly version: string
}

export interface ActionChange {
  readonly from: string
  readonly name: string
  readonly to: string
}

export type LatestRelease = (repository: string) => ActionRelease

type ReferenceLine = zod.infer<typeof referenceLineSchema>

type RemoteTag = zod.infer<typeof remoteTagSchema>

const parseLine = (line: string): ReferenceLine[] => {
  const match = REFERENCE_LINE.exec(line)

  return match === null ? [] : [referenceLineSchema.parse(match.groups)]
}

const toReference = ({
  file,
  referenceLine: { action, ref, repository, tag },
}: {
  readonly file: string
  readonly referenceLine: ReferenceLine
}): ActionReference => {
  if (tag === undefined) {
    return { action, file, ref, repository }
  }

  return { action, file, ref, repository, tag }
}

export const referencesIn = ({ file, source }: { readonly file: string; readonly source: string }): ActionReference[] =>
  source
    .split(LINE_BREAK)
    .flatMap((line) => parseLine(line))
    .map((reference) => toReference({ file, referenceLine: reference }))

export const workflowPaths = (root: string): string[] =>
  WORKFLOW_FILES.flatMap((pattern) => globSync(pattern, { cwd: root })).toSorted((left, right) => left.localeCompare(right))

export const actionReferences = (root: string): ActionReference[] =>
  workflowPaths(root).flatMap((file) => referencesIn({ file, source: readFileSync(join(root, file), "utf8") }))

const remoteTag = (line: string): RemoteTag[] => {
  const match = REMOTE_TAG.exec(line)

  return match === null ? [] : [remoteTagSchema.parse(match.groups)]
}

const isPeeled = ({ name }: RemoteTag): boolean => name.endsWith(PEELED_SUFFIX)

const tagName = ({ name }: RemoteTag): string => (name.endsWith(PEELED_SUFFIX) ? name.slice(0, -PEELED_SUFFIX.length) : name)

const isNewerRelease = ({ candidate, current }: { readonly candidate: string; readonly current: string }): boolean =>
  isNewer({ candidate: candidate.replace(VERSION_PREFIX, ""), current: current.replace(VERSION_PREFIX, "") })

export const releaseFromTags = ({ output, repository }: { readonly output: string; readonly repository: string }): ActionRelease => {
  const tags = output.split(LINE_BREAK).flatMap((line) => remoteTag(line))
  const commits = new Map(
    [...tags.filter((tag) => !isPeeled(tag)), ...tags.filter((tag) => isPeeled(tag))].map((tag) => [tagName(tag), tag.commit]),
  )
  const releases = [...commits.entries()].filter(([name]) => RELEASE_TAG.test(name))
  const [first, ...rest] = releases

  if (first === undefined) {
    throw new Error(`${repository} has no release tag`)
  }

  let [version, commit] = first

  for (const [candidate, candidateCommit] of rest) {
    if (isNewerRelease({ candidate, current: version })) {
      version = candidate
      commit = candidateCommit
    }
  }

  return { commit, version }
}

export const latestRelease: LatestRelease = (repository) => {
  const { status, stdout } = runCommand({
    args: ["ls-remote", "--tags", `https://github.com/${repository}.git`],
    capture: true,
    command: systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }),
  })

  if (status !== SUCCESS_EXIT_CODE) {
    throw new Error(`git ls-remote --tags failed for ${repository}`)
  }

  return releaseFromTags({ output: stdout, repository })
}

const latestReleases = ({
  latestOf,
  references,
}: {
  readonly latestOf: LatestRelease
  readonly references: readonly ActionReference[]
}): ReadonlyMap<string, ActionRelease> => {
  const repositories = [...new Set(references.map(({ repository }) => repository))].toSorted((left, right) => left.localeCompare(right))

  return new Map(repositories.map((repository) => [repository, latestOf(repository)]))
}

const changeOf = ({ reference, release }: { readonly reference: ActionReference; readonly release: ActionRelease }): ActionChange[] => {
  if (reference.ref === release.commit && reference.tag === release.version) {
    return []
  }

  return [{ from: reference.tag ?? reference.ref, name: reference.repository, to: release.version }]
}

const changesOf = ({
  references,
  releases,
}: {
  readonly references: readonly ActionReference[]
  readonly releases: ReadonlyMap<string, ActionRelease>
}): ActionChange[] => {
  const changes = references.flatMap((reference) =>
    [...releases].filter(([repository]) => repository === reference.repository).flatMap(([, release]) => changeOf({ reference, release })),
  )

  return changes.filter((change, index) => changes.findIndex(({ name }) => name === change.name) === index)
}

export const outdatedActions = ({ latestOf, root }: { readonly latestOf: LatestRelease; readonly root: string }): ActionChange[] => {
  const references = actionReferences(root)

  return changesOf({ references, releases: latestReleases({ latestOf, references }) })
}

const pinOf = ({
  actionRelease: { commit, version },
  referenceLine: { action, prefix },
}: {
  readonly actionRelease: ActionRelease
  readonly referenceLine: ReferenceLine
}): string => `${prefix}${action}@${commit} # ${version}`

const pinLine = ({ line, releases }: { readonly line: string; readonly releases: ReadonlyMap<string, ActionRelease> }): string => {
  const [pinned = line] = parseLine(line).flatMap((reference) =>
    [...releases]
      .filter(([repository]) => repository === reference.repository)
      .map(([, release]) => pinOf({ actionRelease: release, referenceLine: reference })),
  )

  return pinned
}

export const pinActions = ({
  releases,
  source,
}: {
  readonly releases: ReadonlyMap<string, ActionRelease>
  readonly source: string
}): string =>
  source
    .split(LINE_BREAK)
    .map((line) => pinLine({ line, releases }))
    .join(LINE_BREAK)

export const updateActions = ({ latestOf, root }: { readonly latestOf: LatestRelease; readonly root: string }): ActionChange[] => {
  const references = actionReferences(root)
  const releases = latestReleases({ latestOf, references })
  for (const file of workflowPaths(root)) {
    const path = join(root, file)
    const source = readFileSync(path, "utf8")
    const pinned = pinActions({ releases, source })

    if (pinned !== source) {
      writeFileSync(path, pinned)
    }
  }

  return changesOf({ references, releases })
}
