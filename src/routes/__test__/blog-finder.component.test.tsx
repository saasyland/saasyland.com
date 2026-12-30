import { act, screen, waitFor, within } from "@testing-library/react"
import type { loadBlogIndex } from "virtual:content-indexes"
import { describe, expect, it, vi } from "vite-plus/test"

import { nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"
import { renderBlog, rowsOf } from "~/src/routes/__test__/fixtures/blog"

import { blogArchivePath } from "~/src/lib/blog/blog-archive"
import { fill } from "~/src/lib/testing/lib/fill"
import { present } from "~/src/lib/testing/lib/present"

import messages from "~/messages/en-US/pages.blog.json"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const { archive, tags } = messages

const POSTS = [
  indexedPost({
    date: "2026-11-20",
    readingTimeMinutes: 13,
    slug: "auth",
    tags: [BLOG.TAG.AUTH, BLOG.TAG.SAAS],
    title: "Better Auth guide",
  }),
  indexedPost({
    date: "2026-11-17",
    readingTimeMinutes: 9,
    slug: "polar",
    tags: [BLOG.TAG.PAYMENTS],
    title: "Polar payments",
    updated: "2026-11-21",
  }),
  indexedPost({ date: "2026-08-15", readingTimeMinutes: 22, slug: "release", tags: [BLOG.TAG.RELEASE], title: "Release notes" }),
]

const TOPIC_COUNT = 7

const MANY_TOPICS = Array.from({ length: TOPIC_COUNT }, (_, index) =>
  indexedPost({ slug: `topic-${index}`, tags: BLOG.TAGS.slice(0, TOPIC_COUNT - index) }),
)

const TWO_PAGES = [...POSTS, ...Array.from({ length: BLOG.ARCHIVE.PAGE_SIZE }, (_, index) => indexedPost({ slug: `older-${index}` }))]

const finder = () => within(screen.getByRole("complementary", { name: archive.finder }))

const searchField = () => finder().getByRole("searchbox", { name: archive.search })

const postIndex = () => within(screen.getByRole("navigation", { name: messages.post.rail }))

const indexTitles = (): string[] =>
  postIndex()
    .queryAllByRole("link")
    .map((link) => link.textContent)

const archiveSection = (): HTMLElement => present(screen.getByRole("heading", { level: 2, name: archive.title }).closest("section"))

const archiveTitles = (): string[] => rowsOf(archive.title)

const placeArchive = (top: number) => {
  const element = archiveSection()
  const titlesAtScroll: string[][] = []
  const scrollIntoView = vi.fn<(options?: boolean | ScrollIntoViewOptions) => void>(() => {
    titlesAtScroll.push(archiveTitles())
  })
  const measured = vi.fn<() => DOMRect>(() => new DOMRect(0, top, 0, 0))
  element.scrollIntoView = scrollIntoView
  element.getBoundingClientRect = measured
  document.documentElement.style.scrollPaddingTop = "64px"

  return { measured, scrollIntoView, titlesAtScroll }
}

describe("the post finder beside the blog", () => {
  it("indexes every post and narrows the index with the search, counting the matches", async () => {
    const { user } = await renderBlog({ posts: POSTS })

    expect(indexTitles()).toStrictEqual(["Better Auth guide", "Polar payments", "Release notes"])
    expect(postIndex().getByRole("link", { name: "Polar payments" })).toHaveAttribute("href", "/blog/polar")
    expect(postIndex().getByText(String(POSTS.length))).toBeVisible()

    await fill({ field: finder().getByRole("searchbox", { name: archive.search }), text: "polar", user })

    await waitFor(() => {
      expect(indexTitles()).toStrictEqual(["Polar payments"])
    })

    expect(postIndex().getByText("1 of 3")).toBeVisible()
  })

  it("orders the index like the archive", async () => {
    const { user } = await renderBlog({ posts: POSTS })

    await user.click(finder().getByRole("radio", { name: archive.sorts["reading-time"] }))

    await waitFor(() => {
      expect(indexTitles()).toStrictEqual(["Polar payments", "Better Auth guide", "Release notes"])
    })
  })

  it("shows the largest topics first and keeps the chosen one in view in their place", async () => {
    const chosen = BLOG.TAG.PAYMENTS
    await renderBlog({ path: `${ROUTES.BLOG.INDEX}?tag=${chosen}`, posts: MANY_TOPICS })
    const topics = within(finder().getByRole("radiogroup", { name: archive.topics })).getAllByRole("radio")

    expect(topics.map((radio) => radio.textContent)).toStrictEqual([
      `${archive.allTopics}${TOPIC_COUNT}`,
      ...BLOG.TAGS.slice(0, BLOG.FINDER_TOPICS - 1).map((tag, index) => `${tags[tag]}${TOPIC_COUNT - index}`),
      `${tags[chosen]}1`,
    ])
    expect(finder().getByRole("radio", { name: nameMatching(`${tags[chosen]}, 1 post`) })).toBeChecked()
  })

  it("opens every topic in a popover that closes on the topic the reader picks", async () => {
    const { router, user } = await renderBlog({ posts: MANY_TOPICS })

    expect(within(finder().getByRole("radiogroup", { name: archive.topics })).getAllByRole("radio")).toHaveLength(BLOG.FINDER_TOPICS + 1)

    const showAll = nameMatching(`Show all ${TOPIC_COUNT} topics`)
    await user.click(finder().getByRole("button", { name: showAll }))

    const popover = within(await screen.findByRole("dialog", { name: archive.topics }))

    expect(popover.getAllByRole("radio")).toHaveLength(TOPIC_COUNT + 1)

    await user.click(popover.getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.PAYMENTS]}, 1 post`) }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    expect(router.state.location.searchStr).toBe(`?tag=${BLOG.TAG.PAYMENTS}`)
    expect(finder().getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.PAYMENTS]}, 1 post`) })).toBeChecked()
  })

  it("lists the active topic and sort as filters that each remove themselves", async () => {
    const { router, user } = await renderBlog({
      path: `${ROUTES.BLOG.INDEX}?q=guide&sort=${BLOG.SORT.UPDATED}&tag=${BLOG.TAG.AUTH}`,
      posts: POSTS,
    })
    const active = () => within(finder().getByRole("group", { name: archive.activeFilters }))

    await user.click(active().getByRole("button", { name: `Remove ${tags[BLOG.TAG.AUTH]}` }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?q=guide&sort=${BLOG.SORT.UPDATED}`)
    })

    await user.click(active().getByRole("button", { name: `Remove ${archive.sorts.updated}` }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("?q=guide")
    })

    expect(finder().queryByRole("group", { name: archive.activeFilters })).toBeNull()
  })

  it("clears the search, the topic and the sort at once", async () => {
    const { router, user } = await renderBlog({
      path: `${ROUTES.BLOG.INDEX}?q=guide&sort=${BLOG.SORT.UPDATED}&tag=${BLOG.TAG.AUTH}`,
      posts: POSTS,
    })

    await user.click(within(finder().getByRole("group", { name: archive.activeFilters })).getByRole("button", { name: archive.clearAll }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })

    expect(finder().getByRole("searchbox", { name: archive.search })).toHaveValue("")
    expect(indexTitles()).toHaveLength(POSTS.length)
  })
})

describe("bringing the reader to the results", () => {
  it.each([
    { position: "below the reading zone", top: 2000 },
    { position: "scrolled past", top: -40 },
  ])("scrolls the archive into view in one step, once it shows only the matches, when it is $position", async ({ top }) => {
    const { user } = await renderBlog({ posts: POSTS })
    const { scrollIntoView, titlesAtScroll } = placeArchive(top)

    await user.click(finder().getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.PAYMENTS]}, 1 post`) }))

    await waitFor(() => {
      expect(scrollIntoView).toHaveBeenCalledExactlyOnceWith({ block: "start" })
    })

    expect(titlesAtScroll).toStrictEqual([["Polar payments"]])
  })

  it("leaves the page where it is while the archive is in view", async () => {
    const { user } = await renderBlog({ posts: POSTS })
    const { measured, scrollIntoView } = placeArchive(120)

    await user.click(finder().getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.PAYMENTS]}, 1 post`) }))

    await waitFor(() => {
      expect(measured).toHaveBeenCalledWith()
    })

    expect(scrollIntoView).not.toHaveBeenCalled()
  })

  it("filters without scrolling when the page has no archive to show", async () => {
    const { router, user } = await renderBlog({ posts: POSTS })
    archiveSection().removeAttribute("id")

    await user.click(finder().getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.PAYMENTS]}, 1 post`) }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?tag=${BLOG.TAG.PAYMENTS}`)
    })
  })
})

describe("the filters sheet on small screens", () => {
  it("names the active filters on its button, changes the topic and the sort as they are picked and shows the matches", async () => {
    const { router, user } = await renderBlog({ path: `${ROUTES.BLOG.INDEX}?tag=${BLOG.TAG.AUTH}`, posts: POSTS })

    await user.click(finder().getByRole("button", { name: /^Filters.*1\sactive$/u }))

    const sheet = within(await screen.findByRole("dialog", { name: archive.filters }))

    expect(sheet.getByRole("radiogroup", { name: archive.sort })).toBeVisible()
    expect(sheet.queryByRole("button", { name: /topics$/u })).toBeNull()

    await user.click(sheet.getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.PAYMENTS]}, 1 post`) }))
    await user.click(sheet.getByRole("radio", { name: archive.sorts.updated }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe(`?tag=${BLOG.TAG.PAYMENTS}&sort=${BLOG.SORT.UPDATED}`)
    })

    await user.click(sheet.getByRole("button", { name: nameMatching("Show 1 post") }))

    await waitFor(() => {
      expect(screen.queryByRole("dialog")).toBeNull()
    })

    expect(finder().getByRole("button", { name: /^Filters.*2\sactive$/u })).toBeVisible()
  })

  it("clears every filter from the sheet and has nothing to clear afterwards", async () => {
    const { router, user } = await renderBlog({ path: `${ROUTES.BLOG.INDEX}?q=polar&tag=${BLOG.TAG.PAYMENTS}`, posts: POSTS })

    await user.click(finder().getByRole("button", { name: /^Filters/u }))
    const sheet = within(await screen.findByRole("dialog", { name: archive.filters }))
    await user.click(sheet.getByRole("button", { name: archive.clearAll }))

    await waitFor(() => {
      expect(router.state.location.searchStr).toBe("")
    })

    expect(sheet.getByRole("button", { name: archive.clearAll })).toBeDisabled()

    const showAll = nameMatching(`Show ${POSTS.length} posts`)

    expect(sheet.getByRole("button", { name: showAll })).toBeVisible()
  })
})

