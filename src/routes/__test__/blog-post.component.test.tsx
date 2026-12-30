import { screen, within } from "@testing-library/react"
import type { loadBlogIndex } from "virtual:content-indexes"
import { describe, expect, it, vi } from "vite-plus/test"

import {
  formattedText,
  getNavigationLabel,
  matchedText,
  nameMatching,
  testTranslator,
} from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"

import { BLOG } from "~/src/modules/_core/constants/blog"
import { CLI } from "~/src/modules/_core/constants/cli"
import { REPOSITORY_FACTS } from "~/src/modules/_core/constants/repository-facts"
import { SEO } from "~/src/modules/_core/constants/seo"
import { SITE_NAVIGATION } from "~/src/modules/_core/constants/site-navigation"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"
import { renderBlog, rowsOf, sectionTitled } from "~/src/routes/__test__/fixtures/blog"

import { authorPhotoSrcSet } from "~/src/lib/blog/author-photo"
import { authorNode } from "~/src/lib/blog/blog-seo"
import { getHeaderHref } from "~/src/lib/testing/lib/navigation"
import { structuredData } from "~/src/lib/testing/lib/structured-data"

import messages from "~/messages/en-US/pages.blog.json"
import plNavigationMessages from "~/messages/pl-PL/components.custom.navigation.json"
import plContentNavigationMessages from "~/messages/pl-PL/navigation.content.json"
import plMessages from "~/messages/pl-PL/pages.blog.json"
import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex: vi.fn<typeof loadBlogIndex>() }))

const AUTHOR = BLOG.AUTHORS[BLOG.AUTHOR.PIOTR_BOROWIECKI]

const AUTHOR_PATH = `${ROUTES.AUTHORS.BASE}/${BLOG.AUTHOR.PIOTR_BOROWIECKI}`

const GUIDE = indexedPost({
  description: "Article description",
  path: "post.mdx",
  slug: "guide",
  tags: [BLOG.TAG.TESTING, BLOG.TAG.TOOLING],
  title: "Complete guide",
  toc: [
    { depth: 2, title: "Introduction", url: "#intro" },
    { depth: 3, title: "Step 1 — Deploy", url: "#deploy" },
  ],
})

const RELATED = indexedPost({ date: "2026-08-15", readingTimeMinutes: 9, slug: "related", title: "Related guide" })

const metaTimes = () =>
  [...document.querySelectorAll("article time")]
    .filter((time) => !time.closest("section"))
    .map((time) => ({ dateTime: time.getAttribute("datetime"), label: time.parentElement?.textContent }))

