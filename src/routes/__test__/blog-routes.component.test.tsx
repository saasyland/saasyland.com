import { act, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { createTranslator } from "use-intl"
import { assert, describe, expect, it, vi } from "vite-plus/test"

import { getHeaderHref } from "~/src/platform/testing/lib/navigation"
import { present } from "~/src/platform/testing/lib/present"

import { formattedText, getNavigationLabel, matchedText, nameMatching } from "~/src/integrations/use-intl/__test__/fixtures/messages"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"

import { NOTES, noteCard, postSummary } from "~/src/routes/__test__/fixtures/blog-notes"
import {
  type BlogPost,
  GUIDE,
  MINIMAL,
  POLISH_GUIDE,
  RELATED,
  SHARED_TITLE,
  metaTimes,
  prepareBlogTestEnvironment,
  renderBlog,
  section,
} from "~/src/routes/__test__/fixtures/blog-router"

import { BLOG_AUTHOR, BLOG_AUTHORS, BLOG_COVER, BLOG_TAG } from "~/src/data/blog"
import { CLI_GENERATION_VALUES } from "~/src/data/cli"
import { HEADER_NAVIGATION } from "~/src/data/navigation"

import { authorPhotoSrcSet } from "~/src/lib/author-photo"

import pagesBlogMessages from "~/messages/en-US/pages.blog.json"
import plNavigationMessages from "~/messages/pl-PL/components.custom.navigation.json"
import plContentNavigationMessages from "~/messages/pl-PL/navigation.content.json"
import plPagesBlogMessages from "~/messages/pl-PL/pages.blog.json"
import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("~/src/presentation/components/custom/blog/blog-content"), () => ({
  BlogContent: () => <p>Article content</p>,
}))

prepareBlogTestEnvironment()

const COMPLETE: BlogPost = {
  ...noteCard({ slug: "complete", title: "Complete guide" }),
  author: BLOG_AUTHOR.PIOTR_BOROWIECKI,
  description: undefined,
  image: "/article.webp",
  imageAlt: "A cover diagram",
  imageSrcSet: "/_build/article-640-1a2b3c4d.webp 640w, /_build/article-1584-5e6f7a8b.webp 1584w",
  metaDescription: undefined,
  metaTitle: undefined,
  path: "complete.en-US.mdx",
  related: [],
  toc: [
    { depth: 2, title: "Introduction", url: "#intro" },
    { depth: 3, title: "Step 1 — Deploy", url: "#deploy" },
    { depth: 3, title: "Ship it today", url: "#ship" },
  ],
  updated: undefined,
}

const MINIMAL_ARTICLE: BlogPost = {
  ...COMPLETE,
  image: undefined,
  path: "minimal.en-US.mdx",
  summary: undefined,
  tags: [],
  title: "Minimal",
  toc: [],
  url: "/blog/minimal",
}

