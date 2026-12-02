import { globSync, readFileSync } from "node:fs"
import { basename, join } from "node:path"

import type { Page } from "@playwright/test"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import * as zod from "zod"

import { BLOG_ARCHIVE, BLOG_TAG } from "../../src/data/blog"
import { MOVED_DOCS_PAGES } from "../../src/data/docs"
import { I18N } from "../../src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localizePathname } from "../../src/integrations/use-intl/i18n.paths"
import { HTTP_STATUS } from "../../src/modules/_core/constants/api"
import { BLOG_FEED_TYPE, blogFeedPath } from "../../src/lib/feed"
import { readPageHead } from "../../src/lib/page-head"
import { PAGES_SITEMAP_PATH } from "../../src/lib/seo"
import { APP_NAME, APP_URL } from "../../src/presentation/branding"
import { ROUTES } from "../../src/routes"
import { collapse, readerText } from "../fixtures/reader-text"
import { expect, test } from "../fixtures/test"

const CLIENT_DIR = "dist/client"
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

const postFileSchema = zod.object({ locale: zod.enum(I18N.SUPPORTED_LOCALES), slug: zod.string() })
const postDatesSchema = zod.object({ date: zod.string(), published: zod.boolean().default(true), updated: zod.string().optional() })
const postFaqSchema = zod.object({ faq: zod.array(zod.object({ answer: zod.string(), question: zod.string() })) })

const faqEntries = async (page: Page, html: string): Promise<string[][]> =>
  page.evaluate((source) => {
    const parsed = new DOMParser().parseFromString(source, "text/html")
    return Array.from(parsed.querySelectorAll("[data-accordion-value]"), (header) => [
      header.textContent,
      header.nextElementSibling?.textContent ?? "",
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
  const response = await request.get(PAGES_SITEMAP_PATH)
  const listed = Array.from((await response.text()).matchAll(LOCATION), (match) => match.groups?.["url"] ?? "")

  expect(listed).toContain(`${APP_URL}${DOCS_PAGE}`)
  expect(listed).toContain(`${APP_URL}/ja-JP${DOCS_PAGE}`)
})

test("the sitemap dates every published blog post in every locale by its last update", async ({ request }) => {
  const response = await request.get(PAGES_SITEMAP_PATH)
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

    await expect(page.locator(`head > link[rel="alternate"][type="${BLOG_FEED_TYPE}"]`)).toHaveAttribute("href", `${APP_URL}${blogFeedPath(locale)}`)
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
    const text = await readerText(page, html)
    const entries = await faqEntries(page, html)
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

const STRUCTURED_DATA = /<script type="application\/ld\+json">(?<json>[^<]+)<\/script>/gu
const BREADCRUMB_PAGE = `${ROUTES.DOCS.INDEX}/tooling/testing`
const BREADCRUMB_LOCALES = [I18N.DEFAULT_LOCALE, "de-DE", "ja-JP"] as const

const titleSchema = zod.object({ title: zod.string() })
const breadcrumbSchema = zod.object({
  "@type": zod.literal("BreadcrumbList"),
  itemListElement: zod.array(zod.object({ "@type": zod.string(), item: zod.string(), name: zod.string(), position: zod.number() })),
})

const titleOf = (file: string): string => titleSchema.parse(JSON.parse(readFileSync(file, "utf8"))).title

for (const locale of BREADCRUMB_LOCALES) {
  const path = localizePathname({ locale, pathname: BREADCRUMB_PAGE })

  test(`${path} names its trail through the docs in its own language as a BreadcrumbList`, async ({ request }) => {
    const html = await (await request.get(path)).text()
    const [breadcrumb] = Array.from(html.matchAll(STRUCTURED_DATA), ({ groups }) => breadcrumbSchema.safeParse(JSON.parse(groups?.["json"] ?? "")))
      .flatMap(({ data }) => (data === undefined ? [] : [data]))
    const page = titleSchema.parse(frontmatter(readFileSync(`content/docs/tooling/testing.${locale}.mdx`, "utf8")).data)
    const url = (pathname: string): string => `${APP_URL}${localizePathname({ locale, pathname })}`

    expect(breadcrumb?.itemListElement).toStrictEqual([
      { "@type": "ListItem", item: url(ROUTES.HOME), name: APP_NAME, position: 1 },
      { "@type": "ListItem", item: url(ROUTES.DOCS.INDEX), name: titleOf(`content/docs/meta.${locale}.json`), position: 2 },
      { "@type": "ListItem", item: url(`${ROUTES.DOCS.INDEX}/tooling`), name: titleOf(`content/docs/tooling/meta.${locale}.json`), position: 3 },
      { "@type": "ListItem", item: url(BREADCRUMB_PAGE), name: page.title, position: 4 },
    ])
  })
}

for (const { from, to } of MOVED_DOCS_PAGES) {
  for (const locale of [I18N.DEFAULT_LOCALE, "uk-UA"] as const) {
    const path = localizePathname({ locale, pathname: `${ROUTES.DOCS.INDEX}/${from}` })
    const successor = localizePathname({ locale, pathname: `${ROUTES.DOCS.INDEX}/${to}` })

    test(`${path}, a docs page that moved, answers 301 with the address of ${successor}`, async ({ baseURL, request }) => {
      const response = await request.get(path, { headers: { accept: "text/html" }, maxRedirects: 0 })

      expect(response.status()).toBe(HTTP_STATUS.MOVED_PERMANENTLY)
      expect(new URL(response.headers()["location"] ?? "", baseURL).pathname).toBe(successor)
      expect((await request.get(successor, { maxRedirects: 0 })).status()).toBe(HTTP_STATUS.OK)
    })
  }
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
