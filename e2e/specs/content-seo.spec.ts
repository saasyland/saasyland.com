import { existsSync, globSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"

import type { Page } from "@playwright/test"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import * as zod from "zod"

import { CLIENT_DIR } from "~/src/platform/build-output"

import { BLOG_ARCHIVE, BLOG_TAG } from "~/src/data/blog"

import { DOCS_CONTENT_ID } from "~/src/presentation/theme/layout"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { CONTENT_TYPE, HTTP_STATUS } from "~/src/modules/_core/constants/api"
import { docsMarkdownPath } from "~/src/lib/docs-markdown-path"
import { blogFeedPath } from "~/src/lib/feed"
import { readPageHead } from "~/src/lib/page-head"
import { APP_GITHUB_URL, APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"
import { collapse, readerText } from "~/e2e/fixtures/reader-text"
import { breadcrumbTrails, nodesOf, structuredDataNodes } from "~/e2e/fixtures/structured-data"
import { expect, test } from "~/e2e/fixtures/test"

const LOCATION = /<loc>(?<url>[^<]+)<\/loc>/gu
const URL_ENTRY = /<url>\s*<loc>(?<url>[^<]+)<\/loc>\s*(?:<lastmod>(?<lastmod>[^<]+)<\/lastmod>)?/gu
const BLOG_POST_FILE = /^(?<slug>.+)\.(?<locale>[^.]+)\.mdx$/u
const FEED_ITEM = /<item>\s*<title>[^<]*<\/title>\s*<link>(?<link>[^<]+)<\/link>[\s\S]*?<pubDate>(?<published>[^<]+)<\/pubDate>/gu
const XML_CONTENT_TYPE = /^(?:application|text)\/xml/u
const POST_PREFIX = `${ROUTES.BLOG.INDEX}/`
const ARCHIVE_PREFIX = `${POST_PREFIX}${BLOG_ARCHIVE.PAGE_SEGMENT}/`
const UNPUBLISHED = /^published:\s*false\s*$/mu
const BLOG_POST_SLUG = basename(globSync("content/blog/*.en-US.mdx").toSorted()[0] ?? "", ".en-US.mdx")
const BLOG_POST = `${ROUTES.BLOG.INDEX}/${BLOG_POST_SLUG}`
const STRUCTURED_DATA_TYPE = /"@type":"(?<type>[^"]+)"/gu
const DOCS_PAGE = `${ROUTES.DOCS.INDEX}/conventions/files-and-naming`
const DOCS_SOURCE = "content/docs"
const DOCS_INDEX_ENDING = /\/index$/u
const DOCS_ARTICLE = new RegExp(String.raw`<article[^>]* id="${DOCS_CONTENT_ID}"[\s\S]*?</article>`, "u")
const LINK_TARGET = /href="(?<href>[^"]+)"/gu
const DOCS_PAGE_DATE = /<time[^>]* datetime="(?<date>[^"]+)"/iu
const MARKDOWN_TYPE = /^text\/markdown;\s*charset=utf-8$/iu
const PLAIN_TEXT_TYPE = /^text\/plain;\s*charset=utf-8$/iu
const NOINDEX = "noindex"
const MARKDOWN_ALTERNATE = /<link[^>]*rel="alternate"[^>]*type="text\/markdown"[^>]*href="(?<href>[^"]+)"|<link[^>]*href="(?<reversed>[^"]+)"[^>]*rel="alternate"[^>]*type="text\/markdown"/u
const MARKDOWN_CODE = /```[\s\S]*?```|`[^`\n]*`/gu
const COMPONENT_TAG = /<(?:RepositoryFact|RepositoryTable|TierPrice|TierPriceInHours|ActivationLimit|SectionPages|DocsMap)\b/u

const postFileSchema = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })
const postDatesSchema = zod.object({ date: zod.string(), published: zod.boolean().default(true), updated: zod.string().optional() })
const postFaqSchema = zod.object({ faq: zod.array(zod.object({ answer: zod.string(), question: zod.string() })) })

const faqEntries = async ({ html, page }: { readonly html: string; readonly page: Page }): Promise<string[][]> =>
  page.evaluate((source) => {
    const parsed = new DOMParser().parseFromString(source, "text/html")
    return Array.from(parsed.querySelectorAll("details[data-accordion-value]"), (item) => [
      item.querySelector(":scope > summary")?.textContent ?? "",
      item.querySelector(":scope > div")?.textContent ?? "",
    ])
  }, html)

const publishedPostDates = (): [string, string][] =>
  globSync("content/blog/*.mdx").flatMap((file) => {
    const { locale, slug } = postFileSchema.parse(BLOG_POST_FILE.exec(basename(file))?.groups)
    const { date, published, updated = date } = postDatesSchema.parse(frontmatter(readFileSync(file, "utf8")).data)
    const url = `${APP_URL}${localizePathname({ locale, pathname: `${ROUTES.BLOG.INDEX}/${slug}` })}`

    return published ? [[url, updated]] : []
  })

test("the sitemap lists the docs in every language", async ({ request }) => {
  const response = await request.get(ROUTES.SITEMAPS.PAGES)
  const listed = Array.from((await response.text()).matchAll(LOCATION), (match) => match.groups?.["url"] ?? "")

  expect(listed).toContain(`${APP_URL}${DOCS_PAGE}`)
  expect(listed).toContain(`${APP_URL}/ja-JP${DOCS_PAGE}`)
})

test("the sitemap dates every published blog post in every locale by its last update", async ({ request }) => {
  const response = await request.get(ROUTES.SITEMAPS.PAGES)
  const posts = publishedPostDates()
  const postUrls = new Set(posts.map(([url]) => url))
  const dated = Array.from((await response.text()).matchAll(URL_ENTRY), ({ groups }) => [groups?.["url"], groups?.["lastmod"]]).filter(
    ([url]) => postUrls.has(url ?? ""),
  )

  expect(posts.length).toBeGreaterThan(0)
  expect(Object.fromEntries(dated)).toStrictEqual(Object.fromEntries(posts))
})

for (const path of [ROUTES.BLOG.INDEX, BLOG_POST, `/ja-JP${ROUTES.BLOG.INDEX}`, `/ja-JP${BLOG_POST}`]) {
  test(`${path} names the blog feed of its own language`, async ({ page }) => {
    await page.goto(path)
    const locale = path.startsWith("/ja-JP") ? "ja-JP" : I18N.DEFAULT_LOCALE

    await expect(page.locator(`head > link[rel="alternate"][type="${CONTENT_TYPE.RSS}"]`)).toHaveAttribute("href", `${APP_URL}${blogFeedPath(locale)}`)
  })
}

test("every blog feed lists exactly the published posts of its language with their publication dates", async ({ request }) => {
  const pages = globSync("**/index.html", { cwd: CLIENT_DIR }).map((file) => readPageHead(readFileSync(join(CLIENT_DIR, file), "utf8")))

  for (const locale of I18N.SUPPORTED_LOCALES) {
    const response = await request.get(blogFeedPath(locale))
    const items = Array.from((await response.text()).matchAll(FEED_ITEM), ({ groups }) => [groups?.["link"], groups?.["published"]])
    const posts = pages
      .filter(({ canonical, lang }) => {
        const pathname = deLocalizePathname(new URL(canonical).pathname)

        return lang === locale && pathname.startsWith(POST_PREFIX) && !pathname.startsWith(ARCHIVE_PREFIX)
      })
      .map(({ canonical, published }) => [canonical, new Date(published ?? "").toUTCString()])

    expect(response.status()).toBe(HTTP_STATUS.OK)
    expect(response.headers()["content-type"]).toMatch(XML_CONTENT_TYPE)
    const published = globSync(`content/blog/*.${locale}.mdx`).filter((file) => !UNPUBLISHED.test(readFileSync(file, "utf8")))

    expect(items).toHaveLength(published.length)
    expect(items.toSorted()).toStrictEqual(posts.toSorted())
  }
})

for (const locale of I18N.SUPPORTED_LOCALES) {
  const post = localizePathname({ locale, pathname: BLOG_POST })
  const { faq } = postFaqSchema.parse(frontmatter(readFileSync(`content/blog/${BLOG_POST_SLUG}.${locale}.mdx`, "utf8")).data)

  test(`${post} carries every FAQ question and answer in its prerendered text and no FAQPage in its structured data`, async ({ page, request }) => {
    const html = await (await request.get(post)).text()
    const text = await readerText({ page, html })
    const entries = await faqEntries({ page, html })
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
const BREADCRUMB_LOCALES = [I18N.DEFAULT_LOCALE, "de-DE", "ja-JP"] as const

const titleSchema = zod.object({ title: zod.string() })
const techArticleSchema = zod.object({
  "@type": zod.literal("TechArticle"),
  dateModified: zod.string(),
  headline: zod.string(),
  inLanguage: zod.string(),
  url: zod.string(),
})

const titleOf = (file: string): string => titleSchema.parse(JSON.parse(readFileSync(file, "utf8"))).title

for (const locale of BREADCRUMB_LOCALES) {
  const path = localizePathname({ locale, pathname: BREADCRUMB_PAGE })

  test(`${path} names its trail through the docs in its own language and describes itself as a TechArticle dated like its sitemap entry`, async ({
    request,
  }) => {
    const nodes = structuredDataNodes(await (await request.get(path)).text())
    const sitemap = await (await request.get(ROUTES.SITEMAPS.PAGES)).text()
    const page = titleSchema.parse(frontmatter(readFileSync(`content/docs/testing/unit-tests.${locale}.mdx`, "utf8")).data)
    const url = (pathname: string): string => `${APP_URL}${localizePathname({ locale, pathname })}`
    const lastmod = Array.from(sitemap.matchAll(URL_ENTRY)).find(({ groups }) => groups?.["url"] === url(BREADCRUMB_PAGE))?.groups?.["lastmod"]

    expect(breadcrumbTrails(nodes)).toStrictEqual([
      [
        { item: url(ROUTES.HOME), name: APP_NAME },
        { item: url(ROUTES.DOCS.INDEX), name: titleOf(`content/docs/meta.${locale}.json`) },
        { item: url(`${ROUTES.DOCS.INDEX}/testing`), name: titleOf(`content/docs/testing/meta.${locale}.json`) },
        { item: url(BREADCRUMB_PAGE), name: page.title },
      ],
    ])
    expect(
      nodesOf({ nodes, schema: techArticleSchema }).map(({ dateModified, ...article }) => ({ ...article, dateModified: dateModified.slice(0, "YYYY-MM-DD".length) })),
    ).toStrictEqual([{ "@type": "TechArticle", dateModified: lastmod, headline: page.title, inLanguage: locale, url: url(BREADCRUMB_PAGE) }])
  })
}

const COVER = (image: string): RegExp => new RegExp(`<img\\b[^>]*\\bsrc="${image}"[^>]*>`, "u")
const ALT_ATTRIBUTE = /\balt="(?<alt>[^"]*)"/u
const DESCRIPTION_META = /<meta[^>]*\bname="description"[^>]*\bcontent="(?<content>[^"]*)"|<meta[^>]*\bcontent="(?<reversed>[^"]*)"[^>]*\bname="description"/u

const unescapeHtml = (value: string): string =>
  value.replaceAll("&lt;", "<").replaceAll("&gt;", ">").replaceAll("&quot;", '"').replaceAll("&#x27;", "'").replaceAll("&#39;", "'").replaceAll("&amp;", "&")

const contentFrontmatter = zod.object({
  description: zod.string().optional(),
  image: zod.string().optional(),
  imageAlt: zod.string().optional(),
  metaDescription: zod.string().optional(),
  published: zod.boolean().optional(),
  tags: zod.array(zod.string()).optional(),
})

const contentFileSchema = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })

const readContentFrontmatter = (file: string) => contentFrontmatter.parse(frontmatter(readFileSync(file, "utf8")).data)

const prerendered = (pathname: string): string => readFileSync(join(CLIENT_DIR, pathname, "index.html"), "utf8")

test("every published post shows its cover with the alt text of its frontmatter, in every locale", () => {
  const problems = globSync("content/blog/*.mdx").flatMap((file) => {
    const { image, imageAlt, published } = readContentFrontmatter(file)
    const { locale, slug } = contentFileSchema.parse(BLOG_POST_FILE.exec(basename(file))?.groups)

    if (image === undefined || published === false) {
      return []
    }

    const html = prerendered(localizePathname({ locale, pathname: `${POST_PREFIX}${slug}` }))
    const alt = ALT_ATTRIBUTE.exec(COVER(image).exec(html)?.[0] ?? "")?.groups?.["alt"]

    return alt !== undefined && unescapeHtml(alt) === imageAlt && alt.length > 0 ? [] : [file]
  })

  expect(problems).toStrictEqual([])
})

test("every docs page gives search engines its metaDescription, or its description when it has none, in every locale", () => {
  const problems = globSync("content/docs/**/*.mdx").flatMap((file) => {
    const { description, metaDescription = description } = readContentFrontmatter(file)
    const { locale, slug } = contentFileSchema.parse(BLOG_POST_FILE.exec(file.slice("content/docs/".length))?.groups)
    const pathname = slug === "index" ? ROUTES.DOCS.INDEX : `${ROUTES.DOCS.INDEX}/${slug.replace(/\/index$/u, "")}`
    const groups = DESCRIPTION_META.exec(prerendered(localizePathname({ locale, pathname })))?.groups
    const content = groups?.["content"] ?? groups?.["reversed"] ?? ""

    return unescapeHtml(content) === metaDescription ? [] : [file]
  })

  expect(problems).toStrictEqual([])
})

