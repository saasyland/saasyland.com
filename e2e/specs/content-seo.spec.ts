import type { Page } from "@playwright/test"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import assert from "node:assert/strict"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename, join, relative } from "node:path"

import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { docsMarkdownPath } from "~/src/integrations/fumadocs/fumadocs.markdown-path"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { BUILD } from "~/src/modules/_core/constants/build"
import { ELEMENT_IDS } from "~/src/modules/_core/constants/element-ids"
import { HTTP } from "~/src/modules/_core/constants/http"

import { readPageHead } from "~/src/lib/build/page-head"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { readJson } from "~/src/lib/programs/read-json"
import { blogFeedPath } from "~/src/lib/seo/feed"
import { isoDate } from "~/src/lib/time/iso-date"

import { BLOG_POST, BLOG_POST_SLUG } from "~/e2e/data/content"
import { e2eZodSchemas } from "~/e2e/e2e.zod"
import { collapse, readerText } from "~/e2e/fixtures/reader-text"
import { breadcrumbTrails, nodesOf, structuredDataNodes } from "~/e2e/fixtures/structured-data"
import { expect, test } from "~/e2e/fixtures/test"
import { APP_GITHUB_URL, APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const LOCATION = /<loc>(?<url>[^<]+)<\/loc>/gu
const URL_ENTRY = /<url>\s*<loc>(?<url>[^<]+)<\/loc>\s*(?:<lastmod>(?<lastmod>[^<]+)<\/lastmod>)?/gu
const BLOG_POST_FILE = /^(?<slug>.+)\.(?<locale>[^.]+)\.mdx$/u
const FEED_ITEM = /<item>\s*<title>[^<]*<\/title>\s*<link>(?<link>[^<]+)<\/link>[\s\S]*?<pubDate>(?<published>[^<]+)<\/pubDate>/gu
const XML_CONTENT_TYPE = /^(?:application|text)\/xml/u
const POST_PREFIX = `${ROUTES.BLOG.INDEX}/`
const ARCHIVE_PREFIX = `${POST_PREFIX}${BLOG.ARCHIVE.PAGE_SEGMENT}/`
const UNPUBLISHED = /^published:\s*false\s*$/mu
const STRUCTURED_DATA_TYPE = /"@type":"(?<type>[^"]+)"/gu
const BLOG_PAGES = [I18N.DEFAULT_LOCALE, I18N.SUPPORTED_LOCALE.JA_JP].flatMap((locale) =>
  [ROUTES.BLOG.INDEX, BLOG_POST].map((pathname) => ({ locale, path: localizePathname({ locale, pathname }) })),
)
const DOCS_PAGE = `${ROUTES.DOCS.INDEX}/conventions/files-and-naming`
const DOCS_INDEX_ENDING = /\/index$/u
const DOCS_ARTICLE = new RegExp(String.raw`<article[^>]* id="${ELEMENT_IDS.DOCS_CONTENT}"[\s\S]*?</article>`, "u")
const LINK_TARGET = /href="(?<href>[^"]+)"/gu
const DOCS_PAGE_DATE = /<time[^>]* datetime="(?<date>[^"]+)"/iu
const MARKDOWN_TYPE = /^text\/markdown;\s*charset=utf-8$/iu
const PLAIN_TEXT_TYPE = /^text\/plain;\s*charset=utf-8$/iu
const NOINDEX = "noindex"
const LINK_TAG = /<link\b[^<>]*>/gu
const HREF = /href="(?<href>[^"]+)"/u
const MARKDOWN_CODE = /```[\s\S]*?```|`[^`\n]*`/gu
const COMPONENT_TAG = /<(?:RepositoryFact|RepositoryTable|TierPrice|TierPriceInHours|ActivationLimit|SectionPages|DocsMap)\b/u

const faqEntries = ({ html, page }: { readonly html: string; readonly page: Page }): Promise<string[][]> =>
  page.evaluate((source) => {
    const parsed = new DOMParser().parseFromString(source, "text/html")

    return Array.from(parsed.querySelectorAll("details[data-accordion-value]"), (item) => [
      item.querySelector(":scope > summary")?.textContent ?? "",
      item.querySelector(":scope > div")?.textContent ?? "",
    ])
  }, html)

const publishedPostDates = (): [string, string][] =>
  globSync("content/blog/*.mdx").flatMap((file) => {
    const { locale, slug } = e2eZodSchemas.contentFile.parse(BLOG_POST_FILE.exec(basename(file))?.groups)
    const { date, published, updated = date } = e2eZodSchemas.postDates.parse(frontmatter(readFileSync(file, "utf8")).data)
    const pathname = localizePathname({ locale, pathname: `${ROUTES.BLOG.INDEX}/${slug}` })

    return published ? [[`${APP_URL}${pathname}`, updated]] : []
  })

test("the sitemap lists the docs in every language", async ({ request }) => {
  const response = await request.get(ROUTES.SITEMAPS.PAGES)
  const text = await response.text()
  const listed = Array.from(text.matchAll(LOCATION), (match) => match.groups?.["url"] ?? "")

  expect(listed).toContain(`${APP_URL}${DOCS_PAGE}`)
  expect(listed).toContain(`${APP_URL}/ja-JP${DOCS_PAGE}`)
})

test("the sitemap dates every published blog post in every locale by its last update", async ({ request }) => {
  const response = await request.get(ROUTES.SITEMAPS.PAGES)
  const posts = publishedPostDates()
  const postUrls = new Set(posts.map(([url]) => url))
  const text = await response.text()
  const dated = Array.from(text.matchAll(URL_ENTRY), ({ groups }) => [groups?.["url"], groups?.["lastmod"]]).filter(([url]) =>
    postUrls.has(url ?? ""),
  )

  expect(posts.length).toBeGreaterThan(0)
  expect(Object.fromEntries(dated)).toStrictEqual(Object.fromEntries(posts))
})

for (const { locale, path } of BLOG_PAGES) {
  test(`${path} names the blog feed of its own language`, async ({ page }) => {
    await page.goto(path)

    await expect(page.locator(`head > link[rel="alternate"][type="${HTTP.CONTENT_TYPE.RSS}"]`)).toHaveAttribute(
      "href",
      `${APP_URL}${blogFeedPath(locale)}`,
    )
  })
}

test("every blog feed lists exactly the published posts of its language with their publication dates", async ({ request }) => {
  const pages = globSync("**/index.html", { cwd: BUILD.CLIENT_DIRECTORY }).map((file) =>
    readPageHead(readFileSync(join(BUILD.CLIENT_DIRECTORY, file), "utf8")),
  )

  for (const locale of I18N.SUPPORTED_LOCALES) {
    const response = await request.get(blogFeedPath(locale))
    const text = await response.text()
    const items = Array.from(text.matchAll(FEED_ITEM), ({ groups }) => `${groups?.["link"] ?? ""} ${groups?.["published"] ?? ""}`)
    const posts = pages
      .filter(({ canonical, lang }) => {
        const pathname = deLocalizePathname(new URL(canonical).pathname)

        return lang === locale && pathname.startsWith(POST_PREFIX) && !pathname.startsWith(ARCHIVE_PREFIX)
      })
      .map(({ canonical, published }) => `${canonical} ${new Date(published ?? "").toUTCString()}`)

    expect(response.status()).toBe(HTTP.STATUS.OK)
    expect(response.headers()["content-type"]).toMatch(XML_CONTENT_TYPE)
    const published = globSync(`content/blog/*.${locale}.mdx`).filter((file) => !UNPUBLISHED.test(readFileSync(file, "utf8")))

    expect(items).toHaveLength(published.length)
    expect(items.toSorted(codeUnitOrder)).toStrictEqual(posts.toSorted(codeUnitOrder))
  }
})

for (const locale of I18N.SUPPORTED_LOCALES) {
  const post = localizePathname({ locale, pathname: BLOG_POST })
  const { faq } = e2eZodSchemas.postFaq.parse(frontmatter(readFileSync(`content/blog/${BLOG_POST_SLUG}.${locale}.mdx`, "utf8")).data)

  test(`${post} carries every FAQ question and answer in its prerendered text and no FAQPage in its structured data`, async ({
    page,
    request,
  }) => {
    const response = await request.get(post)
    const html = await response.text()
    const text = await readerText({ html, page })
    const entries = await faqEntries({ html, page })
    const types = Array.from(html.matchAll(STRUCTURED_DATA_TYPE), ({ groups }) => groups?.["type"])

    expect(types).toContain("BlogPosting")
    expect(types).not.toContain("FAQPage")
    expect(entries).toHaveLength(faq.length)
    for (const entry of entries) {
      for (const part of entry) {
        expect(collapse(part)).not.toBe("")
        expect(text).toContain(collapse(part))
      }
    }
  })
}

const BREADCRUMB_PAGE = `${ROUTES.DOCS.INDEX}/testing/unit-tests`
const BREADCRUMB_LOCALES = [I18N.DEFAULT_LOCALE, I18N.SUPPORTED_LOCALE.DE_DE, I18N.SUPPORTED_LOCALE.JA_JP] as const

const titleOf = (file: string): string => readJson({ path: file, schema: e2eZodSchemas.title }).title

for (const locale of BREADCRUMB_LOCALES) {
  const path = localizePathname({ locale, pathname: BREADCRUMB_PAGE })

  test(`${path} names its trail through the docs in its own language and describes itself as a TechArticle dated like its sitemap entry`, async ({
    request,
  }) => {
    const response = await request.get(path)
    const nodes = structuredDataNodes(await response.text())
    const sitemapResponse = await request.get(ROUTES.SITEMAPS.PAGES)
    const sitemap = await sitemapResponse.text()
    const page = e2eZodSchemas.title.parse(frontmatter(readFileSync(`content/docs/testing/unit-tests.${locale}.mdx`, "utf8")).data)
    const url = (pathname: string): string => `${APP_URL}${localizePathname({ locale, pathname })}`
    const lastmod = [...sitemap.matchAll(URL_ENTRY)].find(({ groups }) => groups?.["url"] === url(BREADCRUMB_PAGE))?.groups?.["lastmod"]

    expect(breadcrumbTrails(nodes)).toStrictEqual([
      [
        { item: url(ROUTES.HOME), name: APP_NAME },
        { item: url(ROUTES.DOCS.INDEX), name: titleOf(`content/docs/meta.${locale}.json`) },
        { item: url(`${ROUTES.DOCS.INDEX}/testing`), name: titleOf(`content/docs/testing/meta.${locale}.json`) },
        { item: url(BREADCRUMB_PAGE), name: page.title },
      ],
    ])
    expect(
      nodesOf({ nodes, schema: e2eZodSchemas.techArticle }).map(({ dateModified, ...article }) =>
        Object.assign(article, { dateModified: isoDate(dateModified) }),
      ),
    ).toStrictEqual([
      { "@type": "TechArticle", dateModified: lastmod, headline: page.title, inLanguage: locale, url: url(BREADCRUMB_PAGE) },
    ])
  })
}

const coverTag = (image: string): RegExp => new RegExp(`<img\\b[^>]*\\bsrc="${image}"[^>]*>`, "u")
const ALT_ATTRIBUTE = /\balt="(?<alt>[^"]*)"/u
const DESCRIPTION_META =
  /<meta[^>]*\bname="description"[^>]*\bcontent="(?<content>[^"]*)"|<meta[^>]*\bcontent="(?<reversed>[^"]*)"[^>]*\bname="description"/u

const unescapeHtml = (value: string): string =>
  value
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&#x27;", "'")
    .replaceAll("&#39;", "'")
    .replaceAll("&amp;", "&")

const readContentFrontmatter = (file: string) => e2eZodSchemas.contentFrontmatter.parse(frontmatter(readFileSync(file, "utf8")).data)

const prerendered = (pathname: string): string => readFileSync(join(BUILD.CLIENT_DIRECTORY, pathname, "index.html"), "utf8")

test("every published post shows its cover with the alt text of its frontmatter, in every locale", () => {
  const covers = globSync("content/blog/*.mdx").flatMap((file) => {
    const { image, imageAlt, published = true } = readContentFrontmatter(file)

    return image && published ? [{ file, image, imageAlt }] : []
  })
  const problems = covers.filter(({ file, image, imageAlt }) => {
    const { locale, slug } = e2eZodSchemas.contentFile.parse(BLOG_POST_FILE.exec(basename(file))?.groups)
    const [cover = ""] = coverTag(image).exec(prerendered(localizePathname({ locale, pathname: `${POST_PREFIX}${slug}` }))) ?? []
    const alt = ALT_ATTRIBUTE.exec(cover)?.groups?.["alt"]

    return !alt || unescapeHtml(alt) !== imageAlt
  })

  expect(covers.length).toBeGreaterThan(0)
  expect(problems.map(({ file }) => file)).toStrictEqual([])
})

test("every docs page gives search engines its metaDescription, or its description when it has none, in every locale", () => {
  const files = globSync("content/docs/**/*.mdx")
  const problems = files.flatMap((file) => {
    const { description, metaDescription = description } = readContentFrontmatter(file)
    const { locale, slug } = e2eZodSchemas.contentFile.parse(BLOG_POST_FILE.exec(relative(FUMADOCS.DOCS.DIRECTORY, file))?.groups)
    const pathname = slug === "index" ? ROUTES.DOCS.INDEX : `${ROUTES.DOCS.INDEX}/${slug.replace(/\/index$/u, "")}`
    const groups = DESCRIPTION_META.exec(prerendered(localizePathname({ locale, pathname })))?.groups
    const content = groups?.["content"] ?? groups?.["reversed"] ?? ""

    return unescapeHtml(content) === metaDescription ? [] : [file]
  })

  expect(files.length).toBeGreaterThan(0)
  expect(problems).toStrictEqual([])
})

