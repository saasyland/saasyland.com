import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { ENVIRONMENT } from "~/src/modules/_core/constants/environment"
import { SEO } from "~/src/modules/_core/constants/seo"
import type { Seo } from "~/src/modules/_core/types/seo"

import {
  buildPageHead,
  buildTitle,
  documentRobots,
  fittingTitle,
  followAttributes,
  isNoindexRoute,
  sharedSnippetProblems,
  snippetColumns,
  snippetLengthProblems,
  socialImagePath,
  untranslatedSnippetProblems,
} from "~/src/lib/seo/seo"

import { APP_GITHUB_OWNER_URL, APP_INSTAGRAM_URL, APP_NAME, APP_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const ORGANIZATION = {
  "@id": `${APP_URL}/#organization`,
  "@type": "Organization",
  email: CONTACT_EMAIL,
  logo: {
    "@type": "ImageObject",
    height: SEO.ORGANIZATION_LOGO.SIZE,
    url: `${APP_URL}/images/logo.png`,
    width: SEO.ORGANIZATION_LOGO.SIZE,
  },
  name: APP_NAME,
  sameAs: [APP_GITHUB_OWNER_URL, APP_INSTAGRAM_URL],
  url: APP_URL,
}

describe("page sequences", () => {
  it("links the previous and next pages of a sequence in the page's language", () => {
    const { links } = buildPageHead({
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      pathname: "/blog/page/2",
      sequence: { next: "/blog/page/3", previous: ROUTES.BLOG.INDEX },
    })

    expect(links).toContainEqual({ href: `${APP_URL}/pl-PL/blog`, rel: "prev" })
    expect(links).toContainEqual({ href: `${APP_URL}/pl-PL/blog/page/3`, rel: "next" })
    expect(links).toContainEqual({ href: `${APP_URL}/pl-PL/blog/page/2`, rel: "canonical" })
  })

  it("links no neighbour a page does not have", () => {
    const { links } = buildPageHead({ pathname: ROUTES.BLOG.INDEX })

    expect(links.filter(({ rel }) => ["next", "prev"].includes(rel))).toStrictEqual([])
  })
})

describe("the structured data of the organisation", () => {
  it("describes the organisation with its logo and its profiles on other sites, and the website it publishes", () => {
    expect(SEO.SITE_STRUCTURED_DATA).toStrictEqual({
      "@context": "https://schema.org",
      "@graph": [
        ORGANIZATION,
        { "@id": `${APP_URL}/#website`, "@type": "WebSite", name: APP_NAME, publisher: { "@id": ORGANIZATION["@id"] }, url: `${APP_URL}/` },
      ],
    })
  })
})

describe("pages kept out of search results", () => {
  it.each([
    ROUTES.AUTH.SIGN_IN,
    "/pt-BR/auth/sign-in",
    ROUTES.AUTH.SIGN_UP,
    `${ROUTES.APP.LICENSE}?tier=core`,
    "/de-DE/app",
    ROUTES.ADMIN.USERS.ALL,
    ROUTES.NEWSLETTER.CONFIRM,
  ])("keeps %s out of the index in production and marks links to it nofollow", (href) => {
    expect(isNoindexRoute(href)).toBe(true)
    expect(documentRobots({ mode: ENVIRONMENT.NAME.PRODUCTION, pathnames: [ROUTES.HOME, href] })).toBe(SEO.ROBOTS.NOINDEX)
    expect(followAttributes(href)).toStrictEqual({ rel: SEO.NOFOLLOW })
  })

  it.each([
    ROUTES.HOME,
    "/pt-BR",
    ROUTES.DOCS.INDEX,
    ROUTES.COURSES.INDEX,
    ROUTES.AUTHORS.BASE,
    "/application",
    "/authors/piotr-borowiecki",
    "/de-DE/docs/cli",
  ])("lets %s be indexed with full previews and followed", (href) => {
    expect(isNoindexRoute(href)).toBe(false)
    expect(documentRobots({ mode: ENVIRONMENT.NAME.PRODUCTION, pathnames: [ROUTES.HOME, href] })).toBe(SEO.ROBOTS.FULL_PREVIEWS)
    expect(followAttributes(href)).toStrictEqual({})
  })

  it("keeps every page of a build for another mode out of search results", () => {
    expect(documentRobots({ mode: ENVIRONMENT.NAME.PREVIEW, pathnames: [ROUTES.HOME] })).toBe(SEO.ROBOTS.NOINDEX_NOFOLLOW)
  })

  it.each([ROUTES.PREVIEW.LANDING, `/pl-PL${ROUTES.PREVIEW.LANDING}`])(
    "keeps %s out of search results and its links unfollowed in production",
    (pathname) => {
      expect(documentRobots({ mode: ENVIRONMENT.NAME.PRODUCTION, pathnames: [ROUTES.HOME, pathname] })).toBe(SEO.ROBOTS.NOINDEX_NOFOLLOW)
    },
  )
})

describe("the locales of a page", () => {
  it("leaves og:locale:alternate to the root document, because route heads keep only one tag per property", () => {
    const { meta } = buildPageHead({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname: ROUTES.BLOG.INDEX })

    expect(meta).toContainEqual({ content: "pl_PL", property: "og:locale" })
    expect(meta).not.toContainEqual(expect.objectContaining({ property: "og:locale:alternate" }))
  })
})

describe("article times", () => {
  it("names when a post was published and last modified", () => {
    const { meta } = buildPageHead({
      dates: { date: "2026-08-15", updated: "2026-11-17" },
      pathname: "/blog/a-post",
      type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
    })

    expect(meta).toStrictEqual(
      expect.arrayContaining([
        { content: "2026-08-15T00:00:00.000Z", property: "article:published_time" },
        { content: "2026-11-17T00:00:00.000Z", property: "article:modified_time" },
      ]),
    )
  })

  it("dates the last modification at the publication when the post was never updated", () => {
    const { meta } = buildPageHead({ dates: { date: "2026-08-15" }, pathname: "/blog/a-post", type: SEO.OPEN_GRAPH_TYPE.ARTICLE })

    expect(meta).toContainEqual({ content: "2026-08-15T00:00:00.000Z", property: "article:modified_time" })
  })

  it("leaves both out of a page without dates", () => {
    const { meta } = buildPageHead({ pathname: ROUTES.DOCS.INDEX, type: SEO.OPEN_GRAPH_TYPE.ARTICLE })

    expect(meta).not.toContainEqual(expect.objectContaining({ property: "article:published_time" }))
    expect(meta).not.toContainEqual(expect.objectContaining({ property: "article:modified_time" }))
  })
})

const imageUrl = (path: string): string => `${APP_URL}/images/og${path}.${SEO.SOCIAL_IMAGE.FORMAT}`

describe("social preview", () => {
  it("gives a prerendered page its own card, described in the page's locale", () => {
    const { meta } = buildPageHead({
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      pathname: "/docs/conventions",
      section: "Konventionen",
      title: "Dateien",
      type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
    })

    expect(meta).toStrictEqual(
      expect.arrayContaining([
        { content: APP_NAME, property: "og:site_name" },
        { content: "Dateien", property: "og:title" },
        { content: "Konventionen", property: "article:section" },
        { content: imageUrl("/de-DE/docs/conventions"), property: "og:image" },
        { content: SEO.SOCIAL_IMAGE.TYPE, property: "og:image:type" },
        { content: String(SEO.SOCIAL_IMAGE.WIDTH), property: "og:image:width" },
        { content: String(SEO.SOCIAL_IMAGE.HEIGHT), property: "og:image:height" },
        { content: `Dateien – Konventionen – ${APP_NAME}`, property: "og:image:alt" },
        { content: SEO.SOCIAL_IMAGE.TWITTER_CARD, name: "twitter:card" },
        { content: "Dateien", name: "twitter:title" },
        { content: imageUrl("/de-DE/docs/conventions"), name: "twitter:image" },
        { content: `Dateien – Konventionen – ${APP_NAME}`, name: "twitter:image:alt" },
      ]),
    )
  })

  it("names the home page's card after the index", () => {
    const { meta } = buildPageHead({ pathname: ROUTES.HOME, title: "Starter kit" })

    expect(meta).toContainEqual({ content: imageUrl("/index"), property: "og:image" })
    expect(meta).toContainEqual({ content: `Starter kit — ${APP_NAME}`, property: "og:image:alt" })
    expect(meta).not.toContainEqual(expect.objectContaining({ property: "article:section" }))
  })

  it.each([ROUTES.API.INDEX, `${ROUTES.API.INDEX}/search`, `/pl-PL${ROUTES.API.INDEX}`, `${ROUTES.COURSES.INDEX}/the-walkthrough`])(
    "gives %s, which is not prerendered, the site card",
    (pathname) => {
      const { meta } = buildPageHead({ locale: I18N.SUPPORTED_LOCALE.PL_PL, pathname, title: "Panel" })

      expect(meta).toContainEqual({ content: `${APP_URL}${SEO.SOCIAL_IMAGE.SITE_PATH}`, property: "og:image" })
      expect(meta).toContainEqual({ content: APP_NAME, property: "og:image:alt" })
    },
  )

  it("shares the image a page passes, with its own type and size, in place of a card", () => {
    const image = { alt: "The walkthrough", height: 900, path: "/media/covers/course/cover.webp", type: "image/webp", width: 1600 }
    const { meta } = buildPageHead({ image, pathname: ROUTES.COURSES.INDEX, title: "The walkthrough" })

    expect(meta).toStrictEqual(
      expect.arrayContaining([
        { content: `${APP_URL}${image.path}`, property: "og:image" },
        { content: image.type, property: "og:image:type" },
        { content: "1600", property: "og:image:width" },
        { content: "900", property: "og:image:height" },
        { content: image.alt, property: "og:image:alt" },
        { content: `${APP_URL}${image.path}`, name: "twitter:image" },
        { content: image.alt, name: "twitter:image:alt" },
      ]),
    )
  })

  it("points agents at the Markdown file of a page that has one", () => {
    const { links } = buildPageHead({ markdown: "/pl-PL/docs/testing.md", pathname: ROUTES.DOCS.INDEX })

    expect(links).toContainEqual({ href: `${APP_URL}/pl-PL/docs/testing.md`, rel: "alternate", type: "text/markdown" })
    expect(buildPageHead({ pathname: ROUTES.HOME }).links).not.toContainEqual(expect.objectContaining({ type: "text/markdown" }))
  })

  it("keeps a page that asks for it out of search results and leaves the directive to the root otherwise", () => {
    expect(buildPageHead({ isNoindex: true, pathname: ROUTES.COURSES.INDEX }).meta).toContainEqual({
      content: SEO.ROBOTS.NOINDEX,
      name: "robots",
    })
    expect(buildPageHead({ pathname: ROUTES.COURSES.INDEX }).meta).not.toContainEqual(expect.objectContaining({ name: "robots" }))
  })

  it("describes the card of a page without a title by the site name alone", () => {
    const { meta } = buildPageHead({ pathname: ROUTES.DOCS.INDEX })

    expect(meta).toContainEqual({ content: APP_NAME, property: "og:title" })
    expect(meta).toContainEqual({ content: APP_NAME, property: "og:image:alt" })
  })
})

describe("article author", () => {
  it("names the author and links the author page in the page's language", () => {
    const { meta } = buildPageHead({
      author: { name: "Ada Lovelace", pathname: "/authors/ada-lovelace" },
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      pathname: "/blog/post",
      title: "Post",
      type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
    })

    expect(meta).toStrictEqual(
      expect.arrayContaining([
        { content: "Ada Lovelace", name: "author" },
        { content: `${APP_URL}/pl-PL/authors/ada-lovelace`, property: "article:author" },
      ]),
    )
  })

  it("names no author on a page that is not an article", () => {
    const { meta } = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })

    expect(meta).not.toContainEqual(expect.objectContaining({ name: "author" }))
  })
})