const docsPathnames = ({ locale, pattern }: { readonly locale: SupportedLocale; readonly pattern: string }): string[] =>
  globSync(`${pattern}.${locale}.mdx`, { cwd: DOCS_SOURCE }).map((file) =>
    `${ROUTES.DOCS.INDEX}/${file.slice(0, -`.${locale}.mdx`.length)}`.replace(DOCS_INDEX_ENDING, ""),
  )

const articleLinks = ({ locale, pathname }: { readonly locale: SupportedLocale; readonly pathname: string }): Set<string | undefined> =>
  new Set(
    Array.from(
      (DOCS_ARTICLE.exec(prerendered(localizePathname({ locale, pathname })))?.[0] ?? "").matchAll(LINK_TARGET),
      (match) => match.groups?.["href"],
    ),
  )

const unlinkedDocs = ({ locale, pages, pathname }: { readonly locale: SupportedLocale; readonly pages: readonly string[]; readonly pathname: string }) => {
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
    docsPathnames({ locale, pattern: "*/index" }).flatMap((section) =>
      unlinkedDocs({ locale, pages: docsPathnames({ locale, pattern: `${section.slice(`${ROUTES.DOCS.INDEX}/`.length)}/*` }), pathname: section }),
    ),
  )

  expect(problems).toStrictEqual([])
})