const docsPathnames = ({ locale, pattern }: { readonly locale: I18n["locale"]; readonly pattern: string }): string[] => {
  const files = globSync(`${pattern}.${locale}.mdx`, { cwd: FUMADOCS.DOCS.DIRECTORY })
  assert.ok(files.some(Boolean), `No docs page in ${locale} matches ${pattern}`)

  return files.map((file) => join(ROUTES.DOCS.INDEX, file.slice(0, file.lastIndexOf(`.${locale}.mdx`))).replace(DOCS_INDEX_ENDING, ""))
}

const articleLinks = ({ locale, pathname }: { readonly locale: I18n["locale"]; readonly pathname: string }): Set<string> => {
  const [article = ""] = DOCS_ARTICLE.exec(prerendered(localizePathname({ locale, pathname }))) ?? []

  return new Set(Array.from(article.matchAll(LINK_TARGET), (match) => match.groups?.["href"] ?? ""))
}

const unlinkedDocs = ({
  locale,
  pages,
  pathname,
}: {
  readonly locale: I18n["locale"]
  readonly pages: readonly string[]
  readonly pathname: string
}) => {
  const links = articleLinks({ locale, pathname })

  return pages
    .filter((page) => page !== pathname && !links.has(localizePathname({ locale, pathname: page })))
    .map((page) => `${localizePathname({ locale, pathname })} does not link ${page}`)
}

