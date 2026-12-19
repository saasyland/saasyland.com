import { describe, expect, it } from "vite-plus/test"

import { createGitRepository } from "~/src/platform/testing/lib/git-repository"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { datePages, pageDates, readCommitDates, sourcesOf } from "~/src/lib/page-dates"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GERMAN: SupportedLocale = "de-DE"
const FIRST = "2026-11-01T10:00:00.000Z"
const SECOND = "2026-11-10T22:30:00.000Z"
const THIRD = "2026-11-20T08:15:00.000Z"
const FOURTH = "2026-12-04T14:44:00.000Z"
const FIFTH = "2026-12-05T09:00:00.000Z"
const SEO_PAGE = `${ROUTES.DOCS.INDEX}/features/seo`

const docsFile = ({ locale, name }: { readonly locale: string; readonly name: string }): string => `content/docs/${name}.${locale}.mdx`
const termsFile = (locale: string): string => `messages/${locale}/pages.legal.terms.json`
const page = ({ body, frontmatter }: { readonly body: string; readonly frontmatter: readonly string[] }): string =>
  ["---", ...frontmatter, "---", "", body, ""].join("\n")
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

describe("readCommitDates", () => {
  it("dates each file by the last commit that changed it", () => {
    const { path } = createSite()
    const dates = readCommitDates({
      cwd: path,
      files: [
        docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/seo" }),
        docsFile({ locale: GERMAN, name: "features/seo" }),
        termsFile(I18N.DEFAULT_LOCALE),
      ],
    })

    expect([...dates]).toStrictEqual([
      [docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/seo" }), FIRST],
      [docsFile({ locale: GERMAN, name: "features/seo" }), SECOND],
      [termsFile(I18N.DEFAULT_LOCALE), THIRD],
    ])
  })

  it("skips a commit that changes only what the head shows: a page's metaTitle and metaDescription, and a namespace's metadata", () => {
    const repository = createGitRepository()
    const seo = docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/seo" })
    const terms = termsFile(I18N.DEFAULT_LOCALE)

    repository.writeFile({ file: seo, source: page({ body: "Every page has a title.", frontmatter: ['title: "SEO"'] }) })
    repository.writeFile({ file: terms, source: JSON.stringify({ metadata: { title: "Terms" }, title: "Terms" }) })
    repository.commit({ committedAt: FIRST, subject: "feat: write the pages" })
    repository.writeFile({
      file: seo,
      source: page({
        body: "Every page has a title.",
        frontmatter: ['title: "SEO"', 'metaDescription: "How each page is found."', 'metaTitle: "SEO and sitemaps"'],
      }),
    })
    repository.writeFile({
      file: terms,
      source: JSON.stringify({ metadata: { description: "The terms of sale.", title: "Terms of sale" }, title: "Terms" }),
    })
    repository.commit({ committedAt: SECOND, subject: "fix(seo): give every page a search title" })

    expect([...readCommitDates({ cwd: repository.path, files: [seo, terms] })]).toStrictEqual([
      [seo, FIRST],
      [terms, FIRST],
    ])

    repository.writeFile({
      file: seo,
      source: page({
        body: "Every page has a title and a description.",
        frontmatter: ['title: "SEO"', 'metaDescription: "Where each page is found."', 'metaTitle: "SEO and sitemaps"'],
      }),
    })
    repository.writeFile({
      file: terms,
      source: JSON.stringify({ metadata: { description: "The terms of sale.", title: "Terms of sale" }, title: "Terms of sale" }),
    })
    repository.commit({ committedAt: THIRD, subject: "docs: describe the descriptions" })
    repository.writeFile({
      file: seo,
      source: page({
        body: "Every page has a title and a description.",
        frontmatter: ['title: "Search"', 'metaDescription: "Where each page is found."', 'metaTitle: "Search and sitemaps"'],
      }),
    })
    repository.commit({ committedAt: FOURTH, subject: "docs: rename the page" })

    expect([...readCommitDates({ cwd: repository.path, files: [seo, terms] })]).toStrictEqual([
      [seo, FOURTH],
      [terms, THIRD],
    ])
  })

  it("counts every change to messages it cannot read and to other files, and dates a file written again by its return", () => {
    const repository = createGitRepository()
    const terms = termsFile(I18N.DEFAULT_LOCALE)
    const prices = "src/data/license.ts"
    const changelog = `content/changelog/1.${I18N.DEFAULT_LOCALE}.mdx`

    repository.writeFile({ file: terms, source: "{}" })
    repository.writeFile({ file: prices, source: "export const PRICE = 1" })
    repository.writeFile({ file: changelog, source: "- First" })
    repository.commit({ committedAt: FIRST, subject: "feat: write the site" })
    repository.writeFile({ file: prices, source: "export const PRICE = 2" })
    repository.removeFile(changelog)
    repository.commit({ committedAt: SECOND, subject: "fix: raise the price and drop the entry" })
    repository.writeFile({ file: changelog, source: "- First" })
    repository.commit({ committedAt: THIRD, subject: "docs: bring the entry back" })
    repository.writeFile({ file: terms, source: "[]" })
    repository.commit({ committedAt: FOURTH, subject: "fix: write the terms as a list" })
    repository.writeFile({ file: terms, source: "[ ]" })
    repository.commit({ committedAt: FIFTH, subject: "style: space the list" })

    expect(readCommitDates({ cwd: repository.path, files: [terms, prices, changelog] })).toStrictEqual(
      new Map([
        [terms, FIFTH],
        [prices, SECOND],
        [changelog, THIRD],
      ]),
    )
  })

  it("fails in a shallow clone, whose history is missing", () => {
    const clone = createSite().cloneShallow()

    expect(() => datePages({ cwd: clone, pages: [englishPage(SEO_PAGE)] })).toThrow(
      `${clone} is a shallow clone: run git fetch --unshallow`,
    )
  })

  it("fails in a partial clone instead of fetching the files of its history one by one", () => {
    const clone = createSite().cloneWithoutTrees()

    expect(() => readCommitDates({ cwd: clone, files: [] })).toThrow(`${clone} is a partial clone without the files of its history`)
  })
})

describe("sourcesOf", () => {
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

describe("pageDates", () => {
  it("dates a page by its label, locale and pathname, as the docs index does before the pages exist", () => {
    const { path } = createSite()
    const english = { label: SEO_PAGE, locale: I18N.DEFAULT_LOCALE, pathname: SEO_PAGE }
    const german = { label: `/${GERMAN}${SEO_PAGE}`, locale: GERMAN, pathname: SEO_PAGE }
    const dateOf = pageDates({ cwd: path, pages: [english, german] })

    expect([dateOf(english), dateOf(german)]).toStrictEqual([FIRST, SECOND])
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
      englishPage(ROUTES.DOCS.PROJECT.CHANGELOG.INDEX),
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

    repository.writeFile({ file: docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/new" }), source: "# New" })

    expect(() => datePages({ cwd: repository.path, pages: [englishPage(`${ROUTES.DOCS.INDEX}/features/new`)] })).toThrow(
      `${APP_URL}/docs/features/new is built from ${docsFile({ locale: I18N.DEFAULT_LOCALE, name: "features/new" })}, which no commit has changed: commit it before building`,
    )
  })
})