describe("a blog post", () => {
  it("shows its title, summary, author, tags, cover and text", async () => {
    const cover = {
      image: "/article.webp",
      imageAlt: "A cover diagram",
      imageSrcSet: "/_build/article-640-1a2b3c4d.webp 640w, /_build/article-1584-5e6f7a8b.webp 1584w",
    }
    await renderBlog({ path: GUIDE.url, posts: [{ ...GUIDE, ...cover }] })
    const image = screen.getByRole("img", { name: cover.imageAlt })

    expect(screen.getByRole("heading", { level: 1, name: GUIDE.title })).toBeVisible()
    await expect(screen.findByText("Compiled MDX body")).resolves.toBeVisible()
    expect(screen.getByText("guide summary")).toBeVisible()
    expect(screen.getAllByText(AUTHOR.name)).toHaveLength(2)
    expect(screen.getByText("5 min read")).toBeVisible()
    expect(screen.getByText(`${messages.tags[BLOG.TAG.TESTING]}, ${messages.tags[BLOG.TAG.TOOLING]}`)).toBeVisible()
    expect(image).toHaveAttribute("fetchpriority", "high")
    expect(image).toHaveAttribute("height", String(BLOG.COVER.HEIGHT))
    expect(image).toHaveAttribute("sizes")
    expect(image).toHaveAttribute("src", cover.image)
    expect(image).toHaveAttribute("srcset", cover.imageSrcSet)
    expect(image).toHaveAttribute("width", String(BLOG.COVER.WIDTH))
  })

  it("shows no summary, cover or tags when it has none", async () => {
    await renderBlog({ path: GUIDE.url, posts: [{ ...GUIDE, summary: undefined, tags: [] }] })

    expect(screen.getByRole("heading", { level: 1, name: GUIDE.title })).toBeVisible()
    expect(screen.queryByText("guide summary")).toBeNull()
    expect(screen.queryByRole("img", { name: "" })).toBeNull()
    expect(document.querySelector('article img:not([aria-hidden="true"])')).toBeNull()
    expect(document.querySelector('meta[property="article:tag"]')).toBeNull()
  })

  it("links the entries of its table of contents beside and above the text, and distinguishes nested headings", async () => {
    await renderBlog({ path: GUIDE.url, posts: [GUIDE] })
    const contents = within(screen.getByRole("navigation", { name: messages.post.contents }))

    expect(contents.getByRole("link", { name: "Introduction" })).toHaveAttribute("href", "#intro")
    expect(contents.getByRole("link", { name: "Introduction" })).toHaveClass("pl-4")
    expect(contents.getByRole("link", { name: "Step 1 — Deploy" })).toHaveClass("pl-7")
    expect(screen.getAllByRole("link", { name: "Step 1 — Deploy" }).map((link) => link.getAttribute("href"))).toStrictEqual([
      "#deploy",
      "#deploy",
    ])
  })

  it("keeps the blog current in the navigation and speaks the page's language", async () => {
    await renderBlog({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: GUIDE.url, posts: [GUIDE] })
    const navigation = within(screen.getByRole("navigation", { name: plNavigationMessages.ariaLabel }))
    const pageLabel = getNavigationLabel(I18N.SUPPORTED_LOCALE.PL_PL)
    const headerHref = getHeaderHref(I18N.SUPPORTED_LOCALE.PL_PL)
    const t = testTranslator({ locale: I18N.SUPPORTED_LOCALE.PL_PL, namespace: NAMESPACES.PAGES.BLOG })
    const callToAction = t("post.cta.body", { ...REPOSITORY_FACTS, ...CLI.GENERATION_VALUES })

    expect(navigation.getByRole("link", { current: "page" })).toHaveAccessibleName(plContentNavigationMessages.header.blog)

    for (const entry of SITE_NAVIGATION.HEADER) {
      expect(navigation.getByRole("link", { name: pageLabel(entry) })).toHaveAttribute("href", headerHref(entry))
    }

    expect(navigation.getByRole("link", { name: plNavigationMessages.getStarted })).toHaveAttribute("href", "/pl-PL#pricing")
    expect(screen.getByText(`${plMessages.tags[BLOG.TAG.TESTING]}, ${plMessages.tags[BLOG.TAG.TOOLING]}`)).toBeVisible()
    expect(screen.getByText(plMessages.post.contents, { selector: "summary" })).toBeVisible()
    expect(screen.getByText(matchedText(callToAction))).toBeVisible()
    expect(screen.getByRole("link", { name: plMessages.post.cta.primary })).toHaveAttribute("href", "/pl-PL#pricing")
    expect(screen.getByRole("link", { name: plMessages.post.cta.secondary })).toHaveAttribute("href", "/pl-PL/docs")
  })
})