test("the docs home links every docs page of its locale", () => {
  const problems = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    unlinkedDocs({ locale, pages: docsPathnames({ locale, pattern: "**/*" }), pathname: ROUTES.DOCS.INDEX }),
  )

  expect(problems).toStrictEqual([])
})

test("the index of every docs section links every page of its section", () => {
  const problems = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    docsPathnames({ locale, pattern: "*/index" }).flatMap((section) => {
      const pages = docsPathnames({ locale, pattern: `${relative(ROUTES.DOCS.INDEX, section)}/*` })

      return unlinkedDocs({ locale, pages, pathname: section })
    }),
  )

  expect(problems).toStrictEqual([])
})

test("a docs page shows the day it last changed, the date its structured data gives, and links its file on GitHub, in every locale", () => {
  const pages = I18N.SUPPORTED_LOCALES.map((locale) => {
    const html = prerendered(localizePathname({ locale, pathname: DOCS_PAGE }))

    return {
      edits: html.includes(`href="${APP_GITHUB_URL}/edit/main/content${DOCS_PAGE}.${locale}.mdx"`),
      shown: DOCS_PAGE_DATE.exec(html)?.groups?.["date"] ?? "",
      structured: nodesOf({ nodes: structuredDataNodes(html), schema: e2eZodSchemas.techArticle }).at(0)?.dateModified,
    }
  })

  expect(pages.filter(({ edits, shown, structured }) => !edits || shown.length === 0 || shown !== structured)).toStrictEqual([])
})

