import { QueryClient } from "@tanstack/react-query"
import { createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router"
import { cleanup, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { renderWithRouter } from "~/src/platform/testing/lib/render"

import { relatedBlogPosts } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { BlogIndex } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { blogSchema } from "~/src/integrations/fumadocs/fumadocs.schema"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { LOCALE_REWRITE } from "~/src/integrations/use-intl/i18n.utils"

import { noteSummary } from "~/src/routes/__test__/fixtures/blog-notes"

import { BLOG_TAG } from "~/src/data/blog"

import { codeUnitOrder } from "~/src/lib/sort-order"

import { Accordion } from "~/src/presentation/components/shadcn/accordion"

import {
  COMPARISON_GROUP,
  ComparedPosts,
  comparedPostsQuery,
  loadComparedPosts,
} from "~/src/presentation/components/custom/blog/compared-posts"
import { COMPARISON_FAQ_POSTS, ComparisonsFaqItem } from "~/src/presentation/components/custom/blog/comparisons-faq-item"

import faqContent from "~/messages/en-US/pages.landing.faq.content.json"
import { ROUTES } from "~/src/routes"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn() }))
const page = vi.hoisted(() => ({ url: globalThis.location.href }))

vi.mock("virtual:content-indexes", () => ({ loadBlogIndex }))

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  getRequest: () => new Request(page.url),
}))

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  page.url = globalThis.location.href
})

const GERMAN: SupportedLocale = "de-DE"
const NO_PRELOAD_DELAY_MS = 0

interface SplatLoaderContext {
  readonly params: { readonly _splat?: string }
}

const blogPostLoader = vi.fn<(context: SplatLoaderContext) => void>()
const catchAllLoader = vi.fn<(context: SplatLoaderContext) => void>()

const routerIn = (locale: SupportedLocale) => {
  const pathname = localizePathname({ locale, pathname: "/" })
  page.url = new URL(pathname, globalThis.location.origin).href
  const rootRoute = createRootRoute()

  return createRouter({
    defaultPreload: "intent",
    defaultPreloadDelay: NO_PRELOAD_DELAY_MS,
    history: createMemoryHistory({ initialEntries: [pathname] }),
    rewrite: LOCALE_REWRITE,
    routeTree: rootRoute.addChildren([
      createRoute({ getParentRoute: () => rootRoute, loader: blogPostLoader, path: "/blog/$" }),
      createRoute({ getParentRoute: () => rootRoute, loader: catchAllLoader, path: "$" }),
    ]),
  })
}

const expectPostPreloaded = async (slug: string): Promise<void> => {
  await waitFor(() => {
    expect(blogPostLoader.mock.calls.map(([{ params }]) => params._splat)).toStrictEqual([slug])
  })
  expect(catchAllLoader).not.toHaveBeenCalled()
}

const ENGLISH_POSTS = globSync(`content/blog/*.${I18N.DEFAULT_LOCALE}.mdx`).map((file) => ({
  data: blogSchema.parse(frontmatter(readFileSync(file, "utf8")).data),
  slug: basename(file, `.${I18N.DEFAULT_LOCALE}.mdx`),
}))

const COMPARISON_SLUGS = ENGLISH_POSTS.filter(({ data }) => data.published && data.tags?.includes(BLOG_TAG.COMPARISON) === true)
  .map(({ slug }) => slug)
  .toSorted(codeUnitOrder)

