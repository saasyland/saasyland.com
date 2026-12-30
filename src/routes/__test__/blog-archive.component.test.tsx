import { act, fireEvent, screen, waitFor, within } from "@testing-library/react"
import type { loadBlogIndex } from "virtual:content-indexes"
import { describe, expect, it, vi } from "vite-plus/test"

import { nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { ARCHIVE, indexedPost } from "~/src/routes/__test__/data/blog-notes"
import { renderBlog, rowsOf, sectionTitled } from "~/src/routes/__test__/fixtures/blog"

import { blogArchivePath } from "~/src/lib/blog/blog-archive"
import { fill } from "~/src/lib/testing/lib/fill"
import { structuredData } from "~/src/lib/testing/lib/structured-data"

import messages from "~/messages/en-US/pages.blog.json"
import plMessages from "~/messages/pl-PL/pages.blog.json"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const archiveRows = (): string[] => rowsOf(messages.archive.title)

describe("searching, filtering and sorting the blog", () => {
  it("narrows the posts to every word of the query as the reader types, keeps the query in the address and clears it", async () => {
    const { router, user } = await renderBlog({ posts: ARCHIVE })
    const search = screen.getByRole("searchbox", { name: messages.archive.search })

    expect(screen.getByText("3 posts")).toBeVisible()

    await user.type(search, "USER clerk")

    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["better-auth-vs-clerk"])
    })

    expect(screen.getByText("1 match")).toBeVisible()

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("?q=USER+clerk")
    })

    await user.click(screen.getByRole("button", { name: messages.archive.clearSearch }))

    expect(search).toHaveValue("")

    await waitFor(() => {
      expect(archiveRows()).toHaveLength(ARCHIVE.length)
    })

    expect(router.state.location.searchStr).toBe("")
  })

  it("ignores a query of spaces", async () => {
    const { router, user } = await renderBlog({ posts: ARCHIVE })

    await fill({ field: screen.getByRole("searchbox", { name: messages.archive.search }), text: "   ", user })

    expect(archiveRows()).toHaveLength(ARCHIVE.length)
    expect(router.state.location.searchStr).toBe("")
  })

  it("filters by topic, counting the posts of each, and returns to every topic", async () => {
    const { router, user } = await renderBlog({ posts: ARCHIVE })
    const topics = within(screen.getByRole("radiogroup", { name: messages.archive.topics }))

    expect(topics.getAllByRole("radio").map((radio) => radio.textContent)).toStrictEqual([
      `${messages.archive.allTopics}${ARCHIVE.length}`,
      `${messages.tags[BLOG.TAG.AUTH]}1`,
      `${messages.tags[BLOG.TAG.PAYMENTS]}1`,
      `${messages.tags[BLOG.TAG.RELEASE]}1`,
      `${messages.tags[BLOG.TAG.SAAS]}1`,
    ])

    await user.click(topics.getByRole("radio", { name: nameMatching(`${messages.tags[BLOG.TAG.PAYMENTS]}, 1 post`) }))

    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["polar-vs-stripe"])
    })

    expect(router.state.location.search).toMatchObject({ tag: BLOG.TAG.PAYMENTS })

    await user.click(topics.getByRole("radio", { name: messages.archive.allTopics }))

    await waitFor(() => {
      expect(archiveRows()).toHaveLength(ARCHIVE.length)
    })

    expect(router.state.location.searchStr).toBe("")
  })

  it("sorts by the latest change, showing that date, or by the shortest read, and keeps the default out of the address", async () => {
    const { router, user } = await renderBlog({ posts: ARCHIVE })
    const sorts = within(screen.getByRole("radiogroup", { name: messages.archive.sort }))

    await user.click(sorts.getByRole("radio", { name: messages.archive.sorts.updated }))

    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["release-notes", "better-auth-vs-clerk", "polar-vs-stripe"])
    })

    expect(router.state.location.search).toMatchObject({ sort: BLOG.SORT.UPDATED })
    expect(screen.getByText("Nov 21, 2026").parentElement).toHaveTextContent("Updated Nov 21, 2026")

    await user.click(sorts.getByRole("radio", { name: messages.archive.sorts["reading-time"] }))

    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["polar-vs-stripe", "better-auth-vs-clerk", "release-notes"])
    })

    await user.click(sorts.getByRole("radio", { name: messages.archive.sorts.newest }))

    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["better-auth-vs-clerk", "polar-vs-stripe", "release-notes"])
    })

    expect(router.state.location.searchStr).toBe("")
  })

  it("reads the search, topic and sort from the address", async () => {
    await renderBlog({ path: `${ROUTES.BLOG.INDEX}?q=release&sort=${BLOG.SORT.UPDATED}&tag=${BLOG.TAG.RELEASE}`, posts: ARCHIVE })

    expect(screen.getByRole("searchbox", { name: messages.archive.search })).toHaveValue("release")
    expect(archiveRows()).toStrictEqual(["release-notes"])
    expect(screen.getByRole("radio", { name: messages.archive.sorts.updated })).toBeChecked()
  })

  it("says so when nothing matches and offers every post again", async () => {
    const { router, user } = await renderBlog({ path: `${ROUTES.BLOG.INDEX}?tag=${BLOG.TAG.AUTH}`, posts: ARCHIVE })

    await fill({ field: screen.getByRole("searchbox", { name: messages.archive.search }), text: "stripe", user })

    await expect(screen.findByText(messages.archive.empty)).resolves.toBeVisible()
    expect(sectionTitled(messages.archive.title).getByText("No matches")).toBeVisible()
    expect(within(screen.getByRole("navigation", { name: messages.post.rail })).getByText("No matches")).toBeVisible()
    expect(archiveRows()).toStrictEqual([])

    await user.click(screen.getByRole("button", { name: messages.archive.showAll }))

    await waitFor(() => {
      expect(archiveRows()).toHaveLength(ARCHIVE.length)
    })

    expect(screen.getByRole("searchbox", { name: messages.archive.search })).toHaveValue("")
    expect(router.state.location.searchStr).toBe("")
  })
})