test("serves a docs page as Markdown for agents, kept out of search results, and points its HTML at it", async ({ request }) => {
  for (const locale of [I18N.DEFAULT_LOCALE, I18N.SUPPORTED_LOCALE.UK_UA] as const) {
    const path = docsMarkdownPath({ locale, pathname: DOCS_PAGE })
    const response = await request.get(path)
    const markdown = await response.text()
    const html = prerendered(localizePathname({ locale, pathname: DOCS_PAGE }))
    const alternate = html.match(LINK_TAG)?.find((tag) => tag.includes('rel="alternate"') && tag.includes('type="text/markdown"'))

    expect(response.status()).toBe(HTTP.STATUS.OK)
    expect(response.headers()["content-type"]).toMatch(MARKDOWN_TYPE)
    expect(response.headers()["x-robots-tag"]).toBe(NOINDEX)
    expect(markdown).toMatch(/^# \S/u)
    expect(markdown.replaceAll(MARKDOWN_CODE, "")).not.toMatch(COMPONENT_TAG)
    expect(HREF.exec(alternate ?? "")?.groups?.["href"]).toBe(`${APP_URL}${path}`)
  }
})

test("writes every docs page of every locale as Markdown, and lists the English ones in llms.txt and llms-full.txt", async ({
  request,
}) => {
  const missing = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    docsPathnames({ locale, pattern: "**/*" })
      .map((pathname) => docsMarkdownPath({ locale, pathname }))
      .filter((path) => !existsSync(join(BUILD.CLIENT_DIRECTORY, path))),
  )
  const [llms, full] = await Promise.all([request.get(ROUTES.LLMS_TXT), request.get(ROUTES.LLMS_FULL_TXT)])
  const fullText = await full.text()

  expect(missing).toStrictEqual([])
  expect(await llms.text()).toContain(`(${APP_URL}${docsMarkdownPath({ locale: I18N.DEFAULT_LOCALE, pathname: DOCS_PAGE })})`)
  expect(full.headers()["content-type"]).toMatch(PLAIN_TEXT_TYPE)
  expect(full.headers()["x-robots-tag"]).toBe(NOINDEX)
  expect(fullText).toContain(`(${APP_URL}${DOCS_PAGE})`)
  expect(fullText.replaceAll(MARKDOWN_CODE, "")).not.toMatch(COMPONENT_TAG)
})