describe("blog routes", () => {
  it("keeps the blog navigation current and localizes the pricing and page links", async () => {
    await renderBlog({ locale: "pl-PL", path: "/pl-PL/blog/guide", post: POLISH_GUIDE })
    const nav = within(screen.getByRole("navigation", { name: plNavigationMessages.ariaLabel }))
    const pageLabel = getNavigationLabel("pl-PL")

    expect(nav.getByRole("link", { current: "page" })).toHaveAccessibleName(plContentNavigationMessages.header.blog)

    const headerHref = getHeaderHref("pl-PL")
    for (const entry of HEADER_NAVIGATION) {
      expect(nav.getByRole("link", { name: pageLabel(entry) })).toHaveAttribute("href", headerHref(entry))
    }

    expect(nav.getByRole("link", { name: plNavigationMessages.getStarted })).toHaveAttribute("href", "/pl-PL#pricing")
    expect(screen.getByRole("link", { name: plPagesBlogMessages.post.cta.primary })).toHaveAttribute("href", "/pl-PL#pricing")
    expect(screen.getByRole("link", { name: plPagesBlogMessages.post.cta.secondary })).toHaveAttribute("href", "/pl-PL/docs")

    const ctaBody = createTranslator({ locale: "pl-PL", messages: plPagesBlogMessages.post.cta })("body", {
      ...REPOSITORY_FACTS,
      ...CLI_GENERATION_VALUES,
    })

    expect(screen.getByText(matchedText(ctaBody))).toBeVisible()
  })

  it("links table-of-contents entries and distinguishes nested headings", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    const toc = within(section({ element: screen.getByText(pagesBlogMessages.post.contents, { selector: "aside p" }), selector: "aside" }))

    expect(toc.getByRole("link", { name: "Start" })).toHaveAttribute("href", "#start")
    expect(toc.getByRole("link", { name: "Start" })).toHaveClass("pl-4")
    expect(toc.getByRole("link", { name: "Detail" })).toHaveClass("pl-7")
  })

  it("names a post's tags and its table of contents in the post's language", async () => {
    await renderBlog({ locale: "pl-PL", path: "/pl-PL/blog/guide", post: POLISH_GUIDE })

    expect(screen.getByText(`${plPagesBlogMessages.tags[BLOG_TAG.TESTING]}, ${plPagesBlogMessages.tags[BLOG_TAG.TOOLING]}`)).toBeVisible()
    expect(screen.getByText(plPagesBlogMessages.post.contents, { selector: "summary" })).toBeVisible()
  })

  it("shows only the publication date of a post that was never updated", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    const published = screen.getByText("September 1, 2026", { selector: "time" })

    expect(published).toHaveAttribute("datetime", "2026-09-01T00:00:00.000Z")
    expect(published.parentElement).toHaveTextContent(/^Published September 1, 2026$/u)
    expect(screen.queryByText(/^Updated /u)).not.toBeInTheDocument()
    expect(metaTimes()).toHaveLength(1)
  })

  it("leaves the update out when the post was updated on the day it was published", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide", post: { ...GUIDE, updated: GUIDE.date } })

    expect(metaTimes()).toHaveLength(1)
  })

  it.each([
    { locale: "en-US" as const, post: GUIDE, published: "Published September 1, 2026", updated: "Updated November 17, 2026" },
    {
      locale: "pl-PL" as const,
      post: POLISH_GUIDE,
      published: "Opublikowano 1 września 2026",
      updated: "Zaktualizowano 17 listopada 2026",
    },
  ])(
    "shows when a $locale post was published and when it was updated, each in its own time element",
    async ({ locale, post, ...labels }) => {
      await renderBlog({ locale, path: post.url, post: { ...post, updated: "2026-11-17" } })
      const times = metaTimes().map((time) => ({
        dateTime: time.getAttribute("datetime"),
        label: time.parentElement?.textContent,
      }))

      expect(times).toStrictEqual([
        { dateTime: "2026-09-01T00:00:00.000Z", label: labels.published },
        { dateTime: "2026-11-17T00:00:00.000Z", label: labels.updated },
      ])
    },
  )

  it("renders summaries, tags and reading times without empty placeholders", async () => {
    await renderBlog({ locale: "en-US", path: "/blog", posts: [GUIDE, MINIMAL] })
    const ledger = within(
      section({ element: screen.getByRole("heading", { level: 2, name: pagesBlogMessages.archive.title }), selector: "section" }),
    )

    expect(ledger.getByText("Article summary")).toBeVisible()
    expect(
      ledger.getByText(matchedText(`${pagesBlogMessages.tags[BLOG_TAG.TANSTACK_START]} · ${pagesBlogMessages.tags[BLOG_TAG.SAAS]}`)),
    ).toBeVisible()
    expect(ledger.getByText("5 min read")).toBeVisible()
    expect(ledger.getAllByText(/·/u)).toHaveLength(1)
    expect(ledger.getByRole("link", { name: "Minimal" })).toHaveAttribute("href", "/blog/minimal")
  })

  it.each([
    { label: "14 min de lecture", locale: "fr-FR" as const },
    { label: "Час читання: 14 хв", locale: "uk-UA" as const },
  ])("preserves the server reading time when browser word segmentation differs in $locale", async ({ label, locale }) => {
    const post = postSummary({ fields: { readingTimeMinutes: 14, url: `/${locale}/blog/post` }, slug: "post" })
    const browserWords = new Intl.Segmenter(locale, { granularity: "word" }).segment("one")
    const segment = vi.spyOn(Intl.Segmenter.prototype, "segment").mockReturnValue(browserWords)
    await renderBlog({ locale, path: `/${locale}/blog`, posts: [post] })

    expect(screen.getByText(label)).toBeVisible()

    const granularities = segment.mock.contexts
      .filter((context) => context instanceof Intl.Segmenter)
      .map((context) => context.resolvedOptions().granularity)

    expect(granularities).not.toContain("word")
  })
})

