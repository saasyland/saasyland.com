import { loadBlogIndex } from "virtual:content-indexes"
import { beforeEach, describe, expect, it, vi } from "vite-plus/test"

import { testTranslator } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"
import type { Testing } from "~/src/modules/_core/types/testing"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"

import { blogArchivePath } from "~/src/lib/blog/blog-archive"
import { buildTitle } from "~/src/lib/seo/seo"
import { leafMatch, openPage } from "~/src/lib/testing/lib/page"

import notFoundMessages from "~/messages/en-US/errors.not-found.json"
import messages from "~/messages/en-US/pages.blog.json"
import plAuthorsMessages from "~/messages/pl-PL/pages.authors.json"
import plMessages from "~/messages/pl-PL/pages.blog.json"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const AUTHOR_PATH = `${ROUTES.AUTHORS.BASE}/${BLOG.AUTHOR.PIOTR_BOROWIECKI}`

const POST = indexedPost({ path: "post.mdx", slug: "guide", title: "Complete guide" })

const TWO_PAGES = Array.from({ length: BLOG.ARCHIVE.PAGE_SIZE + 1 }, (_, index) => indexedPost({ slug: `post-${index + 1}` }))

const NOT_FOUND_META = [
  { title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: notFoundMessages.metadata.title }) },
  { content: notFoundMessages.metadata.description, name: "description" },
  { content: SEO.ROBOTS.NOINDEX, name: "robots" },
]

const openLast = async (options: Testing["page"]) => {
  const router = await openPage(options)
  const { links = [], meta, status } = leafMatch(router)

  return {
    links,
    meta,
    neighbours: links.filter((link) => link?.rel === "next" || link?.rel === "prev"),
    router,
    status,
  }
}

beforeEach(() => {
  vi.mocked(loadBlogIndex).mockResolvedValue([POST])
})

describe("the head of the blog index", () => {
  it("names no neighbour when every post fits on it", async () => {
    const { neighbours } = await openLast({ path: ROUTES.BLOG.INDEX })

    expect(neighbours).toStrictEqual([])
  })

  it("names the archive's second page as the next page when the posts fill more than one", async () => {
    vi.mocked(loadBlogIndex).mockResolvedValue(TWO_PAGES)
    const { neighbours } = await openLast({ locale: I18N.SUPPORTED_LOCALE.FR_FR, path: ROUTES.BLOG.INDEX })

    expect(neighbours).toStrictEqual([{ href: `${APP_URL}/fr-FR/blog/page/2`, rel: "next" }])
  })

  it("names no next page when the blog's posts fail to load", async () => {
    vi.mocked(loadBlogIndex).mockRejectedValue(new Error("The blog index could not be loaded"))
    const { neighbours, status } = await openLast({ path: ROUTES.BLOG.INDEX })

    expect(status).toBe("error")
    expect(neighbours).toStrictEqual([])
  })
})

describe("the head of an archive page", () => {
  it("has its own title, description, address and neighbours", async () => {
    vi.mocked(loadBlogIndex).mockResolvedValue(TWO_PAGES)
    const archive = await openLast({ locale: I18N.SUPPORTED_LOCALE.FR_FR, path: blogArchivePath(2) })
    const t = testTranslator({ locale: I18N.SUPPORTED_LOCALE.FR_FR, namespace: NAMESPACES.PAGES.BLOG_ARCHIVE })
    const description = t("metadata.description", { page: 2, pages: 2, total: TWO_PAGES.length })

    expect(archive.meta).toContainEqual({
      title: buildTitle({ locale: I18N.SUPPORTED_LOCALE.FR_FR, title: t("metadata.title", { page: 2 }) }),
    })
    expect(archive.meta).toContainEqual({ content: description, name: "description" })
    expect(archive.links).toContainEqual({ href: `${APP_URL}/fr-FR/blog/page/2`, rel: "canonical" })
    expect(archive.neighbours).toStrictEqual([{ href: `${APP_URL}/fr-FR/blog`, rel: "prev" }])
  })

  it.each(["1", "3", "02", "two"])("answers page '%s' of two as not found and keeps it out of search results", async (page) => {
    vi.mocked(loadBlogIndex).mockResolvedValue(TWO_PAGES)
    const archive = await openLast({ path: `${ROUTES.BLOG.INDEX}/${BLOG.ARCHIVE.PAGE_SEGMENT}/${page}` })

    expect(archive.status).toBe("notFound")
    expect(archive.meta).toStrictEqual(NOT_FOUND_META)
  })

  it("answers the second page of a blog that fits on one as not found", async () => {
    const archive = await openLast({ path: blogArchivePath(2) })

    expect(archive.status).toBe("notFound")
  })

  it("keeps a page that failed to load out of search results", async () => {
    vi.mocked(loadBlogIndex).mockRejectedValue(new Error("The blog index could not be loaded"))
    const archive = await openLast({ path: blogArchivePath(2) })

    expect(archive.status).toBe("error")
    expect(archive.meta).toContainEqual({ content: SEO.ROBOTS.NOINDEX, name: "robots" })
  })
})

