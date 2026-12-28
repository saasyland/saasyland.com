import { QueryClient } from "@tanstack/react-query"
import { createMemoryHistory, createRootRoute, createRoute, createRouter } from "@tanstack/react-router"
import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { frontmatter } from "fumadocs-core/content/md/frontmatter"
import { existsSync, globSync, readFileSync } from "node:fs"
import { basename } from "node:path"
import { IntlProvider } from "use-intl"
import { afterEach, describe, expect, it, vi } from "vite-plus/test"

import { relatedBlogPosts } from "~/src/integrations/fumadocs/fumadocs.blog"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { fumadocsZodSchemas } from "~/src/integrations/fumadocs/fumadocs.zod"
import { getTestMessages } from "~/src/integrations/use-intl/__test__/fixtures/messages"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { localeRewrite } from "~/src/integrations/use-intl/i18n.locale"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { BLOG } from "~/src/modules/_core/constants/blog"

import { indexedPost } from "~/src/routes/__test__/data/blog-notes"

import { comparedPostsQuery } from "~/src/lib/blog/compared-posts"
import { codeUnitOrder } from "~/src/lib/collections/sort-order"
import { present } from "~/src/lib/testing/lib/present"
import { renderWithRouter } from "~/src/lib/testing/render/render"

import { Accordion } from "~/src/presentation/components/shadcn/accordion"

import { ComparedPosts } from "~/src/presentation/components/custom/blog/compared-posts"
import { ComparisonsFaqItem } from "~/src/presentation/components/custom/blog/comparisons-faq-item"

import faqContent from "~/messages/en-US/pages.landing.faq.content.json"
import { ROUTES } from "~/src/routes"

const { loadBlogIndex } = vi.hoisted(() => ({ loadBlogIndex: vi.fn<(locale: I18n["locale"]) => Promise<Fumadocs["blogIndex"]>>() }))
const page = vi.hoisted(() => ({ url: globalThis.location.href }))

vi.mock(import("virtual:content-indexes"), () => ({ loadBlogIndex }))

vi.mock(import("@tanstack/react-start/server"), async (importOriginal) => ({
  ...(await importOriginal()),
  getRequest: () => new Request(page.url),
}))

afterEach(() => {
  page.url = globalThis.location.href
})

const GERMAN: I18n["locale"] = I18N.SUPPORTED_LOCALE.DE_DE
const NO_PRELOAD_DELAY_MS = 0

interface SplatLoaderContext {
  readonly params: { readonly _splat?: string }
}

const blogPostLoader = vi.fn<(context: SplatLoaderContext) => void>()
const catchAllLoader = vi.fn<(context: SplatLoaderContext) => void>()

const routerIn = (locale: I18n["locale"]) => {
  const pathname = localizePathname({ locale, pathname: "/" })
  page.url = new URL(pathname, globalThis.location.origin).href
  const rootRoute = createRootRoute()

  return createRouter({
    defaultPreload: "intent",
    defaultPreloadDelay: NO_PRELOAD_DELAY_MS,
    history: createMemoryHistory({ initialEntries: [pathname] }),
    rewrite: localeRewrite,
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
  data: fumadocsZodSchemas.blog.parse(frontmatter(readFileSync(file, "utf8")).data),
  slug: basename(file, `.${I18N.DEFAULT_LOCALE}.mdx`),
}))

const COMPARISON_SLUGS = ENGLISH_POSTS.filter(({ data }) => data.published && data.tags.includes(BLOG.TAG.COMPARISON))
  .map(({ slug }) => slug)
  .toSorted(codeUnitOrder)

const englishIndex = (): Fumadocs["blogIndex"] =>
  ENGLISH_POSTS.filter(({ data }) => data.published)
    .map(({ data, slug }) => ({
      author: data.author,
      date: String(data.date),
      description: data.description,
      image: data.image,
      imageAlt: data.imageAlt,
      imageSrcSet: "",
      metaDescription: data.metaDescription,
      metaTitle: data.metaTitle,
      path: `${slug}.${I18N.DEFAULT_LOCALE}.mdx`,
      readingTimeMinutes: 1,
      summary: data.excerpt ?? data.description,
      tags: data.tags,
      title: data.title,
      toc: [],
      updated: undefined,
      url: `${ROUTES.BLOG.INDEX}/${slug}`,
    }))
    .toSorted((first, second) => new Date(second.date).getTime() - new Date(first.date).getTime())

describe("compared posts on the landing page", () => {
  it("links each post by its own route in another locale, so hovering it preloads the post", async () => {
    loadBlogIndex.mockResolvedValue([
      indexedPost({ slug: "vercel", tags: [BLOG.TAG.COMPARISON, BLOG.TAG.STACK], title: "Vercel vs Cloudflare" }),
    ])
    const router = routerIn(GERMAN)
    const queryClient = new QueryClient()
    await queryClient.query(comparedPostsQuery(GERMAN))
    renderWithRouter({
      queryClient,
      router,
      ui: (
        <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone={I18N.DEFAULT_TIMEZONE}>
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
        <IntlProvider locale={I18N.DEFAULT_LOCALE} messages={getTestMessages(I18N.DEFAULT_LOCALE)} timeZone={I18N.DEFAULT_TIMEZONE}>
          <Accordion defaultExpandedKeys={["compare"]}>
            <ComparisonsFaqItem />
          </Accordion>
        </IntlProvider>
      ),
    })

    const question = await screen.findByRole("button", { name: faqContent.items.compare.question })
    const answer = within(present(question.closest("[data-slot=accordion-item]")))

    expect(answer.getByRole("link", { name: "the ShipFast alternative" })).toHaveAttribute(
      "href",
      `${ROUTES.BLOG.INDEX}/${BLOG.COMPARISON_FAQ_POSTS.shipfast}`,
    )
    expect(
      answer
        .getAllByRole("link")
        .map((link) => present(link.getAttribute("href")))
        .toSorted(codeUnitOrder),
    ).toStrictEqual(COMPARISON_SLUGS.map((slug) => `${ROUTES.BLOG.INDEX}/${slug}`))
  })

  it("links each post by its own route in another locale, so hovering it preloads the post", async () => {
    renderWithRouter({
      router: routerIn(GERMAN),
      ui: (
        <IntlProvider locale={GERMAN} messages={getTestMessages(GERMAN)} timeZone={I18N.DEFAULT_TIMEZONE}>
          <Accordion defaultExpandedKeys={["compare"]}>
            <ComparisonsFaqItem />
          </Accordion>
        </IntlProvider>
      ),
    })

    const link = screen
      .getAllByRole("link")
      .find((anchor) => anchor.getAttribute("href")?.endsWith(BLOG.COMPARISON_FAQ_POSTS.shipfast) === true)

    expect(link).toHaveAttribute(
      "href",
      localizePathname({ locale: GERMAN, pathname: `${ROUTES.BLOG.INDEX}/${BLOG.COMPARISON_FAQ_POSTS.shipfast}` }),
    )

    await userEvent.hover(present(link))

    await expectPostPreloaded(BLOG.COMPARISON_FAQ_POSTS.shipfast)
  })
})

describe("links to the comparison posts", () => {
  it("names every published comparison post in the FAQ, and each one exists in every locale", () => {
    expect(Object.values(BLOG.COMPARISON_FAQ_POSTS).toSorted(codeUnitOrder)).toStrictEqual(COMPARISON_SLUGS)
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