describe("the search field of the blog", () => {
  it("keeps every letter typed while the address catches up", async () => {
    const { router, user } = await renderBlog({ path: ROUTES.BLOG.INDEX, posts: POSTS })

    await user.type(searchField(), "polar payments")

    expect(searchField()).toHaveValue("polar payments")

    await waitFor(() => {
      expect(router.state.location.search).toMatchObject({ q: "polar payments" })
    })

    expect(searchField()).toHaveValue("polar payments")
  })

  it("follows the address when a link clears the search and when the reader goes back to it", async () => {
    const { router, user } = await renderBlog({ path: ROUTES.BLOG.INDEX, posts: POSTS })
    await user.type(searchField(), "polar")

    await act(() => router.navigate({ to: ROUTES.BLOG.INDEX }))

    expect(searchField()).toHaveValue("")

    act(() => {
      router.history.back()
    })

    await waitFor(() => {
      expect(searchField()).toHaveValue("polar")
    })
  })

  it("shows the search of the address while the sheet applies it again", async () => {
    const { user } = await renderBlog({ path: `${ROUTES.BLOG.INDEX}?q=polar`, posts: POSTS })
    const shown: (string | null)[] = []
    const field = searchField()
    const observer = new MutationObserver(() => {
      shown.push(field.getAttribute("value"))
    })
    observer.observe(field, { attributeFilter: ["value"] })

    await user.click(finder().getByRole("button", { name: archive.filters }))
    await user.click(
      within(await screen.findByRole("dialog", { name: archive.filters })).getByRole("button", { name: nameMatching("Show 1 post") }),
    )

    expect(shown).not.toContain("")
  })
})

