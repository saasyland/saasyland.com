import { describe, expect, it } from "vite-plus/test"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { GITHUB } from "~/src/integrations/github/github.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import type { Changelog } from "~/src/modules/_core/types/changelog"
import type { Testing } from "~/src/modules/_core/types/testing"

import {
  joinEntries,
  originOf,
  pullRequestOf,
  readChangelog,
  readMerges,
  releaseNotes,
  unreleasedEntryProblems,
} from "~/src/lib/build/changelog"
import { createGitRepository } from "~/src/lib/testing/lib/git-repository"

const COMMIT_HASH = "0b9a1b9865859643bedbbb41c3f26b3ff6a1eede"
const TRANSLATED_LOCALE = I18N.SUPPORTED_LOCALE.DE_DE
const MAIN_REF = `refs/heads/${GITHUB.MAIN_BRANCH}`
const PULL_REQUEST_REF = "refs/pull/220/merge"
const MERGE_GROUP_REF = `refs/heads/gh-readonly-queue/${GITHUB.MAIN_BRANCH}/pr-221-${COMMIT_HASH}`

const entry = (key: string) => ({ key, source: `- Change ${key}.\n` })

const merged = ({ key, release }: { readonly key: string; readonly release?: string }) => ({ ...entry(key), release })

const writeEntries = ({ keys, repository }: { readonly keys: readonly string[]; readonly repository: Testing["gitRepository"] }): void => {
  for (const key of keys) {
    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${key}.${I18N.DEFAULT_LOCALE}.mdx`, source: entry(key).source })
  }
}

const MERGE_QUEUE_RULE = "in the merge queue, whose branch already holds the squash commit of every pull request in the group, no entry may"

const problemOf = ({ key, rule }: { readonly key: string; readonly rule: string }): string =>
  `content/changelog/${key}.<locale>.mdx matches no commit on main, so the changelog would list it as unreleased; ${rule}. Delete the entry of a pull request that was closed without merging.`

const readEnglish = ({ repository, ...release }: { readonly repository: Testing["gitRepository"]; readonly upcomingRelease?: string }) =>
  readChangelog({ cwd: repository.path, locale: I18N.DEFAULT_LOCALE, merges: readMerges({ cwd: repository.path, ...release }) })

const repositoryWithReleases = (): Testing["gitRepository"] => {
  const repository = createGitRepository()

  repository.commit({ committedAt: "2026-11-13T10:00:00Z", subject: "✨ feat(courses): add courses (#10)" })
  repository.commit({ committedAt: "2026-11-14T10:00:00Z", subject: "⚙️ ci(release): tag each production deploy (#11)" })
  repository.tag("v2026.11.14")
  repository.commit({ committedAt: "2026-11-14T11:00:00Z", subject: "🐛 fix(auth): keep the locale (#12)" })
  repository.commit({ committedAt: "2026-11-14T12:00:00Z", subject: "🚀 perf(worker): load less (#13)" })
  repository.tag("v2026.11.14.2")
  repository.tag("v2.0.0")
  repository.commit({ committedAt: "2026-11-15T09:00:00Z", subject: "📚 docs(blog): add a post (#14)" })
  writeEntries({ keys: ["10", "11", "12", "13", "14", "15"], repository })

  return repository
}

describe(readChangelog, () => {
  it("dates an entry that no release shipped by the UTC day its pull request's squash commit or its own commit reached main, newest first", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-14T22:00:00+01:00", subject: "✨ feat(courses): add courses (#10)" })
    repository.commit({ committedAt: "2026-11-15T00:20:00+01:00", subject: "🐛 fix(auth): keep the locale (#11)" })
    const pushed = repository.commit({ committedAt: "2026-11-16T09:00:00Z", subject: "♻️ chore(deps): update packages" })
    repository.commit({ committedAt: "2026-11-16T10:00:00Z", subject: "🚀 perf(worker): load less (#12)" })
    writeEntries({ keys: ["10", "11", "12", "13", "14", pushed], repository })

    await expect(readEnglish({ repository })).resolves.toStrictEqual({
      days: [
        { date: "2026-11-16", entries: [merged({ key: "12" }), merged({ key: pushed })] },
        { date: "2026-11-14", entries: [merged({ key: "11" }), merged({ key: "10" })] },
      ],
      unreleased: [entry("14"), entry("13")],
    })
  })

  it("dates a released entry by the UTC day of its release, also when it reached main before midnight and shipped after it", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-12-25T15:07:04Z", subject: "🐛 fix(security): close what the scan found (#1150)" })
    repository.tag("v2026.12.25.3")
    repository.commit({ committedAt: "2026-12-25T23:48:22Z", subject: "📦 refactor(errors): return a Result (#1171)" })
    repository.tag("v2026.12.26")
    repository.commit({ committedAt: "2026-12-25T23:59:00Z", subject: "📚 docs(errors): name the boundaries (#1172)" })
    writeEntries({ keys: ["1150", "1171", "1172"], repository })

    await expect(readEnglish({ repository })).resolves.toStrictEqual({
      days: [
        { date: "2026-12-26", entries: [merged({ key: "1171", release: "v2026.12.26" })] },
        { date: "2026-12-25", entries: [merged({ key: "1172" }), merged({ key: "1150", release: "v2026.12.25.3" })] },
      ],
      unreleased: [],
    })
  })

  it("orders entries that reached main in the same second by their key", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-09-24T22:22:46Z", subject: "✨ feat(app): first (#9)" })
    repository.commit({ committedAt: "2026-09-24T22:22:46Z", subject: "✨ feat(app): second (#20)" })
    writeEntries({ keys: ["9", "20"], repository })

    await expect(readEnglish({ repository })).resolves.toMatchObject({
      days: [{ date: "2026-09-24", entries: [merged({ key: "20" }), merged({ key: "9" })] }],
    })
  })

  it("reads the entries of the locale it is asked for", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-13T15:19:27Z", subject: "✨ feat(courses): add courses (#10)" })
    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/10.${I18N.DEFAULT_LOCALE}.mdx`, source: "- Courses.\n" })
    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/10.${TRANSLATED_LOCALE}.mdx`, source: "- Kurse.\n" })

    await expect(readChangelog({ cwd: repository.path, locale: TRANSLATED_LOCALE })).resolves.toStrictEqual({
      days: [{ date: "2026-11-13", entries: [{ key: "10", release: undefined, source: "- Kurse.\n" }] }],
      unreleased: [],
    })
  })

  it("names the first release that shipped each entry and none for the entries merged before the first release tag or after the last", async () => {
    await expect(readEnglish({ repository: repositoryWithReleases() })).resolves.toStrictEqual({
      days: [
        { date: "2026-11-15", entries: [merged({ key: "14" })] },
        {
          date: "2026-11-14",
          entries: [
            merged({ key: "13", release: "v2026.11.14.2" }),
            merged({ key: "12", release: "v2026.11.14.2" }),
            merged({ key: "11", release: "v2026.11.14" }),
          ],
        },
        { date: "2026-11-13", entries: [merged({ key: "10" })] },
      ],
      unreleased: [entry("15")],
    })
  })

  it("names the release a production deploy is about to publish for the entries it brings", async () => {
    await expect(readEnglish({ repository: repositoryWithReleases(), upcomingRelease: "v2026.11.15" })).resolves.toMatchObject({
      days: [
        { date: "2026-11-15", entries: [merged({ key: "14", release: "v2026.11.15" })] },
        { date: "2026-11-14" },
        { date: "2026-11-13" },
      ],
    })
  })

  it("keeps the tag the deployed commit already has and the earliest of two release tags on one commit", async () => {
    const repository = repositoryWithReleases()

    repository.tag("v2026.11.15")
    repository.tag("v2026.11.15.2")

    await expect(readEnglish({ repository, upcomingRelease: "v2026.11.15.3" })).resolves.toMatchObject({
      days: [
        { date: "2026-11-15", entries: [merged({ key: "14", release: "v2026.11.15" })] },
        { date: "2026-11-14" },
        { date: "2026-11-13" },
      ],
    })
  })

  it("names the first release of a repository that has no release tag yet only for the deployed commit", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-13T10:00:00Z", subject: "✨ feat(courses): add courses (#10)" })
    repository.commit({ committedAt: "2026-11-14T11:00:00Z", subject: "🐛 fix(auth): keep the locale (#11)" })
    writeEntries({ keys: ["10", "11"], repository })

    await expect(readEnglish({ repository, upcomingRelease: "v2026.11.14" })).resolves.toMatchObject({
      days: [
        { date: "2026-11-14", entries: [merged({ key: "11", release: "v2026.11.14" })] },
        { date: "2026-11-13", entries: [merged({ key: "10" })] },
      ],
    })
  })

  it("refuses a shallow clone, whose history would date every entry wrongly", async () => {
    const repository = createGitRepository()

    writeEntries({ keys: ["1", "2"], repository })
    repository.commit({ committedAt: "2026-11-01T12:00:00Z", subject: "✨ feat(app): first (#1)" })
    repository.commit({ committedAt: "2026-11-02T12:00:00Z", subject: "✨ feat(app): second (#2)" })
    const clone = repository.cloneShallow()

    await expect(readChangelog({ cwd: clone, locale: I18N.DEFAULT_LOCALE })).rejects.toThrow(
      `${clone} is a shallow clone: run git fetch --unshallow`,
    )
  })
})

describe(joinEntries, () => {
  it("joins the entries into one Markdown list and ends every item with its entry's reference", () => {
    expect(
      joinEntries({ entries: [entry("12"), { key: "11", source: "- First.\n\n- Second.\n\n" }], reference: ({ key }) => `(#${key})` }),
    ).toBe("- Change 12. (#12)\n- First. (#11)\n- Second. (#11)")
  })
})

