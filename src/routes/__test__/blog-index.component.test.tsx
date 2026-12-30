import { renderToString } from "react-dom/server"

import { RouterProvider } from "@tanstack/react-router"
import { screen } from "@testing-library/react"
import { loadBlogIndex } from "virtual:content-indexes"
import { describe, expect, it, vi } from "vite-plus/test"

import { matchedText } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { SEO } from "~/src/modules/_core/constants/seo"

import { ARCHIVE, indexedPost } from "~/src/routes/__test__/data/blog-notes"
import { renderBlog, rowsOf, sectionTitled } from "~/src/routes/__test__/fixtures/blog"

import { postListNode } from "~/src/lib/blog/blog-seo"
import { buildTitle } from "~/src/lib/seo/seo"
import { openPage } from "~/src/lib/testing/lib/page"
import { structuredData } from "~/src/lib/testing/lib/structured-data"

import messages from "~/messages/en-US/pages.blog.json"
import frMessages from "~/messages/fr-FR/pages.blog.json"
import plMessages from "~/messages/pl-PL/pages.blog.json"
import ukMessages from "~/messages/uk-UA/pages.blog.json"
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const [LEAD, SIDE, PLAIN] = BLOG.FEATURED_POSTS

const archiveRows = (): string[] => rowsOf(messages.archive.title)

describe("the blog index", () => {
  it("leads with the featured posts, then the latest and the most recently updated posts", async () => {
    await renderBlog({
      posts: [
        ...ARCHIVE,
        indexedPost({ slug: LEAD, tags: [BLOG.TAG.COMPARISON], updated: "2026-12-05" }),
        indexedPost({ slug: SIDE }),
        indexedPost({ slug: PLAIN, summary: undefined }),
        indexedPost({ date: "2026-07-01", slug: "revised", updated: "2026-11-25" }),
      ],
    })
    const featured = sectionTitled(messages.index.featured)
    const latest = sectionTitled(messages.index.latest)
    const updated = sectionTitled(messages.index.updated)

    expect(rowsOf(messages.index.featured)).toStrictEqual([LEAD, SIDE, PLAIN])
    expect(featured.getByRole("link", { name: LEAD })).toHaveAttribute("href", `${ROUTES.BLOG.INDEX}/${LEAD}`)
    expect(featured.getByText(messages.tags[BLOG.TAG.COMPARISON])).toBeVisible()
    expect(featured.getByText(`${SIDE} summary`)).toBeVisible()
    expect(featured.queryByText(`${PLAIN} summary`)).toBeNull()
    expect(featured.getByText("Dec 5, 2026")).toHaveAttribute("datetime", "2026-12-05")
    expect(featured.getByText("Dec 5, 2026").parentElement).toHaveTextContent(/^Updated Dec 5, 2026/u)

    for (const date of featured.getAllByText("Sep 1, 2026")) {
      expect(date.parentElement).not.toHaveTextContent(/Updated/u)
    }

    expect(latest.getByRole("link", { name: "better-auth-vs-clerk" })).toHaveAttribute("href", "/blog/better-auth-vs-clerk")
    expect(latest.getByText("Nov 20, 2026")).toHaveAttribute("datetime", "2026-11-20")
    expect(updated.getByRole("link", { name: "revised" })).toBeVisible()
    expect(updated.getByText("Nov 25, 2026").parentElement).toHaveTextContent(/^Updated Nov 25, 2026/u)
  })

  it("loads the lead post's cover first, and every featured cover from the copies its card's width needs", async () => {
    const lead = indexedPost({ image: "/images/blog/lead.webp", imageSrcSet: "/_build/lead-640-1a2b3c4d.webp 640w", slug: LEAD })
    const side = indexedPost({ image: "/images/blog/side.webp", imageSrcSet: "/_build/side-480-5e6f7a8b.webp 480w", slug: SIDE })
    await renderBlog({ posts: [lead, side] })
    const leadCover = document.querySelector(`img[src="${lead.image}"]`)
    const sideCover = document.querySelector(`img[src="${side.image}"]`)

    expect(leadCover).toHaveAttribute("fetchpriority", "high")
    expect(leadCover).toHaveAttribute("loading", "eager")
    expect(leadCover).toHaveAttribute("srcset", lead.imageSrcSet)
    expect(leadCover).toHaveAttribute("sizes")
    expect(sideCover).toHaveAttribute("loading", "lazy")
    expect(sideCover).toHaveAttribute("srcset", side.imageSrcSet)
    expect(sideCover).toHaveAttribute("sizes")
  })

  it("leaves out the latest and the updated posts when every post is featured", async () => {
    await renderBlog({ posts: [indexedPost({ slug: LEAD })] })

    expect(screen.getByRole("heading", { level: 2, name: messages.index.featured })).toBeVisible()
    expect(screen.queryByRole("heading", { level: 2, name: messages.index.latest })).toBeNull()
    expect(screen.queryByRole("heading", { level: 2, name: messages.index.updated })).toBeNull()
  })

  it("leaves out the featured posts when none is featured, and lists every post in its archive", async () => {
    await renderBlog({ posts: ARCHIVE })

    expect(screen.queryByRole("heading", { level: 2, name: messages.index.featured })).toBeNull()
    expect(rowsOf(messages.index.latest)).toStrictEqual(["better-auth-vs-clerk", "polar-vs-stripe", "release-notes"])
    expect(archiveRows()).toStrictEqual(["better-auth-vs-clerk", "polar-vs-stripe", "release-notes"])
  })

  it("dates each archive row by its publication, with the update under it when the post changed later", async () => {
    await renderBlog({ posts: ARCHIVE })
    const rows = sectionTitled(messages.archive.title)

    expect(rows.getByText("Aug 15, 2026")).toHaveAttribute("datetime", "2026-08-15")
    expect(rows.getByText("Nov 21, 2026").parentElement).toHaveTextContent(/^Updated Nov 21, 2026$/u)
    expect(rows.getByText("Nov 19, 2026").parentElement).toHaveTextContent(/^Updated Nov 19, 2026$/u)
    expect(rows.getByText("Nov 20, 2026").closest("div")).not.toHaveTextContent(/Updated/u)
  })

  it("shows a post's summary, tags and reading time without placeholders for what it does not have", async () => {
    const full = indexedPost({ slug: "full", summary: "Article summary", tags: [BLOG.TAG.TANSTACK_START, BLOG.TAG.SAAS] })
    await renderBlog({ posts: [full, indexedPost({ readingTimeMinutes: 1, slug: "minimal", summary: undefined })] })
    const rows = sectionTitled(messages.archive.title)

    expect(rows.getByText("Article summary")).toBeVisible()
    expect(rows.getByText(matchedText(`${messages.tags[BLOG.TAG.TANSTACK_START]} · ${messages.tags[BLOG.TAG.SAAS]}`))).toBeVisible()
    expect(rows.getByText("5 min read")).toBeVisible()
    expect(rows.getAllByText(/·/u)).toHaveLength(1)
    expect(rows.getByRole("link", { name: "minimal" })).toHaveAttribute("href", "/blog/minimal")
  })

  it.each([
    { archive: frMessages.archive.title, label: "14 min de lecture", locale: I18N.SUPPORTED_LOCALE.FR_FR },
    { archive: ukMessages.archive.title, label: "Час читання: 14 хв", locale: I18N.SUPPORTED_LOCALE.UK_UA },
  ])("keeps the server's reading time when the browser splits words differently in $locale", async ({ archive, label, locale }) => {
    const segment = vi.spyOn(Intl.Segmenter.prototype, "segment")
    await renderBlog({ locale, posts: [indexedPost({ readingTimeMinutes: 14, slug: "post" })] })

    const granularities = segment.mock.contexts
      .filter((context) => context instanceof Intl.Segmenter)
      .map((context) => context.resolvedOptions().granularity)

    expect(sectionTitled(archive).getByText(label)).toBeVisible()
    expect(granularities).not.toContain("word")
  })

  it("says so when nothing is published yet", async () => {
    await renderBlog({ posts: [] })

    expect(screen.getByRole("heading", { level: 1, name: messages.index.title })).toBeVisible()
    expect(screen.getByText(messages.index.empty)).toBeVisible()
    expect(screen.queryByRole("heading", { level: 2, name: messages.archive.title })).toBeNull()
  })

  it("renders every post in the default order and an empty finder on the server whatever the address asks for, so the page hydrates onto its prerendered HTML", async () => {
    vi.mocked(loadBlogIndex).mockResolvedValue(ARCHIVE)
    const router = await openPage({
      path: `${ROUTES.BLOG.INDEX}?q=release&sort=${BLOG.SORT.READING_TIME}&tag=${BLOG.TAG.RELEASE}`,
    })

    document.body.innerHTML = renderToString(<RouterProvider router={router} />)

    expect(archiveRows()).toStrictEqual(["better-auth-vs-clerk", "polar-vs-stripe", "release-notes"])
    expect(screen.getByRole("searchbox", { name: messages.archive.search })).toHaveValue("")
    expect(sectionTitled(messages.archive.title).getByText("3 posts")).toBeVisible()
    expect(screen.queryByRole("group", { name: messages.archive.activeFilters })).toBeNull()
    expect(screen.getByRole("radio", { name: messages.archive.allTopics })).toBeChecked()
  })
})

