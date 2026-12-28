import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"

import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { SEO } from "~/src/modules/_core/constants/seo"

import { readPageHead } from "~/src/lib/build/page-head"
import { buildPageHead, buildTitle } from "~/src/lib/seo/seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const DOCS_PAGE = `${ROUTES.DOCS.INDEX}/conventions/files-and-naming`

const renderDocument = ({
  body = "",
  head,
  locale,
}: {
  readonly body?: string
  readonly head: ReturnType<typeof buildPageHead>
  readonly locale: I18n["locale"]
}): string => {
  const meta = head.meta.map((tag) => {
    if ("title" in tag) {
      return createElement("title", { key: "title" }, tag.title)
    }

    return createElement("meta", { ...tag, key: "property" in tag ? tag.property : tag.name })
  })
  const links = head.links.map((link) => createElement("link", { ...link, key: "hrefLang" in link ? link.hrefLang : link.rel }))
  const markup = renderToStaticMarkup(createElement("html", { lang: locale }, createElement("head", {}, meta, links)))

  const headAndBody = `</head><body>${body}</body>`

  return `<!DOCTYPE html>${markup.replace("</head>", headAndBody)}`
}

describe(readPageHead, () => {
  it("reads back the social and search metadata buildPageHead renders", () => {
    const head = buildPageHead({
      locale: I18N.SUPPORTED_LOCALE.JA_JP,
      pathname: DOCS_PAGE,
      section: "規約",
      title: "ファイルと命名",
      type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
    })

    const { alternates, ...page } = readPageHead(renderDocument({ head, locale: I18N.SUPPORTED_LOCALE.JA_JP }))

    expect(alternates).toContainEqual({ href: `${APP_URL}/ja-JP${DOCS_PAGE}`, hreflang: I18N.SUPPORTED_LOCALE.JA_JP })
    expect(alternates).toContainEqual({ href: `${APP_URL}${DOCS_PAGE}`, hreflang: "x-default" })
    expect(page).toStrictEqual({
      author: undefined,
      canonical: `${APP_URL}/ja-JP${DOCS_PAGE}`,
      description: "",
      documentTitle: buildTitle({ locale: I18N.SUPPORTED_LOCALE.JA_JP, title: "ファイルと命名" }),
      image: `${APP_URL}/images/og/ja-JP${DOCS_PAGE}.${SEO.SOCIAL_IMAGE.FORMAT}`,
      lang: I18N.SUPPORTED_LOCALE.JA_JP,
      modified: undefined,
      published: undefined,
      robots: undefined,
      section: "規約",
      tags: [],
      title: "ファイルと命名",
    })
  })

  it("reads the time a blog post was last modified", () => {
    const head = buildPageHead({
      dates: { date: "2026-08-15", updated: "2026-11-17" },
      pathname: `${ROUTES.BLOG.INDEX}/post`,
      type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
    })

    expect(readPageHead(renderDocument({ head, locale: I18N.SUPPORTED_LOCALE.EN_US })).modified).toBe("2026-11-17T00:00:00.000Z")
  })

  it("reads back an article's author, dates, description and every tag", () => {
    const head = buildPageHead({
      author: { name: "Ada Lovelace", pathname: "/authors/ada-lovelace" },
      dates: { date: "2026-08-15", updated: "2026-09-01" },
      description: "A post about tests",
      pathname: `${ROUTES.BLOG.INDEX}/post`,
      title: "Post",
      type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
    })
    const tags = '<meta property="article:tag" content="Testing"/><meta property="article:tag" content="Tooling"/>'
    const document = renderDocument({ head, locale: I18N.SUPPORTED_LOCALE.EN_US }).replace("</head>", `${tags}</head>`)

    expect(readPageHead(document)).toMatchObject({
      author: "Ada Lovelace",
      description: "A post about tests",
      modified: "2026-09-01T00:00:00.000Z",
      published: "2026-08-15T00:00:00.000Z",
      tags: ["Testing", "Tooling"],
    })
  })

  it("decodes the characters React escapes in attribute values and in the document title", () => {
    const title = `Tom & Jerry's "quoted" <tags>`

    const document = renderDocument({ head: buildPageHead({ pathname: ROUTES.BLOG.INDEX, title }), locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(readPageHead(document)).toMatchObject({ documentTitle: buildTitle({ locale: I18N.SUPPORTED_LOCALE.EN_US, title }), title })
  })

  it("reads the robots directive of a page that asks not to be indexed", () => {
    const head = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })
    const noindex = { ...head, meta: [...head.meta, { content: SEO.ROBOTS.NOINDEX, name: "robots" }] }

    expect(readPageHead(renderDocument({ head: noindex, locale: I18N.SUPPORTED_LOCALE.EN_US }))).toMatchObject({
      robots: SEO.ROBOTS.NOINDEX,
      section: undefined,
    })
  })

  it("reads only the document head", () => {
    const head = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })
    const document = renderDocument({ body: '<meta property="og:title" content="Body"/>', head, locale: I18N.SUPPORTED_LOCALE.EN_US })

    expect(readPageHead(document).title).toBe("Home")
  })

  it("refuses a page without a document language or social image", () => {
    const head = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })

    expect(() => readPageHead(renderDocument({ head, locale: I18N.SUPPORTED_LOCALE.EN_US }).replace(' lang="en-US"', ""))).toThrow(
      zod.ZodError,
    )
    expect(() =>
      readPageHead(renderDocument({ head, locale: I18N.SUPPORTED_LOCALE.EN_US }).replace('property="og:image"', 'property="og:picture"')),
    ).toThrow(zod.ZodError)
    expect(() =>
      readPageHead(renderDocument({ head, locale: I18N.SUPPORTED_LOCALE.EN_US }).replace('rel="canonical"', 'rel="bookmark"')),
    ).toThrow(zod.ZodError)
  })
})
