import { renderToStaticMarkup } from "react-dom/server"

import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { OPEN_GRAPH_TYPE, ROBOTS, SOCIAL_IMAGE } from "~/src/modules/_core/constants/seo"

import { readPageHead } from "~/src/lib/page-head"
import { buildPageHead, buildTitle } from "~/src/lib/seo"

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
  readonly locale: SupportedLocale
}): string => {
  const markup = renderToStaticMarkup(
    <html lang={locale}>
      <head>
        {head.meta.map((tag) => {
          if ("title" in tag) {
            return <title key="title">{tag.title}</title>
          }

          return <meta {...tag} key={"property" in tag ? tag.property : tag.name} />
        })}
        {head.links.map((link) => {
          const { hrefLang, rel } = { hrefLang: "", ...link }

          return <link {...link} key={`${rel}${hrefLang}`} />
        })}
      </head>
    </html>,
  )

  const headAndBody = `</head><body>${body}</body>`

  return `<!DOCTYPE html>${markup.replace("</head>", headAndBody)}`
}

describe("readPageHead", () => {
  it("reads back the social and search metadata buildPageHead renders", () => {
    const head = buildPageHead({
      locale: "ja-JP",
      pathname: DOCS_PAGE,
      section: "規約",
      title: "ファイルと命名",
      type: OPEN_GRAPH_TYPE.ARTICLE,
    })

    const { alternates, ...page } = readPageHead(renderDocument({ head, locale: "ja-JP" }))

    expect(alternates).toContainEqual({ href: `${APP_URL}/ja-JP${DOCS_PAGE}`, hreflang: "ja-JP" })
    expect(alternates).toContainEqual({ href: `${APP_URL}${DOCS_PAGE}`, hreflang: "x-default" })
    expect(page).toStrictEqual({
      author: undefined,
      canonical: `${APP_URL}/ja-JP${DOCS_PAGE}`,
      description: "",
      documentTitle: buildTitle({ locale: "ja-JP", title: "ファイルと命名" }),
      image: `${APP_URL}/images/og/ja-JP${DOCS_PAGE}.${SOCIAL_IMAGE.FORMAT}`,
      lang: "ja-JP",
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
      type: OPEN_GRAPH_TYPE.ARTICLE,
    })

    expect(readPageHead(renderDocument({ head, locale: "en-US" })).modified).toBe("2026-11-17T00:00:00.000Z")
  })

  it("reads back an article's author, dates, description and every tag", () => {
    const head = buildPageHead({
      author: { name: "Ada Lovelace", pathname: "/authors/ada-lovelace" },
      dates: { date: "2026-08-15", updated: "2026-09-01" },
      description: "A post about tests",
      pathname: `${ROUTES.BLOG.INDEX}/post`,
      title: "Post",
      type: OPEN_GRAPH_TYPE.ARTICLE,
    })
    const tags = '<meta property="article:tag" content="Testing"/><meta property="article:tag" content="Tooling"/>'
    const document = renderDocument({ head, locale: "en-US" }).replace("</head>", `${tags}</head>`)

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

    const document = renderDocument({ head: buildPageHead({ pathname: ROUTES.BLOG.INDEX, title }), locale: "en-US" })

    expect(readPageHead(document)).toMatchObject({ documentTitle: buildTitle({ locale: "en-US", title }), title })
  })

  it("reads the robots directive of a page that asks not to be indexed", () => {
    const head = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })
    const noindex = { ...head, meta: [...head.meta, { content: ROBOTS.NOINDEX, name: "robots" }] }

    expect(readPageHead(renderDocument({ head: noindex, locale: "en-US" }))).toMatchObject({ robots: ROBOTS.NOINDEX, section: undefined })
  })

  it("reads only the document head", () => {
    const head = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })
    const document = renderDocument({ body: '<meta property="og:title" content="Body"/>', head, locale: "en-US" })

    expect(readPageHead(document).title).toBe("Home")
  })

  it("refuses a page without a document language or social image", () => {
    const head = buildPageHead({ pathname: ROUTES.HOME, title: "Home" })

    expect(() => readPageHead(renderDocument({ head, locale: "en-US" }).replace(' lang="en-US"', ""))).toThrow(zod.ZodError)
    expect(() => readPageHead(renderDocument({ head, locale: "en-US" }).replace('property="og:image"', 'property="og:picture"'))).toThrow(
      zod.ZodError,
    )
    expect(() => readPageHead(renderDocument({ head, locale: "en-US" }).replace('rel="canonical"', 'rel="bookmark"'))).toThrow(zod.ZodError)
  })
})
