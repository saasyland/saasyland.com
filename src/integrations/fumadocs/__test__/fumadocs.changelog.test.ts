import { VFile } from "vfile"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { type GitRepository, createGitRepository } from "~/src/platform/testing/lib/git-repository"

import {
  addChangelogEntries,
  changelogEntries,
  listChangelogDays,
  listChangelogEntries,
} from "~/src/integrations/fumadocs/fumadocs.changelog"
import { I18N } from "~/src/integrations/use-intl/i18n.config"

import { LATEST_CHANGES } from "~/src/data/changelog"

import { CHANGELOG_DIRECTORY } from "~/src/lib/changelog"
import { MAIN_BRANCH } from "~/src/lib/release"

const PAGE = `content/docs/project/changelog.${I18N.DEFAULT_LOCALE}.mdx`
const INTRODUCTION = "Each section lists the changes that reached `main` on that day."
const CHANGELOG_PAGE = `${INTRODUCTION}\n\n<ChangelogEntries unreleased="Unreleased" latest="Latest changes" days="Changes by day" />\n`
const DAY_LINKS = [
  "## Changes by day",
  "### November 2026",
  ["- [Sunday, November 15](/docs/project/changelog/2026-11-15)", "- [Friday, November 13](/docs/project/changelog/2026-11-13)"].join("\n"),
]

const repositoryWithEntries = (): GitRepository => {
  const repository = createGitRepository()

  repository.commit("✨ feat(courses): add courses (#10)", "2026-11-13T15:19:27Z")
  repository.commit("🐛 fix(auth): keep the locale (#11)", "2026-11-13T18:00:00Z")
  repository.commit("🚀 perf(modules): keep drizzle out of the browser (#12)", "2026-11-15T23:27:18Z")
  repository.writeFile(
    `${CHANGELOG_DIRECTORY}/10.${I18N.DEFAULT_LOCALE}.mdx`,
    "- Courses: `/courses` lists them. See [Courses](/docs/features/courses).\n",
  )
  repository.writeFile(
    `${CHANGELOG_DIRECTORY}/11.${I18N.DEFAULT_LOCALE}.mdx`,
    "- Fixed: verification links keep the locale.\n- Fixed: so do reset links, at $<year>.\n",
  )
  repository.writeFile(`${CHANGELOG_DIRECTORY}/12.${I18N.DEFAULT_LOCALE}.mdx`, "- The browser no longer downloads Drizzle.\n")
  repository.writeFile(`${CHANGELOG_DIRECTORY}/13.${I18N.DEFAULT_LOCALE}.mdx`, "- Changelog entries.\n")

  return repository
}

