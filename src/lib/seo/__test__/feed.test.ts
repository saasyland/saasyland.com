import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Seo } from "~/src/modules/_core/types/seo"

import { blogArchivePath } from "~/src/lib/blog/blog-archive"
import { blogFeedLink, blogFeedPath, buildBlogFeeds } from "~/src/lib/seo/feed"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const page = ({
  head = {},
  locale,
  pathname,
}: {
  readonly head?: Partial<Seo["builtHead"]>
  readonly locale: I18n["locale"]
  readonly pathname: string
}): Seo["builtHead"] => {
  const canonical = `${APP_URL}${localizePathname({ locale, pathname })}`

  return {
    alternates: [],
    canonical,
    documentTitle: pathname,
    image: `${APP_URL}/images/og.png`,
    lang: locale,
    tags: [],
    title: pathname,
    ...head,
  }
}

const blogIndexes = I18N.SUPPORTED_LOCALES.map((locale) =>
  page({ head: { description: "Notes", title: "Blog" }, locale, pathname: ROUTES.BLOG.INDEX }),
)

const feedFor = ({ locale, pages }: { readonly locale: I18n["locale"]; readonly pages: readonly Seo["builtHead"][] }): string =>
  buildBlogFeeds(pages).find(({ path }) => path === blogFeedPath(locale))?.xml ?? ""

const OLDER = page({
  head: {
    author: "Ada",
    description: "An older post",
    published: "2026-08-15T00:00:00.000Z",
    tags: ["Testing", "Tooling"],
    title: "Older & wiser",
  },
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  pathname: `${ROUTES.BLOG.INDEX}/older`,
})

const NEWER = page({
  head: {
    description: "A newer post",
    modified: "2026-11-18T00:00:00.000Z",
    published: "2026-11-17T00:00:00.000Z",
    title: "Newer",
  },
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  pathname: `${ROUTES.BLOG.INDEX}/newer`,
})

describe("blog feeds", () => {
  it("writes one feed per locale at the localized feed path", () => {
    expect(buildBlogFeeds(blogIndexes).map(({ path }) => path)).toStrictEqual(
      I18N.SUPPORTED_LOCALES.map((locale) => localizePathname({ locale, pathname: ROUTES.BLOG.FEED })),
    )
    expect(blogFeedPath(I18N.SUPPORTED_LOCALE.DE_DE)).toBe(`/de-DE${ROUTES.BLOG.FEED}`)
  })

  it("describes the channel with the blog index of its locale and links to itself", () => {
    const xml = feedFor({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pages: blogIndexes })

    expect(xml).toContain(`<title>Blog – ${APP_NAME}</title>`)
    expect(xml).toContain(`<link>${APP_URL}/pl-PL${ROUTES.BLOG.INDEX}</link>`)
    expect(xml).toContain("<description>Notes</description>")
    expect(xml).toContain("<language>pl-PL</language>")
    expect(xml).toContain(`<atom:link href="${APP_URL}/pl-PL${ROUTES.BLOG.FEED}" rel="self" type="${HTTP.CONTENT_TYPE.RSS}"/>`)
    expect(xml).not.toContain("<item>")
    expect(xml).not.toContain("<lastBuildDate>")
  })

  it("lists the posts of its locale newest first with their publication dates, authors and tags", () => {
    const xml = feedFor({
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      pages: [
        ...blogIndexes,
        OLDER,
        NEWER,
        page({
          head: { published: "2026-11-19T00:00:00.000Z" },
          locale: I18N.SUPPORTED_LOCALE.DE_DE,
          pathname: `${ROUTES.BLOG.INDEX}/fremd`,
        }),
      ],
    })

    expect(xml.indexOf("<title>Newer</title>")).toBeLessThan(xml.indexOf("<title>Older &amp; wiser</title>"))
    expect(xml).not.toContain("fremd")
    expect(xml).toContain(`<guid isPermaLink="true">${APP_URL}${ROUTES.BLOG.INDEX}/older</guid>`)
    expect(xml).toContain("<pubDate>Sat, 15 Aug 2026 00:00:00 GMT</pubDate>")
    expect(xml).toContain("<pubDate>Tue, 17 Nov 2026 00:00:00 GMT</pubDate>")
    expect(xml).toContain("<dc:creator>Ada</dc:creator>")
    expect(xml).toContain("<category>Testing</category>\n      <category>Tooling</category>")
    expect(xml).toContain("<description>An older post</description>")
    expect(xml).toContain("<lastBuildDate>Wed, 18 Nov 2026 00:00:00 GMT</lastBuildDate>")
    expect(xml.match(/<dc:creator>/gu)).toHaveLength(1)
  })

  it("leaves the later pages of the blog's archive out of the feed", () => {
    const xml = feedFor({
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      pages: [...blogIndexes, page({ head: { title: "Blog, page 2" }, locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: blogArchivePath(2) })],
    })

    expect(xml).not.toContain("<item>")
  })

  it("leaves pages outside the blog out of the feed", () => {
    const xml = feedFor({
      locale: I18N.SUPPORTED_LOCALE.EN_US,
      pages: [
        ...blogIndexes,
        page({ head: { published: "2026-11-17T00:00:00.000Z" }, locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: ROUTES.DOCS.INDEX }),
      ],
    })

    expect(xml).not.toContain("<item>")
  })

  it("writes an empty description for a channel or post without one", () => {
    const indexes = blogIndexes.map((index) => ({ ...index, description: undefined }))
    const xml = feedFor({ locale: I18N.SUPPORTED_LOCALE.EN_US, pages: [...indexes, { ...OLDER, description: undefined }] })

    expect(xml.match(/<description><\/description>/gu)).toHaveLength(2)
  })

  it("refuses a post it cannot date", () => {
    expect(() =>
      buildBlogFeeds([...blogIndexes, page({ locale: I18N.SUPPORTED_LOCALE.EN_US, pathname: `${ROUTES.BLOG.INDEX}/undated` })]),
    ).toThrow(/article:published_time/u)
  })

  it("refuses a locale without a blog index", () => {
    expect(() => buildBlogFeeds(blogIndexes.filter(({ lang }) => lang !== I18N.SUPPORTED_LOCALE.JA_JP))).toThrow(/ja-JP blog index/u)
  })
})

describe("the feed of a language", () => {
  it("links the feed of the page's language under the blog's title", () => {
    expect(blogFeedLink({ locale: I18N.SUPPORTED_LOCALE.JA_JP, title: "ブログ" })).toStrictEqual({
      href: `${APP_URL}/ja-JP${ROUTES.BLOG.FEED}`,
      rel: "alternate",
      title: `ブログ｜${APP_NAME}`,
      type: HTTP.CONTENT_TYPE.RSS,
    })
  })
})