describe("the post finder beside an archive page", () => {
  it("narrows its index as the reader types and opens the blog's archive with the search on Enter", async () => {
    const { router, user } = await renderBlog({ path: blogArchivePath(2), posts: TWO_PAGES })
    const search = finder().getByRole("searchbox", { name: archive.search })

    await user.type(search, "polar")

    expect(indexTitles()).toStrictEqual(["Polar payments"])
    expect(router.state.location.pathname).toBe(blogArchivePath(2))

    await user.type(search, "{Enter}")

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.BLOG.INDEX)
    })

    expect(router.state.location.searchStr).toBe("?q=polar")
    expect(router.state.location.hash).toBe(BLOG.ARCHIVE.SECTION_ID)
  })

  it("opens the blog's archive on the topic the reader picks", async () => {
    const { router, user } = await renderBlog({ path: blogArchivePath(2), posts: TWO_PAGES })

    await user.click(finder().getByRole("radio", { name: nameMatching(`${tags[BLOG.TAG.RELEASE]}, 1 post`) }))

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.BLOG.INDEX)
    })

    expect(router.state.location.searchStr).toBe(`?tag=${BLOG.TAG.RELEASE}`)
  })

  it("opens the blog's archive from the sheet", async () => {
    const { router, user } = await renderBlog({ path: blogArchivePath(2), posts: TWO_PAGES })

    await user.click(finder().getByRole("button", { name: archive.filters }))
    await user.click(
      within(await screen.findByRole("dialog", { name: archive.filters })).getByRole("button", {
        name: nameMatching(`Show ${TWO_PAGES.length} posts`),
      }),
    )

    await waitFor(() => {
      expect(router.state.location.pathname).toBe(ROUTES.BLOG.INDEX)
    })

    expect(router.state.location.hash).toBe(BLOG.ARCHIVE.SECTION_ID)
  })
})