test("the landing page links every comparison post of its locale", () => {
  const problems = I18N.SUPPORTED_LOCALES.flatMap((locale) => {
    const html = prerendered(localizePathname({ locale, pathname: ROUTES.HOME }))
    const comparisons = globSync(`content/blog/*.${locale}.mdx`).filter(
      (file) => readContentFrontmatter(file).tags?.includes(BLOG.TAG.COMPARISON) === true,
    )
    assert.ok(comparisons.some(Boolean), `No comparison post in ${locale}`)

    return comparisons
      .map((file) => basename(file, `.${locale}.mdx`))
      .map((slug) => localizePathname({ locale, pathname: `${POST_PREFIX}${slug}` }))
      .filter((path) => !html.includes(`href="${path}"`))
  })

  expect(problems).toStrictEqual([])
})

test("every section heading of a blog post and of a docs page holds its own words alone, its copy-link button outside its name and text", async ({
  page,
}) => {
  for (const path of [BLOG_POST, DOCS_PAGE]) {
    await page.goto(path)
    const headings = page.locator("article :is(h2, h3)[id]")
    await expect(headings.first()).toBeVisible()
    const named = await headings.evaluateAll((elements) =>
      elements.map((element) => ({ link: element.querySelector(":scope > a")?.textContent ?? "", text: element.textContent })),
    )
    expect(named.filter(({ link, text }) => link !== text)).toStrictEqual([])
    for (const heading of await headings.all()) {
      await expect(heading).toHaveAccessibleName((await heading.textContent()) ?? "")
    }
  }
})
