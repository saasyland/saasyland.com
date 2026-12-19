import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { chooseReleaseTag } from "~/src/platform/ci/choose-release-tag"
import { type GitRepository, createGitRepository } from "~/src/platform/testing/lib/git-repository"
import { captureProgramOutput, withScriptArguments } from "~/src/platform/testing/lib/program-output"

const DEPLOYED_AT = new Date("2026-11-14T12:00:00Z")
const RELEASED = "v2026.11.14"

const repositoryWithRelease = (): GitRepository & { readonly released: string; readonly upcoming: string } => {
  const repository = createGitRepository()
  const released = repository.commit({ committedAt: "2026-11-14T09:00:00Z", subject: "✨ feat(courses): add courses (#10)" })
  repository.tag(RELEASED)
  const upcoming = repository.commit({ committedAt: "2026-11-14T10:00:00Z", subject: "🐛 fix(auth): keep the locale (#11)" })

  return { ...repository, released, upcoming }
}

describe("chooseReleaseTag", () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it.each([
    { commit: "released", tag: RELEASED, when: "keeps the tag a released commit already has" },
    { commit: "upcoming", tag: `${RELEASED}.2`, when: "numbers a new commit after the day's last release" },
  ] as const)("$when", ({ commit, tag }) => {
    vi.useFakeTimers({ now: DEPLOYED_AT, toFake: ["Date"] })
    const repository = repositoryWithRelease()
    const output = captureProgramOutput()

    withScriptArguments([repository[commit]])
    chooseReleaseTag(repository.path)

    expect(output.stdout()).toBe(`tag=${tag}\n`)
  })

  it("names its usage when the commit is missing", () => {
    withScriptArguments([])

    expect(() => {
      chooseReleaseTag()
    }).toThrow("Usage: bun src/platform/ci/choose-release-tag.ts <commit to deploy>")
  })
})
