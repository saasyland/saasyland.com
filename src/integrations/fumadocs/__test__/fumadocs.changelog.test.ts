import { execFileSync } from "node:child_process"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { listChangelogEntries, listChangelogPages } from "~/src/integrations/fumadocs/fumadocs.changelog"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { GITHUB } from "~/src/integrations/github/github.constants"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { TIME } from "~/src/modules/_core/constants/time"
import type { Testing } from "~/src/modules/_core/types/testing"

import { createGitRepository } from "~/src/lib/testing/lib/git-repository"
import { present } from "~/src/lib/testing/lib/present"

vi.mock(import("node:child_process"), { spy: true })

const PAGE = `content/docs/project/changelog.${I18N.DEFAULT_LOCALE}.mdx`
const INTRODUCTION = "Each section lists the changes that reached `main` on that day."
const CHANGELOG_PAGE = `${INTRODUCTION}\n\n<ChangelogEntries unreleased="Unreleased" />\n`
const MANY_CHANGES = 100
const DAYS = { CLOSE: "</ChangelogDays>", OPEN: "<ChangelogDays>" } as const
const FIRST_DAY = Date.parse("2026-11-01T12:00:00Z")
const FIRST_PULL_REQUEST = 100

const repositoryWithEntries = (): Testing["gitRepository"] => {
  const repository = createGitRepository()

  repository.commit({ committedAt: "2026-11-13T15:19:27Z", subject: "✨ feat(courses): add courses (#10)" })
  repository.commit({ committedAt: "2026-11-13T18:00:00Z", subject: "🐛 fix(auth): keep the locale (#11)" })
  repository.commit({ committedAt: "2026-11-15T23:27:18Z", subject: "🚀 perf(modules): keep drizzle out of the browser (#12)" })
  repository.writeFile({
    file: `${FUMADOCS.CHANGELOG.DIRECTORY}/10.${I18N.DEFAULT_LOCALE}.mdx`,
    source: "- Courses: `/courses` lists them. See [Courses](/docs/features/courses).\n",
  })
  repository.writeFile({
    file: `${FUMADOCS.CHANGELOG.DIRECTORY}/11.${I18N.DEFAULT_LOCALE}.mdx`,
    source: "- Fixed: verification links keep the locale.\n- Fixed: so do reset links, at $<year>.\n",
  })
  repository.writeFile({
    file: `${FUMADOCS.CHANGELOG.DIRECTORY}/12.${I18N.DEFAULT_LOCALE}.mdx`,
    source: "- The browser no longer downloads Drizzle.\n",
  })
  repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/13.${I18N.DEFAULT_LOCALE}.mdx`, source: "- Changelog entries.\n" })

  return repository
}

const repositoryWithDays = (count: number): Testing["gitRepository"] => {
  const repository = createGitRepository()

  for (const day of Array.from({ length: count }, (_, index) => index)) {
    const pullRequest = String(FIRST_PULL_REQUEST + day)

    repository.commit({
      committedAt: new Date(FIRST_DAY + day * TIME.MILLISECONDS_PER_DAY).toISOString(),
      subject: `📚 docs: day ${day} (#${pullRequest})`,
    })
    repository.writeFile({
      file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${pullRequest}.${I18N.DEFAULT_LOCALE}.mdx`,
      source: `- Change of day ${day}.\n`,
    })
  }

  return repository
}

const listIn = ({ repository, source }: { readonly repository: Testing["gitRepository"]; readonly source: string }) =>
  listChangelogEntries({ cwd: repository.path, path: `${repository.path}/${PAGE}`, source })

const runIn = ({ baseRef, ref }: { baseRef: string; ref: string }): void => {
  vi.stubEnv("GITHUB_BASE_REF", baseRef)
  vi.stubEnv("GITHUB_REF", ref)
}

beforeEach(() => {
  runIn({ baseRef: "", ref: "" })
  vi.stubEnv("RELEASE_TAG", "")
})

describe("changelog entries", () => {
  it("lists every day in full under its date in the page's locale, newest first, however many changes the newest day holds, and gives each heading the day as its id", async () => {
    const repository = repositoryWithEntries()

    repository.commit({ committedAt: "2026-12-01T04:00:00Z", subject: "📚 docs(changelog): give each change its own entry (#13)" })
    repository.writeFile({
      file: `${FUMADOCS.CHANGELOG.DIRECTORY}/13.${I18N.DEFAULT_LOCALE}.mdx`,
      source: Array.from({ length: MANY_CHANGES }, (_, index) => `- Change ${index}.`).join("\n"),
    })
    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/13.pl-PL.mdx`, source: "- Zmiana.\n" })
    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/12.pl-PL.mdx`, source: "- Zmiana.\n" })

    const page = await listIn({ repository, source: CHANGELOG_PAGE })

    expect(page).toContain(`## Tuesday, December 1, 2026 [#2026-12-01]\n\n- Change 0.`)
    expect(page).toContain(
      `- Change ${MANY_CHANGES - 1}. <ChangelogLinks pullRequest="13" />\n\n<span id="2026-11" />\n\n## Sunday, November 15, 2026 [#2026-11-15]\n\n- The browser`,
    )
    await expect(
      listChangelogEntries({
        cwd: repository.path,
        path: `${repository.path}/content/docs/project/changelog.pl-PL.mdx`,
        source: CHANGELOG_PAGE,
      }),
    ).resolves.toBe(
      [
        INTRODUCTION,
        DAYS.OPEN,
        '<span id="2026-12" />',
        "## Wtorek, 1 grudnia 2026 [#2026-12-01]",
        '- Zmiana. <ChangelogLinks pullRequest="13" />',
        '<span id="2026-11" />',
        "## Niedziela, 15 listopada 2026 [#2026-11-15]",
        '- Zmiana. <ChangelogLinks pullRequest="12" />',
        `${DAYS.CLOSE}\n`,
      ].join("\n\n"),
    )
  })

  it("puts the entries in the page's locale where the page asks for them, under the day each reached main, every bullet ending with its pull request", async () => {
    const sections = [
      INTRODUCTION,
      DAYS.OPEN,
      "## Unreleased",
      '- Changelog entries. <ChangelogLinks pullRequest="13" />',
      '<span id="2026-11" />',
      "## Sunday, November 15, 2026 [#2026-11-15]",
      '- The browser no longer downloads Drizzle. <ChangelogLinks pullRequest="12" />',
      "## Friday, November 13, 2026 [#2026-11-13]",
      [
        '- Fixed: verification links keep the locale. <ChangelogLinks pullRequest="11" />',
        '- Fixed: so do reset links, at $<year>. <ChangelogLinks pullRequest="11" />',
        '- Courses: `/courses` lists them. See [Courses](/docs/features/courses). <ChangelogLinks pullRequest="10" />',
      ].join("\n"),
      DAYS.CLOSE,
    ]

    await expect(listIn({ repository: repositoryWithEntries(), source: CHANGELOG_PAGE })).resolves.toBe(`${sections.join("\n\n")}\n`)
  })

  it("links an entry that reached main without a pull request to its commit", async () => {
    const repository = repositoryWithEntries()
    const commit = repository.commit({ committedAt: "2026-11-16T09:00:00Z", subject: "♻️ chore(deps): update packages" })

    repository.writeFile({
      file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${commit}.${I18N.DEFAULT_LOCALE}.mdx`,
      source: "- Dependencies updated.\n",
    })

    await expect(listIn({ repository, source: CHANGELOG_PAGE })).resolves.toContain(
      `## Monday, November 16, 2026 [#2026-11-16]\n\n- Dependencies updated. <ChangelogLinks commit="${commit}" />\n\n## Sunday, November 15, 2026 [#2026-11-15]`,
    )
  })

  it("fails the build of a pull request into main whose page would list another pull request's entry as unreleased", async () => {
    const repository = repositoryWithEntries()

    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/14.${I18N.DEFAULT_LOCALE}.mdx`, source: "- Pull request 14.\n" })
    runIn({ baseRef: GITHUB.MAIN_BRANCH, ref: "refs/pull/14/merge" })

    await expect(listIn({ repository, source: CHANGELOG_PAGE })).rejects.toThrow(
      "content/changelog/13.<locale>.mdx matches no commit on main, so the changelog would list it as unreleased; in pull request #14, only its own entry may wait for the merge.",
    )
  })

  it("builds a pull request into main whose own entry is the only one waiting for the merge", async () => {
    runIn({ baseRef: GITHUB.MAIN_BRANCH, ref: "refs/pull/13/merge" })

    await expect(listIn({ repository: repositoryWithEntries(), source: CHANGELOG_PAGE })).resolves.toContain("## Unreleased")
  })

  it("fails the build of main while an entry is unreleased, and leaves every other page alone", async () => {
    runIn({ baseRef: "", ref: `refs/heads/${GITHUB.MAIN_BRANCH}` })

    await expect(listIn({ repository: repositoryWithEntries(), source: CHANGELOG_PAGE })).rejects.toThrow(
      "content/changelog/13.<locale>.mdx matches no commit on main, so the changelog would list it as unreleased; on main, no entry may.",
    )
    await expect(listIn({ repository: repositoryWithEntries(), source: INTRODUCTION })).resolves.toBe(INTRODUCTION)
  })

  it("leaves out the unreleased section when every entry has reached main", async () => {
    const repository = repositoryWithEntries()

    repository.commit({ committedAt: "2026-11-16T04:00:00Z", subject: "📚 docs(changelog): give each change its own entry (#13)" })

    await expect(listIn({ repository, source: CHANGELOG_PAGE })).resolves.toContain(
      `${INTRODUCTION}\n\n${DAYS.OPEN}\n\n<span id="2026-11" />\n\n## Monday, November 16, 2026 [#2026-11-16]\n\n- Changelog entries. <ChangelogLinks pullRequest="13" />\n\n## Sunday, November 15, 2026 [#2026-11-15]`,
    )
  })

  it("lists no days while no entry has reached main", async () => {
    const repository = createGitRepository()

    repository.commit({ committedAt: "2026-11-16T09:00:00Z", subject: "♻️ chore(deps): update packages" })
    repository.writeFile({ file: `${FUMADOCS.CHANGELOG.DIRECTORY}/13.${I18N.DEFAULT_LOCALE}.mdx`, source: "- Changelog entries.\n" })

    await expect(listIn({ repository, source: CHANGELOG_PAGE })).resolves.toBe(
      `${INTRODUCTION}\n\n${DAYS.OPEN}\n\n## Unreleased\n\n- Changelog entries. <ChangelogLinks pullRequest="13" />\n\n${DAYS.CLOSE}\n`,
    )
  })

  it("leaves every other page as it is", async () => {
    await expect(listIn({ repository: repositoryWithEntries(), source: INTRODUCTION })).resolves.toBe(INTRODUCTION)
  })
})