describe("the end of a blog post and its metadata", () => {
  it("closes the article with a box that introduces the author and links the author page and profiles", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    const { image, name, profiles } = BLOG_AUTHORS[BLOG_AUTHOR.PIOTR_BOROWIECKI]
    const messages = pagesBlogMessages.authors[BLOG_AUTHOR.PIOTR_BOROWIECKI]
    const author = screen.getByRole("link", { name })

    expect(author).toHaveAttribute("href", `${ROUTES.AUTHORS}/${BLOG_AUTHOR.PIOTR_BOROWIECKI}`)
    expect(author).toHaveAttribute("rel", "author")
    expect(screen.getByText(pagesBlogMessages.author.writtenBy)).toBeVisible()
    expect(screen.getByText(matchedText(messages.role))).toBeVisible()
    expect(screen.getByText(matchedText(messages.bio))).toBeVisible()

    const photo = document.querySelector(`img[src="${image}"]`)

    expect(photo).toHaveAttribute("loading", "lazy")
    expect(photo).toHaveAttribute("srcset", authorPhotoSrcSet(image))
    expect(photo).toHaveAttribute("sizes", "4rem")

    for (const { network, url } of profiles) {
      const profile = screen.getByRole("link", {
        name: formattedText({ message: pagesBlogMessages.author.profiles[network], values: { name } }),
      })

      expect(profile).toHaveAttribute("href", url)
      expect(profile).toHaveAttribute("rel", "me noopener noreferrer")
    }
  })

  it("introduces the author in the page's language and links the author page in it", async () => {
    await renderBlog({ locale: "pl-PL", path: "/pl-PL/blog/guide", post: POLISH_GUIDE })
    const { name } = BLOG_AUTHORS[BLOG_AUTHOR.PIOTR_BOROWIECKI]

    expect(screen.getByRole("link", { name })).toHaveAttribute("href", `/pl-PL${ROUTES.AUTHORS}/${BLOG_AUTHOR.PIOTR_BOROWIECKI}`)
    expect(screen.getByText(matchedText(plPagesBlogMessages.authors[BLOG_AUTHOR.PIOTR_BOROWIECKI].role))).toBeVisible()
    expect(screen.getByRole("link", { name: `${name} na GitHubie` })).toBeVisible()
    expect(screen.queryByRole("heading", { name: plPagesBlogMessages.post.related })).not.toBeInTheDocument()
  })

  it("links the related posts with their dates and reading times", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    const related = within(
      section({ element: screen.getByRole("heading", { level: 2, name: pagesBlogMessages.post.related }), selector: "section" }),
    )

    expect(related.getByRole("link", { name: "Related guide" })).toHaveAttribute("href", "/blog/related")
    expect(related.getByText("9 min read", { exact: false })).toBeVisible()
  })

  it("describes the article to search engines and social networks in the page's language", async () => {
    await renderBlog({ locale: "pl-PL", path: "/pl-PL/blog/guide", post: POLISH_GUIDE })
    const tags = [plPagesBlogMessages.tags[BLOG_TAG.TESTING], plPagesBlogMessages.tags[BLOG_TAG.TOOLING]]
    const structuredData: unknown = JSON.parse(present(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)?.textContent))

    expect([...document.querySelectorAll('meta[property="article:tag"]')].map((meta) => meta.getAttribute("content"))).toStrictEqual(tags)

    const person = `${APP_URL}/pl-PL${ROUTES.AUTHORS}/${BLOG_AUTHOR.PIOTR_BOROWIECKI}#person`

    expect(structuredData).toMatchObject({
      "@graph": [
        { author: { "@id": person }, description: "Article description", inLanguage: "pl-PL", keywords: tags },
        { "@id": person, "@type": "Person", jobTitle: plPagesBlogMessages.authors[BLOG_AUTHOR.PIOTR_BOROWIECKI].role },
        {
          itemListElement: [
            expect.anything(),
            { item: `${APP_URL}/pl-PL/blog`, name: plPagesBlogMessages.metadata.title },
            expect.anything(),
          ],
        },
      ],
    })
  })

  it("links the feed of the blog's language and describes the blog to search engines", async () => {
    await renderBlog({ locale: "pl-PL", path: "/pl-PL/blog", posts: [GUIDE] })

    expect(screen.getByRole("link", { name: plPagesBlogMessages.index.feed })).toHaveAttribute("href", "/pl-PL/blog/rss.xml")

    const structuredData: unknown = JSON.parse(present(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)?.textContent))

    expect(structuredData).toMatchObject({
      "@graph": [
        { "@type": "Blog", blogPost: [{ headline: SHARED_TITLE }], inLanguage: "pl-PL" },
        { "@type": "ItemList" },
        { "@type": "BreadcrumbList", itemListElement: [{ item: `${APP_URL}/pl-PL` }, { item: `${APP_URL}/pl-PL${ROUTES.BLOG.INDEX}` }] },
      ],
    })
  })
})