describe("robots directive", () => {
  it("leaves the robots directive of a page to the deployment", () => {
    expect(buildPageHead({ pathname: ROUTES.HOME }).meta).not.toContainEqual(expect.objectContaining({ name: "robots" }))
  })
})

describe(socialImagePath, () => {
  it("names social images after the canonical path", () => {
    expect(socialImagePath(ROUTES.HOME)).toBe(`/images/og/index.${SEO.SOCIAL_IMAGE.FORMAT}`)
    expect(socialImagePath("/uk-UA/blog/post")).toBe(`/images/og/uk-UA/blog/post.${SEO.SOCIAL_IMAGE.FORMAT}`)
  })
})

const snippet = (overrides: Partial<Seo["pageSnippet"]> = {}): Seo["pageSnippet"] => ({
  description: "What the page covers, said plainly enough that a searcher knows what they will find.",
  label: `${APP_URL}/blog`,
  locale: I18N.SUPPORTED_LOCALE.EN_US,
  page: "/notes",
  title: "Blog: notes on building SaaS — SaaSy Land",
  ...overrides,
})

const FULL_DESCRIPTION = "d".repeat(SEO.SEARCH_SNIPPET_COLUMNS.DESCRIPTION)
const FULL_TITLE = "t".repeat(SEO.SEARCH_SNIPPET_COLUMNS.TITLE)
const LONG_DESCRIPTION = `${FULL_DESCRIPTION}d`
const WIDE_TITLE = "タ".repeat(SEO.SEARCH_SNIPPET_COLUMNS.TITLE / 2 + 1)