describe("the head of a blog post", () => {
  it("describes the article, its author, its dates and the blog as its section", async () => {
    vi.mocked(loadBlogIndex).mockResolvedValue([{ ...POST, date: "2025-06-01", description: "Article description", updated: "2025-07-01" }])
    const { meta } = await openLast({ path: POST.url })

    expect(meta).toStrictEqual(
      expect.arrayContaining([
        { title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: POST.title }) },
        { content: messages.name, property: "article:section" },
        { content: "Article description", name: "description" },
        { content: BLOG.AUTHORS[BLOG.AUTHOR.PIOTR_BOROWIECKI].name, name: "author" },
        { content: "2025-06-01T00:00:00.000Z", property: "article:published_time" },
        { content: "2025-07-01T00:00:00.000Z", property: "article:modified_time" },
        { content: `${APP_URL}${AUTHOR_PATH}`, property: "article:author" },
        { content: `${APP_URL}${POST.url}`, property: "og:url" },
      ]),
    )
  })

  it("describes an article without its own description by its summary", async () => {
    const { meta } = await openLast({ path: POST.url })

    expect(meta).toContainEqual({ content: "guide summary", name: "description" })
  })

  it("prefers the title and description written for search results", async () => {
    vi.mocked(loadBlogIndex).mockResolvedValue([
      {
        ...POST,
        description: "The long description the article opens with",
        metaDescription: "The short description",
        metaTitle: "Compared",
      },
    ])
    const { meta } = await openLast({ path: POST.url })

    expect(meta).toContainEqual({ title: buildTitle({ locale: I18N.DEFAULT_LOCALE, title: "Compared" }) })
    expect(meta).toContainEqual({ content: "The short description", name: "description" })
  })

  it("comes from the blog index of the page's locale and names the blog's feed in it", async () => {
    const { router } = await openLast({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: POST.url })

    expect(loadBlogIndex).toHaveBeenCalledWith(I18N.SUPPORTED_LOCALE.PL_PL)
    expect(router.state.matches.flatMap((match) => match.links)).toContainEqual({
      href: `${APP_URL}/pl-PL${ROUTES.BLOG.FEED}`,
      rel: "alternate",
      title: buildTitle({ locale: I18N.SUPPORTED_LOCALE.PL_PL, title: plMessages.metadata.title }),
      type: HTTP.CONTENT_TYPE.RSS,
    })
  })

  it.each([`${ROUTES.BLOG.INDEX}/missing`, `${POST.url}/more`])(
    "titles %s as not found and keeps it out of search results",
    async (path) => {
      const article = await openLast({ path })

      expect(article.status).toBe("notFound")
      expect(article.meta).toStrictEqual(NOT_FOUND_META)
    },
  )

  it("keeps the address of an article whose text failed to load", async () => {
    vi.mocked(loadBlogIndex).mockResolvedValue([{ ...POST, path: "uncompiled.mdx" }])
    const article = await openLast({ path: POST.url })

    expect(article.status).toBe("error")
    expect(article.meta).toContainEqual({ content: `${APP_URL}${POST.url}`, property: "og:url" })
  })
})

describe("the head of an author page", () => {
  it("describes a profile in the page's language", async () => {
    const { meta } = await openLast({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: AUTHOR_PATH })
    const { description, title } = plAuthorsMessages.metadata

    expect(meta).toStrictEqual(
      expect.arrayContaining([
        { title: buildTitle({ locale: I18N.SUPPORTED_LOCALE.PL_PL, title }) },
        { content: description, name: "description" },
        { content: SEO.OPEN_GRAPH_TYPE.PROFILE, property: "og:type" },
        { content: `${APP_URL}/pl-PL${AUTHOR_PATH}`, property: "og:url" },
      ]),
    )
  })

  it("answers an author the blog does not know as not found", async () => {
    const author = await openLast({ path: `${ROUTES.AUTHORS.BASE}/someone-else` })

    expect(author.status).toBe("notFound")
    expect(author.meta).toStrictEqual(NOT_FOUND_META)
  })
})