describe(originOf, () => {
  it.each([
    { key: "1", origin: FUMADOCS.ENTRY_ORIGIN.PULL_REQUEST },
    { key: "257", origin: FUMADOCS.ENTRY_ORIGIN.PULL_REQUEST },
    { key: COMMIT_HASH, origin: FUMADOCS.ENTRY_ORIGIN.COMMIT },
  ])("finds that entry $key came from a $origin", ({ key, origin }) => {
    expect(originOf(key)).toBe(origin)
  })
})

describe(unreleasedEntryProblems, () => {
  const changelog: Changelog["contents"] = {
    days: [{ date: "2026-11-20", entries: [merged({ key: "218" })] }],
    unreleased: [entry("220"), entry("219")],
  }

  it("fails a pull request into main whose changelog lists another entry as unreleased, as #220 listed the closed #219", () => {
    expect(unreleasedEntryProblems({ changelog, run: { baseRef: GITHUB.MAIN_BRANCH, ref: PULL_REQUEST_REF } })).toStrictEqual([
      problemOf({ key: "219", rule: "in pull request #220, only its own entry may wait for the merge" }),
    ])
  })

  it("passes a pull request into main whose own entry is the only one waiting for its merge", () => {
    expect(
      unreleasedEntryProblems({
        changelog: { ...changelog, unreleased: [entry("220")] },
        run: { baseRef: GITHUB.MAIN_BRANCH, ref: PULL_REQUEST_REF },
      }),
    ).toStrictEqual([])
  })

  it("fails a merge group while any entry is unreleased, since its branch holds the squash commit of each pull request in the group", () => {
    expect(unreleasedEntryProblems({ changelog, run: { baseRef: "", ref: MERGE_GROUP_REF } })).toStrictEqual([
      problemOf({ key: "220", rule: MERGE_QUEUE_RULE }),
      problemOf({ key: "219", rule: MERGE_QUEUE_RULE }),
    ])
  })

  it("passes a merge group whose pull requests' squash commits date every entry, those of the group included", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-20T10:00:00Z", subject: "✨ feat(courses): add courses (#218)" })
    repository.commit({ committedAt: "2026-11-21T10:00:00Z", subject: "🐛 fix(auth): keep the locale (#220)" })
    repository.commit({ committedAt: "2026-11-21T10:00:01Z", subject: "⚙️ ci(queue): test pull requests together (#221)" })
    writeEntries({ keys: ["218", "220", "221"], repository })

    expect(
      unreleasedEntryProblems({ changelog: await readEnglish({ repository }), run: { baseRef: "", ref: MERGE_GROUP_REF } }),
    ).toStrictEqual([])
  })

  it("fails main while any entry is unreleased", () => {
    expect(unreleasedEntryProblems({ changelog, run: { baseRef: "", ref: MAIN_REF } })).toStrictEqual([
      problemOf({ key: "220", rule: "on main, no entry may" }),
      problemOf({ key: "219", rule: "on main, no entry may" }),
    ])
  })

  it.each([
    { run: { baseRef: "", ref: "" }, scope: "a local build" },
    { run: { baseRef: "feat/changelog-pr-links", ref: PULL_REQUEST_REF }, scope: "a pull request into another pull request's branch" },
    { run: { baseRef: "", ref: "refs/heads/feat/changelog-pr-links" }, scope: "a branch other than main" },
  ])("lets $scope list unreleased entries", ({ run }) => {
    expect(unreleasedEntryProblems({ changelog, run })).toStrictEqual([])
  })
})

