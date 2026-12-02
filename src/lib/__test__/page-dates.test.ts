import { describe, expect, it } from "vite-plus/test"

import { createGitRepository } from "~/src/platform/testing/lib/git-repository"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { datePages, readCommitDates, sourcesOf } from "~/src/lib/page-dates"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GERMAN: SupportedLocale = "de-DE"
const FIRST = "2026-11-01T10:00:00.000Z"
const SECOND = "2026-11-10T22:30:00.000Z"
const THIRD = "2026-11-20T08:15:00.000Z"
const SEO_PAGE = `${ROUTES.DOCS.INDEX}/features/seo`

const docsFile = (name: string, locale: string): string => `content/docs/${name}.${locale}.mdx`
const englishPage = (pathname: string) => ({ canonical: `${APP_URL}${pathname}`, lang: I18N.DEFAULT_LOCALE })
const germanPage = (pathname: string) => ({ canonical: `${APP_URL}/${GERMAN}${pathname}`, lang: GERMAN })

const createSite = () => {
  const repository = createGitRepository()

  repository.writeFile(docsFile("features/seo", I18N.DEFAULT_LOCALE), "# SEO")
  repository.writeFile(docsFile("features/seo", GERMAN), "# SEO")
  repository.writeFile(docsFile("index", I18N.DEFAULT_LOCALE), "# Docs")
  repository.writeFile(docsFile("project/changelog", I18N.DEFAULT_LOCALE), "# Changelog")
  repository.writeFile(`content/changelog/1.${I18N.DEFAULT_LOCALE}.mdx`, "- First")
  repository.writeFile(`messages/${I18N.DEFAULT_LOCALE}/pages.legal.terms.json`, "{}")
  repository.writeFile(`messages/${GERMAN}/pages.legal.terms.json`, "{}")
  repository.commit("feat: write the site", FIRST)
  repository.writeFile(docsFile("features/seo", GERMAN), "# Suchmaschinen")
  repository.writeFile(`content/changelog/2.${I18N.DEFAULT_LOCALE}.mdx`, "- Second")
  repository.commit("docs: translate the SEO page", SECOND)
  repository.writeFile(`messages/${I18N.DEFAULT_LOCALE}/pages.legal.terms.json`, '{ "title": "Terms" }')
  repository.writeFile(docsFile("index", I18N.DEFAULT_LOCALE), "# Documentation")
  repository.commit("fix: reword the terms", THIRD)

  return repository
}

describe("readCommitDates", () => {
  it("dates each file by the last commit that changed it", () => {
    const { path } = createSite()
    const dates = readCommitDates(path)

    expect(dates.get(docsFile("features/seo", I18N.DEFAULT_LOCALE))).toBe(FIRST)
    expect(dates.get(docsFile("features/seo", GERMAN))).toBe(SECOND)
    expect(dates.get(`messages/${I18N.DEFAULT_LOCALE}/pages.legal.terms.json`)).toBe(THIRD)
  })

  it("fails in a shallow clone, whose history is missing", () => {
    const clone = createSite().cloneShallow()

    expect(() => datePages({ cwd: clone, pages: [englishPage(SEO_PAGE)] })).toThrow(
      `${clone} is a shallow clone: run git fetch --unshallow`,
    )
  })

  it("fails in a clone without the trees of its history instead of fetching them one by one", () => {
    const clone = createSite().cloneWithoutTrees()

    expect(() => readCommitDates(clone)).toThrow(`${clone} is a clone without the trees of its history`)
  })
})

describe("sourcesOf", () => {
  it("names a docs page's file in the page's locale, and a section's index file", () => {
    const { path } = createSite()

    expect(sourcesOf({ cwd: path, locale: GERMAN, pathname: SEO_PAGE })).toStrictEqual([docsFile("features/seo", GERMAN)])
    expect(sourcesOf({ cwd: path, locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.DOCS.INDEX })).toStrictEqual([
      docsFile("index", I18N.DEFAULT_LOCALE),
    ])
  })

  it("adds the changelog entries of the page's locale to the changelog page", () => {
    const { path } = createSite()

    expect(sourcesOf({ cwd: path, locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.DOCS.PROJECT.CHANGELOG })).toStrictEqual([
      `content/changelog/1.${I18N.DEFAULT_LOCALE}.mdx`,
      `content/changelog/2.${I18N.DEFAULT_LOCALE}.mdx`,
      docsFile("project/changelog", I18N.DEFAULT_LOCALE),
    ])
  })
})

describe("datePages", () => {
  it("keeps the modification time a page names in its head, as a blog post does", () => {
    const { path } = createSite()
    const post = { ...englishPage(`${ROUTES.BLOG.INDEX}/a-post`), modified: "2026-10-05T00:00:00.000Z" }

    expect(datePages({ cwd: path, pages: [post] })).toStrictEqual([post])
  })

  it("dates every other page by the newest commit that changed its sources in its own locale", () => {
    const { path } = createSite()
    const pages = [
      englishPage(SEO_PAGE),
      germanPage(SEO_PAGE),
      englishPage(ROUTES.DOCS.PROJECT.CHANGELOG),
      englishPage(ROUTES.TERMS),
      germanPage(ROUTES.TERMS),
      englishPage(ROUTES.DOCS.INDEX),
    ]

    expect(datePages({ cwd: path, pages }).map(({ modified }) => modified)).toStrictEqual([FIRST, SECOND, SECOND, THIRD, FIRST, THIRD])
  })

  it("fails for a page without sources and for a page built from a file no commit has changed", () => {
    const repository = createSite()

    expect(() => datePages({ cwd: repository.path, pages: [englishPage("/unknown")] })).toThrow(
      `${APP_URL}/unknown has no sources in PAGE_SOURCES (src/lib/page-dates.ts), so the sitemap cannot date it`,
    )

    repository.writeFile(docsFile("features/new", I18N.DEFAULT_LOCALE), "# New")

    expect(() => datePages({ cwd: repository.path, pages: [englishPage(`${ROUTES.DOCS.INDEX}/features/new`)] })).toThrow(
      `${APP_URL}/docs/features/new is built from ${docsFile("features/new", I18N.DEFAULT_LOCALE)}, which no commit has changed: commit it before building`,
    )
  })
})