describe("changelog pages", () => {
  it("shows the newest days on the changelog page, a fixed number of them, and gives every older page its days, newest first, each page ending with the pager", async () => {
    const repository = repositoryWithDays(FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1)
    const page = await listIn({ repository, source: CHANGELOG_PAGE })
    const changelogs = await listChangelogPages({ cwd: repository.path, locales: [I18N.DEFAULT_LOCALE] })
    const { days, pages } = present(changelogs.get(I18N.DEFAULT_LOCALE))

    expect(page).toContain(`## Monday, November 2, 2026 [#2026-11-02]`)
    expect(page).toContain(`${DAYS.OPEN}\n\n<span id="2026-11" />\n\n## Wednesday, November 4, 2026 [#2026-11-04]`)
    expect(page).not.toContain("[#2026-11-01]")
    expect(page.endsWith(`${DAYS.CLOSE}\n\n<ChangelogPager page={1} pages={2} />\n`)).toBe(true)
    expect(days).toHaveLength(FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1)
    expect(days.at(-1)).toBe("2026-11-01")
    expect([...pages.keys()]).toStrictEqual([2])
    expect(pages.get(2)).toBe(
      [
        DAYS.OPEN,
        "## Sunday, November 1, 2026 [#2026-11-01]",
        `- Change of day 0. <ChangelogLinks pullRequest="${FIRST_PULL_REQUEST}" />`,
        DAYS.CLOSE,
        "<ChangelogPager page={2} pages={2} />\n",
      ].join("\n\n"),
    )
  })

  it("gives a changelog that fits the first page no older pages and no pager", async () => {
    const repository = repositoryWithEntries()
    const changelogs = await listChangelogPages({ cwd: repository.path, locales: [I18N.DEFAULT_LOCALE] })
    const { days, pages } = present(changelogs.get(I18N.DEFAULT_LOCALE))

    expect(days).toStrictEqual(["2026-11-15", "2026-11-13"])
    expect(pages.size).toBe(0)
    await expect(listIn({ repository, source: CHANGELOG_PAGE })).resolves.not.toContain("<ChangelogPager")
  })

  it("writes the older pages of every locale in its language and reads the Git history once for all of them", async () => {
    const repository = repositoryWithDays(FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1)

    for (const day of Array.from({ length: FUMADOCS.CHANGELOG.DAYS_PER_PAGE + 1 }, (_, index) => index)) {
      repository.writeFile({
        file: `${FUMADOCS.CHANGELOG.DIRECTORY}/${FIRST_PULL_REQUEST + day}.${I18N.SUPPORTED_LOCALE.PL_PL}.mdx`,
        source: `- Zmiana z dnia ${day}.\n`,
      })
    }

    vi.mocked(execFileSync).mockClear()
    const changelogs = await listChangelogPages({
      cwd: repository.path,
      locales: [I18N.SUPPORTED_LOCALE.EN_US, I18N.SUPPORTED_LOCALE.PL_PL],
    })

    expect(changelogs.get(I18N.SUPPORTED_LOCALE.EN_US)?.pages.get(2)).toContain(
      "## Sunday, November 1, 2026 [#2026-11-01]\n\n- Change of day 0.",
    )
    expect(changelogs.get(I18N.SUPPORTED_LOCALE.PL_PL)?.pages.get(2)).toContain(
      "## Niedziela, 1 listopada 2026 [#2026-11-01]\n\n- Zmiana z dnia 0.",
    )
    expect(vi.mocked(execFileSync).mock.calls.map(([, args]) => args?.[0])).toStrictEqual(["rev-parse", "log"])
  })
})

describe("changelog releases", () => {
  it("links each entry to the first release that shipped it, the production build's own entries to the release it is about to publish, and none before the first release", async () => {
    const repository = repositoryWithEntries()

    repository.tag("v2026.11.15")
    repository.commit({ committedAt: "2026-11-16T04:00:00Z", subject: "📚 docs(changelog): give each change its own entry (#13)" })
    vi.stubEnv("RELEASE_TAG", "v2026.11.16")

    const page = await listIn({ repository, source: CHANGELOG_PAGE })

    expect(page).toContain('- Changelog entries. <ChangelogLinks pullRequest="13" release="v2026.11.16" />')
    expect(page).toContain('- The browser no longer downloads Drizzle. <ChangelogLinks pullRequest="12" release="v2026.11.15" />')
    expect(page).toContain('at $<year>. <ChangelogLinks pullRequest="11" />')
  })

  it("refuses a release tag that the release job would not create", async () => {
    vi.stubEnv("RELEASE_TAG", "v2.0.0")

    await expect(listIn({ repository: repositoryWithEntries(), source: CHANGELOG_PAGE })).rejects.toThrow("RELEASE_TAG")
  })
})