describe(snippetLengthProblems, () => {
  it("passes a title and a description that search results show in full", () => {
    const fitting = snippet({ description: FULL_DESCRIPTION, title: FULL_TITLE })

    expect(snippetLengthProblems(fitting)).toStrictEqual([])
  })

  it("names a page without a description, and a title or description that search results cut off or that is too short", () => {
    const empty = snippet({ description: "" })
    const long = snippet({ description: LONG_DESCRIPTION, title: WIDE_TITLE })

    expect(snippetLengthProblems(empty)).toStrictEqual([`${APP_URL}/blog has no search description`])
    expect(snippetLengthProblems(snippet({ description: "Short.", title: "Blog — SaaSy Land" }))).toStrictEqual([
      `${APP_URL}/blog has a search title of 17 columns, fewer than ${SEO.SEARCH_SNIPPET_COLUMNS.MIN_TITLE}`,
      `${APP_URL}/blog has a search description of 6 columns, fewer than ${SEO.SEARCH_SNIPPET_COLUMNS.MIN_DESCRIPTION}`,
    ])
    expect(snippetLengthProblems(long)).toStrictEqual([
      `${APP_URL}/blog has a search title of ${SEO.SEARCH_SNIPPET_COLUMNS.TITLE + 2} columns, more than ${SEO.SEARCH_SNIPPET_COLUMNS.TITLE}`,
      `${APP_URL}/blog has a search description of ${SEO.SEARCH_SNIPPET_COLUMNS.DESCRIPTION + 1} columns, more than ${SEO.SEARCH_SNIPPET_COLUMNS.DESCRIPTION}`,
    ])
  })
})