describe("the author page", () => {
  it("introduces the author with the photo, role, biography and profiles, then lists every post by the author", async () => {
    await renderBlog({ locale: "en-US", path: `${ROUTES.AUTHORS}/${BLOG_AUTHOR.PIOTR_BOROWIECKI}`, posts: [RELATED] })
    const { image, name } = BLOG_AUTHORS[BLOG_AUTHOR.PIOTR_BOROWIECKI]
    const messages = pagesBlogMessages.authors[BLOG_AUTHOR.PIOTR_BOROWIECKI]
    const posts = within(section({ element: screen.getByRole("heading", { level: 2, name: `Posts by ${name}` }), selector: "section" }))

    expect(screen.getByRole("heading", { level: 1, name })).toBeVisible()
    expect(screen.getByText(matchedText(messages.role))).toBeVisible()
    expect(screen.getByText(matchedText(messages.bio))).toBeVisible()

    const photo = screen.getByRole("img", { name })

    expect(photo).toHaveAttribute("fetchpriority", "high")
    expect(photo).toHaveAttribute("loading", "eager")
    expect(photo).toHaveAttribute("src", image)
    expect(photo).toHaveAttribute("srcset", authorPhotoSrcSet(image))
    expect(photo).toHaveAttribute("sizes", "(min-width: 48rem) 9rem, 7rem")
    expect(screen.getByRole("link", { name: `${name} on LinkedIn` })).toHaveAttribute("rel", "me noopener noreferrer")
    expect(posts.getByRole("link", { name: RELATED.title })).toHaveAttribute("href", RELATED.url)
    expect(posts.getByText("1 post")).toBeVisible()
    expect(screen.getByText(pagesBlogMessages.author.disclaimer)).toBeVisible()
    expect(screen.getByRole("link", { name: pagesBlogMessages.post.backToBlog })).toHaveAttribute("href", ROUTES.BLOG.INDEX)
  })

  it("describes the author page as a profile of the author in the page's language", async () => {
    await renderBlog({ locale: "pl-PL", path: `/pl-PL${ROUTES.AUTHORS}/${BLOG_AUTHOR.PIOTR_BOROWIECKI}` })
    const messages = plPagesBlogMessages.authors[BLOG_AUTHOR.PIOTR_BOROWIECKI]
    const page = `${APP_URL}/pl-PL${ROUTES.AUTHORS}/${BLOG_AUTHOR.PIOTR_BOROWIECKI}`
    const structuredData: unknown = JSON.parse(present(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)?.textContent))

    expect(screen.getByText(matchedText(messages.bio))).toBeVisible()
    expect(structuredData).toMatchObject({
      "@graph": [
        { "@type": "ProfilePage", description: messages.bio, inLanguage: "pl-PL", mainEntity: { "@id": `${page}#person` }, url: page },
        { "@id": `${page}#person`, "@type": "Person", jobTitle: messages.role, url: page },
        {
          "@type": "BreadcrumbList",
          itemListElement: [{ position: 1 }, { item: `${APP_URL}/pl-PL${ROUTES.BLOG.INDEX}` }, { item: page, position: 3 }],
        },
      ],
    })
  })
})

