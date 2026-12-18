import { execFileSync } from "node:child_process"

import { SYSTEM_EXECUTABLE, systemExecutable } from "~/src/platform/executables"

import { RELEASE_TAG } from "~/src/integrations/github/github.constants"

export interface GitTag {
  readonly commit: string
  readonly name: string
}

const UTC_TIMESTAMP = /^(?<year>\d{4})-(?<month>\d{2})-(?<day>\d{2})T.+$/u
const FIRST_TAG = "v$<year>.$<month>.$<day>"
const TAG_FORMAT = "--format=%(objectname)%09%(refname:lstrip=2)"
const TAG_REFS = "refs/tags"
const TAG_FIELD_SEPARATOR = "\t"

const FIRST_SEQUENCE = 1

const sequenceOn = ({ firstTag, name }: { readonly firstTag: string; readonly name: string }): number => {
  const release = RELEASE_TAG.exec(name)?.groups

  if (release?.["firstTag"] !== firstTag) {
    return 0
  }

  return Number(release["sequence"] ?? FIRST_SEQUENCE)
}

export const readTags = (cwd: string): GitTag[] =>
  execFileSync(systemExecutable({ name: SYSTEM_EXECUTABLE.GIT }), ["for-each-ref", TAG_FORMAT, TAG_REFS], { cwd, encoding: "utf8" })
    .split("\n")
    .filter((line) => line.length > 0)
    .map((line) => {
      const [commit = "", name = ""] = line.split(TAG_FIELD_SEPARATOR)

      return { commit, name }
    })

export const releaseTag = ({
  commit,
  deployedAt,
  tags,
}: {
  readonly commit: string
  readonly deployedAt: Date
  readonly tags: readonly GitTag[]
}): string => {
  const released = tags.find((tag) => tag.commit === commit && RELEASE_TAG.test(tag.name))

  if (released !== undefined) {
    return released.name
  }

  const firstTag = deployedAt.toISOString().replace(UTC_TIMESTAMP, FIRST_TAG)
  const next = Math.max(0, ...tags.map(({ name }) => sequenceOn({ firstTag, name }))) + 1

  return next === FIRST_SEQUENCE ? firstTag : `${firstTag}.${String(next)}`
}