const listIn = (repository: GitRepository, source: string) =>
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
  it("groups the newest days under the latest heading until they hold the latest changes, each under its weekday and date, and links every day's own page by month in the page's locale", async () => {
    const repository = repositoryWithEntries()

    repository.commit("📚 docs(changelog): give each change its own entry (#13)", "2026-12-01T04:00:00Z")
    repository.writeFile(
      `${CHANGELOG_DIRECTORY}/13.${I18N.DEFAULT_LOCALE}.mdx`,
      Array.from({ length: LATEST_CHANGES }, (_, index) => `- Change ${String(index)}.`).join("\n"),
    )
    repository.writeFile(`${CHANGELOG_DIRECTORY}/13.pl-PL.mdx`, "- Zmiana.\n")
    repository.writeFile(`${CHANGELOG_DIRECTORY}/12.pl-PL.mdx`, "- Zmiana.\n")

    const page = await listIn(repository, CHANGELOG_PAGE)

    expect(page).toContain("## Latest changes\n\n### Tuesday, December 1\n\n- Change 0.")
    expect(page).not.toContain("### Sunday, November 15\n\n- ")
    expect(page).toContain("### December 2026\n\n- [Tuesday, December 1](/docs/project/changelog/2026-12-01)\n\n### November 2026")
    await expect(
      listChangelogEntries({
        cwd: repository.path,
        path: `${repository.path}/content/docs/project/changelog.pl-PL.mdx`,
        source: CHANGELOG_PAGE,
      }),
    ).resolves.toContain("### Grudzień 2026\n\n- [Wtorek, 1 grudnia](/docs/project/changelog/2026-12-01)\n\n### Listopad 2026")
  })

  it("gives every day that reached main its entries as a page of its own, in the locale asked for", async () => {
    const days = await listChangelogDays({ cwd: repositoryWithEntries().path, locale: I18N.DEFAULT_LOCALE })

    expect([...days.keys()]).toStrictEqual(["2026-11-15", "2026-11-13"])
    expect(days.get("2026-11-15")).toBe('- The browser no longer downloads Drizzle. <ChangelogLinks pullRequest="12" />\n')
  })

  it("puts the entries in the page's locale where the page asks for them, under the day each reached main, every bullet ending with its pull request", async () => {
    const sections = [
      INTRODUCTION,
      "## Unreleased",
      '- Changelog entries. <ChangelogLinks pullRequest="13" />',
      "## Latest changes",
      "### Sunday, November 15",
      '- The browser no longer downloads Drizzle. <ChangelogLinks pullRequest="12" />',
      "### Friday, November 13",
      [
        '- Fixed: verification links keep the locale. <ChangelogLinks pullRequest="11" />',
        '- Fixed: so do reset links, at $<year>. <ChangelogLinks pullRequest="11" />',
        '- Courses: `/courses` lists them. See [Courses](/docs/features/courses). <ChangelogLinks pullRequest="10" />',
      ].join("\n"),
      ...DAY_LINKS,
    ]

    await expect(listIn(repositoryWithEntries(), CHANGELOG_PAGE)).resolves.toBe(`${sections.join("\n\n")}\n`)
  })

  it("links an entry that reached main without a pull request to its commit", async () => {
    const repository = repositoryWithEntries()
    const commit = repository.commit("♻️ chore(deps): update packages", "2026-11-16T09:00:00Z")

    repository.writeFile(`${CHANGELOG_DIRECTORY}/${commit}.${I18N.DEFAULT_LOCALE}.mdx`, "- Dependencies updated.\n")

    await expect(listIn(repository, CHANGELOG_PAGE)).resolves.toContain(
      `### Monday, November 16\n\n- Dependencies updated. <ChangelogLinks commit="${commit}" />\n\n### Sunday, November 15`,
    )
  })

  it("links each entry to the first release that shipped it, the production build's own entries to the release it is about to publish, and none before the first release", async () => {
    const repository = repositoryWithEntries()

    repository.tag("v2026.11.15")
    repository.commit("📚 docs(changelog): give each change its own entry (#13)", "2026-11-16T04:00:00Z")
    vi.stubEnv("RELEASE_TAG", "v2026.11.16")

    const page = await listIn(repository, CHANGELOG_PAGE)

    expect(page).toContain('- Changelog entries. <ChangelogLinks pullRequest="13" release="v2026.11.16" />')
    expect(page).toContain('- The browser no longer downloads Drizzle. <ChangelogLinks pullRequest="12" release="v2026.11.15" />')
    expect(page).toContain('at $<year>. <ChangelogLinks pullRequest="11" />')
  })

  it("refuses a release tag that the release job would not create", async () => {
    vi.stubEnv("RELEASE_TAG", "v2.0.0")

    await expect(listIn(repositoryWithEntries(), CHANGELOG_PAGE)).rejects.toThrow("RELEASE_TAG")
  })

  it("fails the build of a pull request into main whose page would list another pull request's entry as unreleased", async () => {
    const repository = repositoryWithEntries()

    repository.writeFile(`${CHANGELOG_DIRECTORY}/14.${I18N.DEFAULT_LOCALE}.mdx`, "- Pull request 14.\n")
    runIn({ baseRef: MAIN_BRANCH, ref: "refs/pull/14/merge" })

    await expect(listIn(repository, CHANGELOG_PAGE)).rejects.toThrow(
      "content/changelog/13.<locale>.mdx matches no commit on main, so the changelog would list it as unreleased; in pull request #14, only its own entry may wait for the merge.",
    )
  })

  it("builds a pull request into main whose own entry is the only one waiting for the merge", async () => {
    runIn({ baseRef: MAIN_BRANCH, ref: "refs/pull/13/merge" })

    await expect(listIn(repositoryWithEntries(), CHANGELOG_PAGE)).resolves.toContain("## Unreleased")
  })

  it("fails the build of main while an entry is unreleased, and leaves every other page alone", async () => {
    runIn({ baseRef: "", ref: `refs/heads/${MAIN_BRANCH}` })

    await expect(listIn(repositoryWithEntries(), CHANGELOG_PAGE)).rejects.toThrow(
      "content/changelog/13.<locale>.mdx matches no commit on main, so the changelog would list it as unreleased; on main, no entry may.",
    )
    await expect(listIn(repositoryWithEntries(), INTRODUCTION)).resolves.toBe(INTRODUCTION)
  })

  it("leaves out the unreleased section when every entry has reached main", async () => {
    const repository = repositoryWithEntries()

    repository.commit("📚 docs(changelog): give each change its own entry (#13)", "2026-11-16T04:00:00Z")

    await expect(listIn(repository, CHANGELOG_PAGE)).resolves.toContain(
      `${INTRODUCTION}\n\n## Latest changes\n\n### Monday, November 16\n\n- Changelog entries. <ChangelogLinks pullRequest="13" />\n\n### Sunday, November 15`,
    )
  })

  it("lists no days while no entry has reached main", async () => {
    const repository = createGitRepository()

    repository.commit("♻️ chore(deps): update packages", "2026-11-16T09:00:00Z")
    repository.writeFile(`${CHANGELOG_DIRECTORY}/13.${I18N.DEFAULT_LOCALE}.mdx`, "- Changelog entries.\n")

    await expect(listIn(repository, CHANGELOG_PAGE)).resolves.toBe(
      `${INTRODUCTION}\n\n## Unreleased\n\n- Changelog entries. <ChangelogLinks pullRequest="13" />\n`,
    )
  })

  it("leaves every other page as it is", async () => {
    await expect(listIn(repositoryWithEntries(), INTRODUCTION)).resolves.toBe(INTRODUCTION)
  })

  it("rewrites the document Fumadocs compiles", async () => {
    const repository = repositoryWithEntries()
    const file = new VFile({ cwd: repository.path, path: `${repository.path}/${PAGE}`, value: CHANGELOG_PAGE })

    await addChangelogEntries(file)

    expect(file.toString()).toBe(await listIn(repository, CHANGELOG_PAGE))
    expect(changelogEntries.doc.vfile).toBe(addChangelogEntries)
  })
})