const searchParam = ({ index, name, param }: { readonly index: number; readonly name: string; readonly param: string }): string | null =>
  new URL(screen.getAllByRole("link", { name })[index]?.getAttribute("href") ?? "").searchParams.get(param)

describe("sharing a blog post", () => {
  it("shares the canonical URL and title on every network from the header and the end of the article", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    const url = `${APP_URL}/blog/guide`
    const { targets } = pagesBlogMessages.post.share

    expect(screen.getAllByRole("list", { name: pagesBlogMessages.post.share.label })).toHaveLength(2)

    for (const index of [0, 1]) {
      expect([searchParam({ index, name: targets.x, param: "text" }), searchParam({ index, name: targets.x, param: "url" })]).toStrictEqual(
        [SHARED_TITLE, url],
      )
      expect(searchParam({ index, name: targets.linkedin, param: "url" })).toBe(url)
      expect(searchParam({ index, name: targets.bluesky, param: "text" })).toBe(`${SHARED_TITLE} ${url}`)
      expect([
        searchParam({ index, name: targets.hackerNews, param: "u" }),
        searchParam({ index, name: targets.hackerNews, param: "t" }),
      ]).toStrictEqual([url, SHARED_TITLE])
      expect([
        searchParam({ index, name: targets.reddit, param: "url" }),
        searchParam({ index, name: targets.reddit, param: "title" }),
      ]).toStrictEqual([url, SHARED_TITLE])
      expect(screen.getAllByRole("link", { name: targets.email })[index]).toHaveAttribute(
        "href",
        `mailto:?subject=${encodeURIComponent(SHARED_TITLE)}&body=${encodeURIComponent(url)}`,
      )
    }

    for (const name of [targets.x, targets.linkedin, targets.bluesky, targets.hackerNews, targets.reddit]) {
      for (const link of screen.getAllByRole("link", { name })) {
        expect(link).toHaveAttribute("rel", "noopener noreferrer")
        expect(link).toHaveAttribute("target", "_blank")
      }
    }

    expect(screen.getAllByRole("link", { name: targets.email })[0]).not.toHaveAttribute("target")
  })

  it("copies the canonical URL and confirms it beside the button and in an announced notification", async () => {
    const user = userEvent.setup({ delay: null })
    const success = vi.spyOn(toast, "success")
    await renderBlog({ locale: "en-US", path: "/blog/guide" })

    const [copy] = screen.getAllByRole("button", { name: pagesBlogMessages.post.share.copy })
    assert(copy, "Missing copy button")

    await user.click(copy)

    await expect(navigator.clipboard.readText()).resolves.toBe(`${APP_URL}/blog/guide`)
    expect(success).toHaveBeenCalledExactlyOnceWith(pagesBlogMessages.post.share.copied)
    expect(copy).toHaveClass("text-ring")
  })

  it("puts the copy confirmation away after a moment", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    try {
      const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime.bind(vi), delay: null })
      await renderBlog({ locale: "en-US", path: "/blog/guide" })
      const [copy] = screen.getAllByRole("button", { name: pagesBlogMessages.post.share.copy })
      await user.click(present(copy))
      await vi.waitFor(() => {
        expect(copy).toHaveClass("text-ring")
      })
      await act(() => vi.advanceTimersByTimeAsync(2000))

      expect(copy).not.toHaveClass("text-ring")
    } finally {
      vi.useRealTimers()
    }
  })

  it("says so when the browser refuses to copy", async () => {
    const user = userEvent.setup({ delay: null })
    const failure = vi.spyOn(toast, "error")
    vi.spyOn(navigator.clipboard, "writeText").mockRejectedValue(new Error("Clipboard denied"))
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    await user.click(present(screen.getAllByRole("button", { name: pagesBlogMessages.post.share.copy })[0]))
    await waitFor(() => {
      expect(failure).toHaveBeenCalledExactlyOnceWith(pagesBlogMessages.post.share.copyFailed)
    })
  })

  it("keeps the native share button's place but hides it where the browser cannot share", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })
    const buttons = screen.getAllByRole("button", { name: pagesBlogMessages.post.share.native })

    expect(buttons.map((button) => button.closest("li"))).toStrictEqual([...document.querySelectorAll("li.invisible")])
    expect(buttons).toHaveLength(2)
  })

  it.each([
    {
      answer: () => Promise.reject(new DOMException("Share cancelled", "AbortError")),
      copies: 0,
      outcome: "does nothing when the reader cancels",
    },
    {
      answer: () => Promise.reject(new DOMException("Share failed", "DataError")),
      copies: 1,
      outcome: "copies the link when sharing fails",
    },
    { answer: () => Promise.resolve(), copies: 0, outcome: "hands the post to the share sheet" },
  ])("opens the system share sheet where the browser has one and $outcome", async ({ answer, copies }) => {
    const user = userEvent.setup({ delay: null })
    const share = vi.fn<() => Promise<void>>(answer)
    Object.defineProperty(navigator, "share", { configurable: true, value: share })
    const success = vi.spyOn(toast, "success")
    try {
      await renderBlog({ locale: "en-US", path: "/blog/guide" })
      const [native] = await screen.findAllByRole("button", { name: pagesBlogMessages.post.share.native })
      await user.click(present(native))

      expect(share).toHaveBeenCalledExactlyOnceWith({ title: SHARED_TITLE, url: `${APP_URL}/blog/guide` })

      await waitFor(() => {
        expect(success).toHaveBeenCalledTimes(copies)
      })
    } finally {
      Reflect.deleteProperty(navigator, "share")
    }
  })
})