const englishIndex = (): BlogIndex =>
  ENGLISH_POSTS.filter(({ data }) => data.published)
    .map(({ data, slug }) => ({
      author: data.author,
      date: String(data.date),
      description: data.description,
      image: data.image,
      imageAlt: data.imageAlt,
      metaDescription: data.metaDescription,
      metaTitle: data.metaTitle,
      path: `${slug}.${I18N.DEFAULT_LOCALE}.mdx`,
      readingTimeMinutes: 1,
      summary: data.excerpt ?? data.description,
      tags: data.tags ?? [],
      title: data.title,
      toc: [],
      updated: undefined,
      url: `${ROUTES.BLOG.INDEX}/${slug}`,
    }))
    .toSorted((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())

describe("compared posts on the landing page", () => {
  it("lists every comparison post under its group, by its search title, in the page's locale", async () => {
    loadBlogIndex.mockResolvedValue([
      {
        ...noteSummary({ slug: "shipfast", title: "ShipFast alternative for founders" }),
        metaTitle: "ShipFast Alternative",
        tags: [BLOG_TAG.COMPARISON, BLOG_TAG.BOILERPLATE],
      },
      {
        ...noteSummary({ slug: "vercel", title: "Vercel vs Cloudflare" }),
        metaTitle: undefined,
        tags: [BLOG_TAG.COMPARISON, BLOG_TAG.STACK],
      },
      { ...noteSummary({ slug: "guardrails", title: "Guardrails" }), metaTitle: undefined, tags: [BLOG_TAG.AI_AGENTS] },
    ])

    await expect(loadComparedPosts(I18N.DEFAULT_LOCALE)).resolves.toStrictEqual([
      { group: COMPARISON_GROUP.KITS, title: "ShipFast Alternative", url: "/blog/shipfast" },
      { group: COMPARISON_GROUP.STACK, title: "Vercel vs Cloudflare", url: "/blog/vercel" },
    ])
    expect(loadBlogIndex).toHaveBeenCalledWith(I18N.DEFAULT_LOCALE)
  })

  it("links each post by its own route in another locale, so hovering it preloads the post", async () => {
    loadBlogIndex.mockResolvedValue([
      {
        ...noteSummary({ slug: "vercel", title: "Vercel vs Cloudflare" }),
        metaTitle: undefined,
        tags: [BLOG_TAG.COMPARISON, BLOG_TAG.STACK],
      },
    ])
    const router = routerIn(GERMAN)
    const queryClient = new QueryClient()
    await queryClient.query(comparedPostsQuery(GERMAN))
    renderWithRouter({
      queryClient,
      router,
      ui: (
        <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone="UTC">
          <ComparedPosts />
        </IntlProvider>
      ),
    })

    const link = screen.getByRole("link", { name: "Vercel vs Cloudflare" })
    expect(link).toHaveAttribute("href", localizePathname({ locale: GERMAN, pathname: `${ROUTES.BLOG.INDEX}/vercel` }))
    await userEvent.hover(link)

    await expectPostPreloaded("vercel")
  })
})

describe("the comparisons question of the landing page's FAQ", () => {
  it("answers with a link to every comparison post", async () => {
    renderWithRouter({
      ui: (
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone="UTC">
          <Accordion defaultExpandedKeys={["compare"]}>
            <ComparisonsFaqItem />
          </Accordion>
        </IntlProvider>
      ),
    })

    const question = await screen.findByRole("button", { name: faqContent.items.compare.question })
    const answer = within(question.closest("[data-slot=accordion-item]") ?? document.body)

    expect(answer.getByRole("link", { name: "the ShipFast alternative" })).toHaveAttribute(
      "href",
      `${ROUTES.BLOG.INDEX}/${COMPARISON_FAQ_POSTS.shipfast}`,
    )
    expect(
      answer
        .getAllByRole("link")
        .map((link) => link.getAttribute("href") ?? "")
        .toSorted(codeUnitOrder),
    ).toStrictEqual(COMPARISON_SLUGS.map((slug) => `${ROUTES.BLOG.INDEX}/${slug}`))
  })

  it("links each post by its own route in another locale, so hovering it preloads the post", async () => {
    renderWithRouter({
      router: routerIn(GERMAN),
      ui: (
        <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone="UTC">
          <Accordion defaultExpandedKeys={["compare"]}>
            <ComparisonsFaqItem />
          </Accordion>
        </IntlProvider>
      ),
    })

    const link = screen.getAllByRole("link").find((anchor) => anchor.getAttribute("href")?.endsWith(COMPARISON_FAQ_POSTS.shipfast) === true)
    expect(link).toHaveAttribute(
      "href",
      localizePathname({ locale: GERMAN, pathname: `${ROUTES.BLOG.INDEX}/${COMPARISON_FAQ_POSTS.shipfast}` }),
    )
    await userEvent.hover(link ?? document.body)

    await expectPostPreloaded(COMPARISON_FAQ_POSTS.shipfast)
  })
})

describe("links to the comparison posts", () => {
  it("names every published comparison post in the FAQ, and each one exists in every locale", () => {
    expect(Object.values(COMPARISON_FAQ_POSTS).toSorted(codeUnitOrder)).toStrictEqual(COMPARISON_SLUGS)
    expect(
      COMPARISON_SLUGS.flatMap((slug) => I18N.SUPPORTED_LOCALES.map((locale) => `content/blog/${slug}.${locale}.mdx`)).filter(
        (file) => !existsSync(file),
      ),
    ).toStrictEqual([])
  })

  it("links every comparison post from the docs overview", () => {
    const overview = readFileSync(`content/docs/index.${I18N.DEFAULT_LOCALE}.mdx`, "utf8")

    expect(COMPARISON_SLUGS.filter((slug) => !overview.includes(`](${ROUTES.BLOG.INDEX}/${slug})`))).toStrictEqual([])
  })

  it("shows every comparison post among the related posts of another post", () => {
    const posts = englishIndex()
    const related = new Set(posts.flatMap((post) => relatedBlogPosts({ locale: I18N.DEFAULT_LOCALE, post, posts }).map(({ url }) => url)))

    expect(COMPARISON_SLUGS.filter((slug) => !related.has(`${ROUTES.BLOG.INDEX}/${slug}`))).toStrictEqual([])
  })
})