describe("FUMADOCS.ENTRY_KEY", () => {
  it.each(["1", "202", COMMIT_HASH])("accepts %s, a pull request number or a full commit hash", (key) => {
    expect(FUMADOCS.ENTRY_KEY.test(key)).toBe(true)
  })

  it.each(["0", "0202", "pr-202", COMMIT_HASH.slice(0, 9), COMMIT_HASH.toUpperCase(), "2026-11-16-courses"])("rejects %s", (key) => {
    expect(FUMADOCS.ENTRY_KEY.test(key)).toBe(false)
  })
})

describe(pullRequestOf, () => {
  it("reads the number of the pull request a workflow runs for", () => {
    expect(pullRequestOf("refs/pull/202/merge")).toBe("202")
  })

  it("reads the number of the pull request whose merge queue entry a workflow tests", () => {
    expect(pullRequestOf(MERGE_GROUP_REF)).toBe("221")
  })

  it.each(["refs/heads/main", "refs/tags/v2026.11.16", "refs/heads/gh-readonly-queue/beta/pr-221-0b9a1b98", ""])(
    "finds no pull request in %j",
    (ref) => {
      expect(pullRequestOf(ref)).toBeUndefined()
    },
  )
})

const DEPLOYED_COMMIT = "4f9c2d1e8b7a6f5e4d3c2b1a0f9e8d7c6b5a4f3e"