describe("the dates of a blog post", () => {
  it.each([
    { change: "was never updated", updated: undefined },
    { change: "was updated on the day it was published", updated: GUIDE.date },
  ])("are its publication alone when it $change", async ({ updated }) => {
    await renderBlog({ path: GUIDE.url, posts: [{ ...GUIDE, updated }] })

    expect(metaTimes()).toStrictEqual([{ dateTime: "2026-09-01", label: "Published September 1, 2026" }])
  })

  it.each([
    { locale: I18N.SUPPORTED_LOCALE.EN_US, published: "Published September 1, 2026", updated: "Updated November 17, 2026" },
    { locale: I18N.SUPPORTED_LOCALE.PL_PL, published: "Opublikowano 1 września 2026", updated: "Zaktualizowano 17 listopada 2026" },
  ])("are its publication and its update, each in its own time element, in $locale", async ({ locale, published, updated }) => {
    await renderBlog({ locale, path: GUIDE.url, posts: [{ ...GUIDE, updated: "2026-11-17" }] })

    expect(metaTimes()).toStrictEqual([
      { dateTime: "2026-09-01", label: published },
      { dateTime: "2026-11-17", label: updated },
    ])
  })
})

describe("the end of a blog post", () => {
  it("introduces the author and links the author page and profiles", async () => {
    await renderBlog({ path: GUIDE.url, posts: [GUIDE] })
    const { bio, role } = messages.authors[BLOG.AUTHOR.PIOTR_BOROWIECKI]
    const author = screen.getByRole("link", { name: AUTHOR.name })
    const photo = document.querySelector(`img[src="${AUTHOR.image}"]`)

    expect(author).toHaveAttribute("href", AUTHOR_PATH)
    expect(author).toHaveAttribute("rel", "author")
    expect(screen.getByText(messages.author.writtenBy)).toBeVisible()
    expect(screen.getByText(matchedText(role))).toBeVisible()
    expect(screen.getByText(matchedText(bio))).toBeVisible()
    expect(photo).toHaveAttribute("loading", "lazy")
    expect(photo).toHaveAttribute("srcset", authorPhotoSrcSet(AUTHOR.image))
    expect(photo).toHaveAttribute("sizes", "4rem")

    for (const { network, url } of AUTHOR.profiles) {
      const profile = screen.getByRole("link", {
        name: formattedText({ message: messages.author.profiles[network], values: { name: AUTHOR.name } }),
      })

      expect(profile).toHaveAttribute("href", url)
      expect(profile).toHaveAttribute("rel", "me noopener noreferrer")
    }
  })

  it("introduces the author in the page's language and leaves out related posts when the blog has no other", async () => {
    await renderBlog({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: GUIDE.url, posts: [GUIDE] })

    expect(screen.getByRole("link", { name: AUTHOR.name })).toHaveAttribute("href", `/pl-PL${AUTHOR_PATH}`)
    expect(screen.getByText(matchedText(plMessages.authors[BLOG.AUTHOR.PIOTR_BOROWIECKI].role))).toBeVisible()
    expect(screen.getByRole("link", { name: `${AUTHOR.name} na GitHubie` })).toBeVisible()
    expect(screen.queryByRole("heading", { name: plMessages.post.related })).toBeNull()
  })

  it("links the posts that share its tags first, with their dates and reading times, then every post", async () => {
    const shared = indexedPost({ date: "2026-08-01", slug: "shared", tags: [BLOG.TAG.TESTING] })
    await renderBlog({ path: GUIDE.url, posts: [GUIDE, RELATED, shared] })
    const related = sectionTitled(messages.post.related)

    expect(rowsOf(messages.post.related)).toStrictEqual(["shared", "Related guide"])
    expect(related.getByRole("link", { name: "Related guide" })).toHaveAttribute("href", "/blog/related")
    expect(related.getByText("Aug 15, 2026")).toBeVisible()
    expect(related.getByText("9 min read", { exact: false })).toBeVisible()
    expect(related.getByRole("link", { name: nameMatching("See all 3 posts") })).toHaveAttribute("href", ROUTES.BLOG.INDEX)
  })
})