describe("the posts beside a post", () => {
  it("lists every post beside the article, marks the one being read and scrolls it into the list's view", async () => {
    const offsetTop = vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(300)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600)
    const scrollTop = vi.spyOn(Element.prototype, "scrollTop", "set")
    await renderBlog({ locale: "en-US", path: "/blog/guide" })

    const rail = within(screen.getByRole("navigation", { name: pagesBlogMessages.post.rail }))

    expect(rail.getByRole("link", { name: SHARED_TITLE })).toHaveAttribute("aria-current", "page")
    expect(rail.getByRole("link", { name: "Related guide" })).not.toHaveAttribute("aria-current")
    expect(offsetTop).toHaveBeenCalledWith()
    expect(scrollTop).toHaveBeenCalledWith(100)
  })

  it("leaves the list where it is when the post being read is not in it", async () => {
    const scrollTop = vi.spyOn(Element.prototype, "scrollTop", "set")
    await renderBlog({ locale: "en-US", path: "/blog/guide", rail: [{ title: RELATED.title, url: RELATED.url }] })

    expect(screen.getByRole("navigation", { name: pagesBlogMessages.post.rail })).toBeInTheDocument()
    expect(scrollTop).not.toHaveBeenCalled()
  })

  it("ends a post with its related posts and a link to every post", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/guide" })

    expect(screen.getByRole("link", { name: nameMatching("See all 2 posts") })).toHaveAttribute("href", "/blog")
  })
})