describe("choosing a topic and a sort with the keyboard", () => {
  it("chooses a topic with an arrow key and Space, and keeps it when Space is pressed again", async () => {
    const { router, user } = await renderBlog({ posts: ARCHIVE })
    const topics = within(screen.getByRole("radiogroup", { name: messages.archive.topics }))
    const auth = topics.getByRole("radio", { name: nameMatching(`${messages.tags[BLOG.TAG.AUTH]}, 1 post`) })

    act(() => {
      topics.getByRole("radio", { name: messages.archive.allTopics }).focus()
    })
    await user.keyboard("{ArrowDown}")

    expect(auth).toHaveFocus()
    expect(auth).not.toBeChecked()

    await user.keyboard(" ")
    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["better-auth-vs-clerk"])
    })

    expect(auth).toBeChecked()

    await user.keyboard(" ")

    expect(auth).toBeChecked()
    expect(router.state.location.search).toMatchObject({ tag: BLOG.TAG.AUTH })
  })

  it("chooses a sort with an arrow key and Space, and keeps it when Space is pressed again", async () => {
    const { router, user } = await renderBlog({ posts: ARCHIVE })
    const sorts = within(screen.getByRole("radiogroup", { name: messages.archive.sort }))
    const updated = sorts.getByRole("radio", { name: messages.archive.sorts.updated })

    act(() => {
      sorts.getByRole("radio", { name: messages.archive.sorts.newest }).focus()
    })
    await user.keyboard("{ArrowDown}")

    expect(updated).toHaveFocus()
    expect(updated).not.toBeChecked()

    await user.keyboard(" ")
    await waitFor(() => {
      expect(archiveRows()).toStrictEqual(["release-notes", "better-auth-vs-clerk", "polar-vs-stripe"])
    })

    expect(updated).toBeChecked()

    await user.keyboard(" ")

    expect(updated).toBeChecked()
    expect(router.state.location.search).toMatchObject({ sort: BLOG.SORT.UPDATED })
  })
})