const EARLIER_COMMIT = "9a8b7c6d5e4f3a2b1c0d9e8f7a6b5c4d3e2f1a0b"

const CHANGELOG_LINK = "See the [changelog](https://saasyland.com/docs/project/changelog)."

const CHANGELOG: Changelog["contents"] = {
  days: [
    {
      date: "2026-11-14",
      entries: [
        { key: "151", release: "v2026.11.14.2", source: "- Videos play with captions. See [Videos](/docs/features/videos).\n" },
        { key: DEPLOYED_COMMIT, release: "v2026.11.14.2", source: "- Dependencies updated.\n" },
        {
          key: "150",
          release: "v2026.11.14",
          source: "- Dependencies updated, see [Vite+](https://viteplus.dev/).\n- Fixed: the logo scrolls to the top.\n",
        },
      ],
    },
    {
      date: "2026-11-13",
      entries: [
        { key: "120", release: "v2026.11.14", source: "- Courses.\n" },
        { key: EARLIER_COMMIT, release: undefined, source: "- Payments.\n" },
      ],
    },
  ],
  unreleased: [{ key: "152", source: "- Changelog entries.\n" }],
}

describe(releaseNotes, () => {
  it("gives a release the entries it shipped, newest first and across days, with absolute site links and every bullet ending with the pull request it came from", () => {
    expect(releaseNotes({ changelog: CHANGELOG, tag: "v2026.11.14" })).toBe(
      [
        "- Dependencies updated, see [Vite+](https://viteplus.dev/). (#150)",
        "- Fixed: the logo scrolls to the top. (#150)",
        "- Courses. (#120)",
      ].join("\n"),
    )
  })

  it("leaves out the entries of other releases and the ones not on main yet, and names the commit of an entry without a pull request", () => {
    expect(releaseNotes({ changelog: CHANGELOG, tag: "v2026.11.14.2" })).toBe(
      `- Videos play with captions. See [Videos](https://saasyland.com/docs/features/videos). (#151)\n- Dependencies updated. (${DEPLOYED_COMMIT})`,
    )
  })

  it("gives the release a production deploy publishes the entries that reached main since the previous release tag", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-14T09:00:00Z", subject: "✨ feat(courses): add courses (#10)" })
    repository.tag("v2026.11.14")
    repository.commit({ committedAt: "2026-11-14T10:00:00Z", subject: "🐛 fix(auth): keep the locale (#11)" })
    repository.commit({ committedAt: "2026-11-14T11:00:00Z", subject: "🚀 perf(worker): load less (#12)" })

    for (const key of ["10", "11", "12"]) {
      repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${key}.${I18N.DEFAULT_LOCALE}.mdx`, source: `- Change ${key}.\n` })
    }

    const changelog = await readEnglish({ repository, upcomingRelease: "v2026.11.14.2" })

    expect(releaseNotes({ changelog, tag: "v2026.11.14.2" })).toBe("- Change 12. (#12)\n- Change 11. (#11)")
    expect(releaseNotes({ changelog, tag: "v2026.11.14" })).toBe("- Change 10. (#10)")
  })

  it("gives the release of one push every pull request of the merge group that push brought to main", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-21T09:00:00Z", subject: "✨ feat(courses): add courses (#10)" })
    repository.tag("v2026.11.21")
    repository.commit({ committedAt: "2026-11-21T10:00:00Z", subject: "🐛 fix(auth): keep the locale (#11)" })
    repository.commit({ committedAt: "2026-11-21T10:00:01Z", subject: "🚀 perf(worker): load less (#12)" })
    repository.commit({ committedAt: "2026-11-21T10:00:02Z", subject: "📚 docs(ci): describe the merge queue (#13)" })

    for (const key of ["10", "11", "12", "13"]) {
      repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${key}.${I18N.DEFAULT_LOCALE}.mdx`, source: `- Change ${key}.\n` })
    }

    const changelog = await readEnglish({ repository, upcomingRelease: "v2026.11.21.2" })

    expect(releaseNotes({ changelog, tag: "v2026.11.21.2" })).toBe("- Change 13. (#13)\n- Change 12. (#12)\n- Change 11. (#11)")
  })

  it("links to the changelog when the release shipped no entry", () => {
    expect(releaseNotes({ changelog: CHANGELOG, tag: "v2026.11.14.3" })).toBe(CHANGELOG_LINK)
  })
})