describe("the structured data of the blog index", () => {
  it("links the feed of the blog's language and describes the blog to search engines", async () => {
    await renderBlog({ locale: I18N.SUPPORTED_LOCALE.PL_PL, posts: [indexedPost({ slug: "guide", title: "Przewodnik" })] })
    const url = `${APP_URL}/pl-PL/blog`

    expect(screen.getByRole("link", { name: plMessages.index.feed })).toHaveAttribute("href", "/pl-PL/blog/rss.xml")
    expect(structuredData()).toStrictEqual({
      "@context": SEO.SCHEMA.CONTEXT,
      "@graph": [
        {
          "@id": `${url}#blog`,
          "@type": "Blog",
          blogPost: [
            {
              "@type": "BlogPosting",
              datePublished: "2026-09-01T00:00:00.000Z",
              headline: "Przewodnik",
              url: `${url}/guide`,
            },
          ],
          description: plMessages.metadata.description,
          inLanguage: I18N.SUPPORTED_LOCALE.PL_PL,
          mainEntityOfPage: { "@id": `${url}#posts` },
          name: buildTitle({ locale: I18N.SUPPORTED_LOCALE.PL_PL, title: plMessages.name }),
          publisher: SEO.ORGANIZATION,
          url,
        },
        postListNode({ id: `${url}#posts`, offset: 0, posts: [{ title: "Przewodnik", url: "/pl-PL/blog/guide" }], total: 1 }),
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
            { "@type": "ListItem", item: url, name: plMessages.name, position: 2 },
          ],
        },
      ],
    })
  })

  it("describes a blog without posts at its own address", async () => {
    await renderBlog({ posts: [] })

    expect(structuredData()).toMatchObject({
      "@graph": [{ blogPost: [], url: `${APP_URL}${ROUTES.BLOG.INDEX}` }, { itemListElement: [], numberOfItems: 0 }, {}],
    })
  })
})