describe("loading more posts", () => {
  const MANY = Array.from({ length: BLOG.ARCHIVE.PAGE_SIZE + 2 }, (_, index) =>
    indexedPost({ date: new Date(Date.UTC(2026, 10, 30 - index)).toISOString(), slug: `post-${index + 1}` }),
  )

  it("shows the next page in place, keeping it in the address, through a link to the archive page that works without JavaScript", async () => {
    const { router, user } = await renderBlog({ locale: I18N.SUPPORTED_LOCALE.PL_PL, posts: MANY })
    const more = screen.getByRole("link", { name: plMessages.archive.loadMore })

    expect(more).toHaveAttribute("href", "/pl-PL/blog/page/2")
    expect(screen.getByText(`Wyświetlono ${BLOG.ARCHIVE.PAGE_SIZE} z ${MANY.length}`)).toBeVisible()
    expect(rowsOf(plMessages.archive.title)).toHaveLength(BLOG.ARCHIVE.PAGE_SIZE)

    await user.click(more)

    await waitFor(() => {
      expect(screen.queryByRole("link", { name: plMessages.archive.loadMore })).toBeNull()
    })

    expect(rowsOf(plMessages.archive.title)).toHaveLength(MANY.length)
    expect(router.state.location.pathname).toBe(ROUTES.BLOG.INDEX)
    expect(router.state.location.search).toMatchObject({ page: 2 })
  })

  it("leaves a click that opens elsewhere to the browser", async () => {
    const { router } = await renderBlog({ posts: MANY })

    expect(fireEvent.click(screen.getByRole("link", { name: messages.archive.loadMore }), { metaKey: true })).toBe(true)
    expect(router.state.location.searchStr).toBe("")
    expect(screen.getByRole("link", { name: messages.archive.loadMore })).toBeVisible()
  })
})

describe("the archive pages", () => {
  const POSTS = Array.from({ length: BLOG.ARCHIVE.PAGE_SIZE * 2 + 6 }, (_, index) => indexedPost({ slug: `post-${index + 1}` }))

  it("list one page of the archive, link its neighbours and describe themselves to search engines", async () => {
    await renderBlog({ path: blogArchivePath(2), posts: POSTS })
    const pages = within(screen.getByRole("navigation", { name: messages.archive.pagination }))

    expect(screen.getByRole("heading", { level: 1, name: "All posts, page 2" })).toBeVisible()
    expect(screen.getByText("Page 2 of 3 of the archive, newest first: 30 posts in all.")).toBeVisible()
    expect(archiveRows()).toStrictEqual(POSTS.slice(BLOG.ARCHIVE.PAGE_SIZE, BLOG.ARCHIVE.PAGE_SIZE * 2).map(({ title }) => title))
    expect(pages.getByRole("link", { name: messages.archive.newer })).toHaveAttribute("href", ROUTES.BLOG.INDEX)
    expect(pages.getByRole("link", { name: messages.archive.newer })).toHaveAttribute("rel", "prev")
    expect(pages.getByRole("link", { name: messages.archive.older })).toHaveAttribute("href", blogArchivePath(3))
    expect(pages.getByText("Page 2 of 3")).toBeVisible()
    expect(structuredData()).toMatchObject({
      "@graph": [
        { "@type": "CollectionPage", url: `${APP_URL}/blog/page/2` },
        { "@type": "ItemList", numberOfItems: POSTS.length },
        { "@type": "BreadcrumbList" },
      ],
    })
    expect(structuredData()).toHaveProperty(["@graph", 1, "itemListElement", 0, "position"], BLOG.ARCHIVE.PAGE_SIZE + 1)
  })

  it("end at the last page of the archive", async () => {
    await renderBlog({ path: blogArchivePath(3), posts: POSTS })
    const pages = within(screen.getByRole("navigation", { name: messages.archive.pagination }))

    expect(pages.getByRole("link", { name: messages.archive.newer })).toHaveAttribute("href", blogArchivePath(2))
    expect(pages.queryByRole("link", { name: messages.archive.older })).toBeNull()
  })
})