describe(sharedSnippetProblems, () => {
  it("names the pages of one locale that share a title or a description, and lets two locales share them", () => {
    const docs = snippet({ description: "Another page.", label: `${APP_URL}/docs/features/blog` })
    const blogPage = snippet({ label: `${APP_URL}/blog/page/2`, title: "Older posts from the blog, page 2 — SaaSy Land" })
    const german = snippet({ label: `${APP_URL}/de-DE/blog`, locale: I18N.SUPPORTED_LOCALE.DE_DE })

    expect(sharedSnippetProblems([snippet(), docs, blogPage, german])).toStrictEqual([
      `${APP_URL}/blog, ${APP_URL}/docs/features/blog share one search title`,
      `${APP_URL}/blog, ${APP_URL}/blog/page/2 share one search description`,
    ])
  })
})

describe(untranslatedSnippetProblems, () => {
  it("names a localized page whose search title or description is the English page's, and passes pages with no English source", () => {
    const english = snippet({ title: "Blog: notes on building SaaS" })
    const german = snippet({
      label: `${APP_URL}/de-DE/blog`,
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      title: "Blog: Notizen vom Bau eines SaaS",
    })
    const polish = snippet({
      description: "Notatki z budowy.",
      label: `${APP_URL}/pl-PL/blog`,
      locale: I18N.SUPPORTED_LOCALE.PL_PL,
      title: english.title,
    })
    const orphan = snippet({ label: `${APP_URL}/uk-UA/draft`, locale: I18N.SUPPORTED_LOCALE.UK_UA, page: "/draft" })

    expect(untranslatedSnippetProblems([english, german, polish, orphan])).toStrictEqual([
      `${APP_URL}/de-DE/blog repeats the en-US search description`,
      `${APP_URL}/pl-PL/blog repeats the en-US search title`,
    ])
  })
})

describe(snippetColumns, () => {
  it.each([
    ["SaaSy Land", 10],
    ["Testen – SaaSy Land", 19],
    ["ShipFast の代替｜SaaSy Land", 27],
    ["スーパー・スターター", 20],
  ])("counts %j as %i columns, a full-width character as two", (text, columns) => {
    expect(snippetColumns(text)).toBe(columns)
  })
})

describe(buildTitle, () => {
  it("ends a title with the site's name while the whole fits a search result, and leaves it off a longer title", () => {
    expect(buildTitle({ locale: I18N.SUPPORTED_LOCALE.DE_DE, title: "Kurse" })).toBe(`Kurse – ${APP_NAME}`)
    expect(buildTitle({ locale: I18N.SUPPORTED_LOCALE.JA_JP, title: "コース" })).toBe(`コース｜${APP_NAME}`)

    const long = "t".repeat(SEO.SEARCH_SNIPPET_COLUMNS.TITLE)

    expect(buildTitle({ locale: I18N.SUPPORTED_LOCALE.EN_US, title: long })).toBe(long)
  })

  it("keeps the full title while it fits a search result with the site's name and gives the short one otherwise", () => {
    expect(fittingTitle({ full: "Tests · The code walkthrough", short: "Tests" })).toBe("Tests · The code walkthrough")
    expect(fittingTitle({ full: "t".repeat(SEO.SEARCH_SNIPPET_COLUMNS.TITLE + 1), short: "Tests" })).toBe("Tests")
  })
})
