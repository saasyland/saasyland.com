import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { TESTING } from "~/src/modules/_core/constants/testing"

import { datePages, pageDates, sourcesOf } from "~/src/lib/build/page-dates"
import { createGitRepository } from "~/src/lib/testing/lib/git-repository"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GERMAN: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE
const FIRST = "2026-11-01T10:00:00.000Z"
const SECOND = "2026-11-10T22:30:00.000Z"
const THIRD = "2026-11-20T08:15:00.000Z"
const SEO_PAGE = `${ROUTES.DOCS.INDEX}/features/seo`

const docsFile = ({ locale, name }: { readonly locale: string; readonly name: string }): string => `content/docs/${name}.${locale}.mdx`
const englishPage = (pathname: string) => ({ canonical: `${APP_URL}${pathname}`, lang: I18N.DEFAULT_LOCALE })
const germanPage = (pathname: string) => ({ canonical: `${APP_URL}/${GERMAN}${pathname}`, lang: GERMAN })

const createSite = () => {
  const repository = createGitRepository()

  repository.writeFile({ file: docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/seo" }), source: "# SEO" })
  repository.writeFile({ file: docsFile({ locale: GERMAN, name: "features/seo" }), source: "# SEO" })
  repository.writeFile({ file: docsFile({ locale: I18N.DEFAULT_LOCALE, name: "index" }), source: "# Docs" })
  repository.writeFile({ file: docsFile({ locale: I18N.DEFAULT_LOCALE, name: "project/changelog" }), source: "# Changelog" })
  repository.writeFile({ file: `content/changelog/1.${I18N.DEFAULT_LOCALE}.mdx`, source: "- First" })
  repository.writeFile({ file: `messages/${I18N.DEFAULT_LOCALE}/pages.legal.terms.json`, source: "{}" })
  repository.writeFile({ file: `messages/${GERMAN}/pages.legal.terms.json`, source: "{}" })
  repository.commit({ committedAt: FIRST, subject: "feat: write the site" })
  repository.writeFile({ file: docsFile({ locale: GERMAN, name: "features/seo" }), source: "# Suchmaschinen" })
  repository.writeFile({ file: `content/changelog/2.${I18N.DEFAULT_LOCALE}.mdx`, source: "- Second" })
  repository.commit({ committedAt: SECOND, subject: "docs: translate the SEO page" })
  repository.writeFile({ file: `messages/${I18N.DEFAULT_LOCALE}/pages.legal.terms.json`, source: '{ "title": "Terms" }' })
  repository.writeFile({ file: docsFile({ locale: I18N.DEFAULT_LOCALE, name: "index" }), source: "# Documentation" })
  repository.commit({ committedAt: THIRD, subject: "fix: reword the terms" })

  return repository
}

describe(sourcesOf, () => {
  it("names a docs page's file in the page's locale, and a section's index file", () => {
    const { path } = createSite()

    expect(sourcesOf({ cwd: path, locale: GERMAN, pathname: SEO_PAGE })).toStrictEqual([docsFile({ locale: GERMAN, name: "features/seo" })])
    expect(sourcesOf({ cwd: path, locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.DOCS.INDEX })).toStrictEqual([
      docsFile({ locale: I18N.DEFAULT_LOCALE, name: "index" }),
    ])
  })

  it("adds the changelog entries of the page's locale to the changelog page", () => {
    const { path } = createSite()

    expect(sourcesOf({ cwd: path, locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.DOCS.PROJECT.CHANGELOG.INDEX })).toStrictEqual([
      `content/changelog/1.${I18N.DEFAULT_LOCALE}.mdx`,
      `content/changelog/2.${I18N.DEFAULT_LOCALE}.mdx`,
      docsFile({ locale: I18N.DEFAULT_LOCALE, name: "project/changelog" }),
    ])
  })
})

describe(pageDates, () => {
  it("dates a page by its locale and pathname, as the docs index does before the pages exist", async () => {
    const { dateOf } = await pageDates(createSite().path)

    expect(dateOf({ locale: I18N.DEFAULT_LOCALE, pathname: SEO_PAGE })).toBe(FIRST)
    expect(dateOf({ locale: GERMAN, pathname: SEO_PAGE })).toBe(SECOND)
  })

  it("dates a file that was removed and written again by its return", async () => {
    const repository = createGitRepository()
    const seo = docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/seo" })

    repository.writeFile({ file: seo, source: "# SEO" })
    repository.commit({ committedAt: FIRST, subject: "feat: write the page" })
    repository.removeFile(seo)
    repository.commit({ committedAt: SECOND, subject: "docs: remove the page" })
    repository.writeFile({ file: seo, source: "# SEO" })
    repository.commit({ committedAt: THIRD, subject: "docs: bring the page back" })

    const { dateOf } = await pageDates(repository.path)

    expect(dateOf({ locale: I18N.DEFAULT_LOCALE, pathname: SEO_PAGE })).toBe(THIRD)
  })

  it("skips a commit that changes only a page's search title and description, not one that changes its text or title too", async () => {
    const repository = createGitRepository()
    const english = docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/seo" })
    const german = docsFile({ locale: GERMAN, name: "features/seo" })
    const titled = ["---", "title: SEO", "metaTitle: Sitemaps and robots.txt", "---", "", "Text"].join("\n")
    const described = ["---", "title: SEO", "metaTitle: Sitemaps", "metaDescription: How pages are found", "---", "", "Text"].join("\n")

    repository.writeFile({ file: english, source: titled })
    repository.writeFile({ file: german, source: titled })
    repository.commit({ committedAt: FIRST, subject: "feat: write the page" })
    repository.writeFile({ file: english, source: described })
    repository.writeFile({ file: german, source: described.replace("title: SEO", "title: Suchmaschinen") })
    repository.commit({ committedAt: SECOND, subject: "fix(seo): describe the page to search engines" })

    const { dateOf } = await pageDates(repository.path)

    expect(dateOf({ locale: I18N.DEFAULT_LOCALE, pathname: SEO_PAGE })).toBe(FIRST)
    expect(dateOf({ locale: GERMAN, pathname: SEO_PAGE })).toBe(SECOND)
  })

  it("fails in a shallow clone, whose history would date every page wrongly", async () => {
    const clone = createSite().cloneShallow()

    await expect(pageDates(clone)).rejects.toThrow(
      `${clone} is a shallow clone without the history that dates every page: run git fetch --unshallow`,
    )
  })

  it.each(Object.values(TESTING.PARTIAL_CLONE_FILTER))(
    "fails in a clone made with --filter=%s instead of fetching its history object by object",
    async (filter) => {
      const clone = createSite().clonePartially(filter)

      await expect(pageDates(clone)).rejects.toThrow(`Git cannot read the whole history of ${clone}`)
    },
  )
})

describe(datePages, () => {
  it("keeps the modification time a page names in its head, as a blog post does", async () => {
    const { path } = createSite()
    const post = { ...englishPage(`${ROUTES.BLOG.INDEX}/a-post`), modified: "2026-10-05T00:00:00.000Z" }

    await expect(datePages({ cwd: path, pages: [post] })).resolves.toStrictEqual([post])
  })

  it("dates every other page by the newest commit that changed its sources in its own locale", async () => {
    const { path } = createSite()
    const pages = [
      englishPage(SEO_PAGE),
      germanPage(SEO_PAGE),
      englishPage(ROUTES.DOCS.PROJECT.CHANGELOG.INDEX),
      englishPage(ROUTES.TERMS),
      germanPage(ROUTES.TERMS),
      englishPage(ROUTES.DOCS.INDEX),
    ]

    const dated = await datePages({ cwd: path, pages })

    expect(dated.map(({ modified }) => modified)).toStrictEqual([FIRST, SECOND, SECOND, THIRD, FIRST, THIRD])
  })

  it("fails for a page without sources and for a page built from a file no commit has changed", async () => {
    const repository = createSite()

    await expect(datePages({ cwd: repository.path, pages: [englishPage("/unknown")] })).rejects.toThrow(
      `/unknown has no sources in PAGE_SOURCES (src/lib/build/page-dates.ts), so the sitemap cannot date it`,
    )

    repository.writeFile({ file: docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/new" }), source: "# New" })

    await expect(datePages({ cwd: repository.path, pages: [englishPage(`${ROUTES.DOCS.INDEX}/features/new`)] })).rejects.toThrow(
      `/docs/features/new is built from ${docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/new" })}, which no commit has changed: commit it before building`,
    )
  })
})
