import { execFileSync } from "node:child_process"

import { GITHUB } from "~/src/integrations/github/github.constants"

import { PROGRAMS } from "~/src/modules/_core/constants/programs"

import { systemExecutable } from "~/src/lib/programs/executables"

interface GitTag {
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
  const release = GITHUB.RELEASE_TAG.exec(name)?.groups

  if (release?.["firstTag"] === firstTag) {
    return Number(release["sequence"] ?? FIRST_SEQUENCE)
  }

  return 0
}

export const readTags = (cwd: string): GitTag[] =>
  execFileSync(systemExecutable({ name: PROGRAMS.SYSTEM.GIT }), ["for-each-ref", TAG_FORMAT, TAG_REFS], { cwd, encoding: "utf8" })
    .split("\n")
    .filter(Boolean)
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
  const released = tags.find((tag) => tag.commit === commit && GITHUB.RELEASE_TAG.test(tag.name))

  if (released) {
    return released.name
  }

  const firstTag = deployedAt.toISOString().replace(UTC_TIMESTAMP, FIRST_TAG)
  const next = Math.max(0, ...tags.map(({ name }) => sequenceOn({ firstTag, name }))) + 1

  return next === FIRST_SEQUENCE ? firstTag : `${firstTag}.${next}`
}