describe("the posts beside a blog post", () => {
  it("are every post, with the one being read marked and scrolled into the list's view", async () => {
    vi.spyOn(HTMLElement.prototype, "offsetTop", "get").mockReturnValue(300)
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(600)
    const scrollTop = vi.spyOn(Element.prototype, "scrollTop", "set")
    await renderBlog({ path: GUIDE.url, posts: [GUIDE, RELATED] })
    const rail = within(screen.getByRole("navigation", { name: messages.post.rail }))

    expect(rail.getByRole("link", { name: GUIDE.title })).toHaveAttribute("aria-current", "page")
    expect(rail.getByRole("link", { name: RELATED.title })).not.toHaveAttribute("aria-current")
    expect(scrollTop).toHaveBeenCalledWith(100)
  })

  it("stay where they are on the index, where no post is being read", async () => {
    const scrollTop = vi.spyOn(Element.prototype, "scrollTop", "set")
    await renderBlog({ posts: [GUIDE, RELATED] })

    expect(screen.getByRole("navigation", { name: messages.post.rail })).toBeInTheDocument()
    expect(scrollTop).not.toHaveBeenCalled()
  })
})

describe("the structured data of a blog post", () => {
  it("describes the article to search engines and social networks in the page's language", async () => {
    await renderBlog({ locale: I18N.SUPPORTED_LOCALE.PL_PL, path: GUIDE.url, posts: [{ ...GUIDE, updated: "2026-11-17" }] })
    const tags = [plMessages.tags[BLOG.TAG.TESTING], plMessages.tags[BLOG.TAG.TOOLING]]
    const person = authorNode({
      author: { ...AUTHOR, ...plMessages.authors[BLOG.AUTHOR.PIOTR_BOROWIECKI], id: BLOG.AUTHOR.PIOTR_BOROWIECKI },
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
    })
    const url = `${APP_URL}/pl-PL/blog/guide`

    expect([...document.querySelectorAll('meta[property="article:tag"]')].map((meta) => meta.getAttribute("content"))).toStrictEqual(tags)
    expect(structuredData()).toStrictEqual({
      "@context": SEO.SCHEMA.CONTEXT,
      "@graph": [
        {
          "@type": "BlogPosting",
          author: { "@id": person["@id"], "@type": "Person", name: person.name, url: person.url },
          dateModified: "2026-11-17T00:00:00.000Z",
          datePublished: "2026-09-01T00:00:00.000Z",
          description: "Article description",
          headline: GUIDE.title,
          inLanguage: I18N.SUPPORTED_LOCALE.PL_PL,
          keywords: tags,
          mainEntityOfPage: { "@id": url, "@type": "WebPage" },
          publisher: SEO.ORGANIZATION,
          url,
        },
        person,
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", item: `${APP_URL}/pl-PL`, name: APP_NAME, position: 1 },
            { "@type": "ListItem", item: `${APP_URL}/pl-PL/blog`, name: plMessages.name, position: 2 },
            { "@type": "ListItem", item: url, name: GUIDE.title, position: 3 },
          ],
        },
      ],
    })
  })

  it("describes the cover, and falls back to the summary and the publication date", async () => {
    await renderBlog({ path: GUIDE.url, posts: [{ ...GUIDE, description: undefined, image: "/article.webp" }] })

    expect(structuredData()).toMatchObject({
      "@graph": [
        {
          dateModified: "2026-09-01T00:00:00.000Z",
          datePublished: "2026-09-01T00:00:00.000Z",
          description: "guide summary",
          image: { "@type": "ImageObject", height: BLOG.COVER.HEIGHT, url: `${APP_URL}/article.webp`, width: BLOG.COVER.WIDTH },
        },
        {},
        {},
      ],
    })
  })

  it("leaves out the description, the image and the keywords an article does not have", async () => {
    await renderBlog({ path: GUIDE.url, posts: [{ ...GUIDE, description: undefined, summary: undefined, tags: [] }] })

    expect(structuredData()).toHaveProperty(["@graph", 0, "headline"], GUIDE.title)
    expect(structuredData()).not.toHaveProperty(["@graph", 0, "description"])
    expect(structuredData()).not.toHaveProperty(["@graph", 0, "image"])
    expect(structuredData()).not.toHaveProperty(["@graph", 0, "keywords"])
  })
})