test("a docs page shows the day it last changed, the date its structured data gives, and links its file on GitHub, in every locale", () => {
  const pages = I18N.SUPPORTED_LOCALES.map((locale) => {
    const html = prerendered(localizePathname({ locale, pathname: DOCS_PAGE }))

    return {
      edits: html.includes(`href="${APP_GITHUB_URL}/edit/main/content${DOCS_PAGE}.${locale}.mdx"`),
      shown: DOCS_PAGE_DATE.exec(html)?.groups?.["date"],
      structured: nodesOf({ nodes: structuredDataNodes(html), schema: techArticleSchema }).at(0)?.dateModified,
    }
  })

  expect(pages.filter(({ edits, shown, structured }) => !edits || shown === undefined || shown !== structured)).toStrictEqual([])
})

test("serves a docs page as Markdown for agents, kept out of search results, and points its HTML at it", async ({ request }) => {
  for (const locale of [I18N.DEFAULT_LOCALE, "uk-UA"] as const) {
    const path = docsMarkdownPath({ locale, pathname: DOCS_PAGE })
    const response = await request.get(path)
    const markdown = await response.text()
    const html = prerendered(localizePathname({ locale, pathname: DOCS_PAGE }))
    const alternate = MARKDOWN_ALTERNATE.exec(html)?.groups

    expect(response.status()).toBe(HTTP_STATUS.OK)
    expect(response.headers()["content-type"]).toMatch(MARKDOWN_TYPE)
    expect(response.headers()["x-robots-tag"]).toBe(NOINDEX)
    expect(markdown).toMatch(/^# \S/u)
    expect(markdown.replaceAll(MARKDOWN_CODE, "")).not.toMatch(COMPONENT_TAG)
    expect(alternate?.["href"] ?? alternate?.["reversed"]).toBe(`${APP_URL}${path}`)
  }
})

test("writes every docs page of every locale as Markdown, and lists the English ones in llms.txt and llms-full.txt", async ({ request }) => {
  const missing = I18N.SUPPORTED_LOCALES.flatMap((locale) =>
    docsPathnames({ locale, pattern: "**/*" })
      .map((pathname) => docsMarkdownPath({ locale, pathname }))
      .filter((path) => !existsSync(join(CLIENT_DIR, path))),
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

    return globSync(`content/blog/*.${locale}.mdx`)
      .filter((file) => readContentFrontmatter(file).tags?.includes(BLOG_TAG.COMPARISON) === true)
      .map((file) => localizePathname({ locale, pathname: `${POST_PREFIX}${basename(file, `.${locale}.mdx`)}` }))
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
      elements.map((element) => ({ link: element.querySelector(":scope > a")?.textContent ?? "", text: element.textContent ?? "" })),
    )
    expect(named.filter(({ link, text }) => link !== text)).toStrictEqual([])
    for (const heading of await headings.all()) {
      await expect(heading).toHaveAccessibleName((await heading.textContent()) ?? "")
    }
  }
})
