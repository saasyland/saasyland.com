import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { SCHEMA_CONTEXT, WEBSITE_ID } from "~/src/modules/_core/constants/seo"

import { buildWebPageStructuredData, buildWebPageStructuredDataHtml } from "~/src/lib/seo"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"

const GRAPH_SCHEMA = zod.object({ "@graph": zod.array(zod.unknown()) })

const INPUT = {
  breadcrumb: "Conventions",
  description: "How the code is written.",
  locale: "de-DE",
  pathname: "/docs/conventions",
  title: "Conventions",
} as const

describe("web page structured data", () => {
  it("describes the localized page inside the website and its breadcrumb", () => {
    const url = `${APP_URL}/de-DE${INPUT.pathname}`

    expect(buildWebPageStructuredData(INPUT)).toStrictEqual({
      "@context": SCHEMA_CONTEXT,
      "@graph": [
        {
          "@id": url,
          "@type": "WebPage",
          description: INPUT.description,
          inLanguage: INPUT.locale,
          isPartOf: { "@id": WEBSITE_ID },
          name: INPUT.title,
          url,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", item: `${APP_URL}/de-DE`, name: APP_NAME, position: 1 },
            { "@type": "ListItem", item: url, name: INPUT.breadcrumb, position: 2 },
          ],
        },
      ],
    })
  })

  it("adds the nodes the page is about to the graph, as a script body", () => {
    const about = { "@type": "SoftwareSourceCode", name: APP_NAME }
    const { __html: html } = buildWebPageStructuredDataHtml({ ...INPUT, about: [about] })

    const data: unknown = JSON.parse(html)

    const { "@graph": graph } = GRAPH_SCHEMA.parse(data)

    expect(graph).toContainEqual(about)
  })
})