const linkTargets = (name: string): ReadonlySet<string | null> =>
  new Set(screen.getAllByRole("link", { name }).map((link) => link.getAttribute("href")))

describe("blog pages", () => {
  it("starts the blog below the fixed site header", async () => {
    await renderBlog({ locale: "en-US", path: ROUTES.BLOG.INDEX })

    expect(screen.getByRole("main")).toHaveClass("pt-header")
  })

  it("renders the empty blog state with its stylesheet", async () => {
    const router = await renderBlog({ locale: "en-US", path: "/blog", posts: [] })

    expect(screen.getByRole("heading", { name: pagesBlogMessages.index.title })).toBeVisible()
    expect(screen.getByText(pagesBlogMessages.index.empty)).toBeVisible()
    expect(router.state.matches.flatMap(({ links }) => links)).toContainEqual(expect.objectContaining({ rel: "stylesheet" }))
  })

  it("lists blog posts in the order the server returned them", async () => {
    await renderBlog({ locale: "en-US", path: "/blog", posts: [...NOTES] })
    const titles = new Set(NOTES.map((note) => note.title))

    expect(
      screen
        .getAllByRole("heading", { level: 3 })
        .map((heading) => heading.textContent)
        .filter((title) => titles.has(title)),
    ).toStrictEqual(["Featured", "Recent", "Older"])
  })

  it("renders an article with its metadata, hero image, structured data and table of contents", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/complete", post: COMPLETE })

    expect(screen.getByRole("heading", { name: "Complete guide" })).toBeVisible()
    expect(screen.getByText("Article content")).toBeVisible()
    expect(screen.getByText("Article summary")).toBeVisible()
    expect(screen.getAllByText(BLOG_AUTHORS[BLOG_AUTHOR.PIOTR_BOROWIECKI].name)).toHaveLength(2)
    expect(document.querySelector('img[src="/article.webp"]')).toHaveAttribute("width", String(BLOG_COVER.WIDTH))
    expect(linkTargets("Introduction")).toStrictEqual(new Set(["#intro"]))
    expect(screen.getAllByRole("link", { name: "Step 1 — Deploy" }).length).toBeGreaterThan(0)
    expect(linkTargets("Ship it today")).toStrictEqual(new Set(["#ship"]))
    expect(document.querySelector('img[src="/article.webp"]')).toHaveAttribute("fetchpriority", "high")
    expect(screen.getByRole("img", { name: "A cover diagram" })).toHaveAttribute("src", "/article.webp")
    expect(screen.getByRole("img", { name: "A cover diagram" })).toHaveAttribute("srcset", COMPLETE.imageSrcSet)
    expect(screen.getByRole("img", { name: "A cover diagram" })).toHaveAttribute("sizes")
    expect(document.querySelector(`script[type="${CONTENT_TYPE.LD_JSON}"]`)).toHaveTextContent("BlogPosting")
  })

  it("renders a minimal article without empty summary, image or tags", async () => {
    await renderBlog({ locale: "en-US", path: "/blog/minimal", post: MINIMAL_ARTICLE })

    expect(screen.getByRole("heading", { name: "Minimal" })).toBeVisible()
    expect(screen.queryByText("Article summary")).not.toBeInTheDocument()
    expect(document.querySelector('img[src=""]')).not.toBeInTheDocument()
  })
})
