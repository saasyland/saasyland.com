import { describe, expect, it } from "vite-plus/test"
import * as zod from "zod"

import { buildProductPageStructuredData, buildProductPageStructuredDataHtml } from "~/src/lib/product-seo"
import { SCHEMA_CONTEXT, WEBSITE_ID } from "~/src/lib/seo"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const GRAPH_SCHEMA = zod.object({ "@graph": zod.array(zod.unknown()) })

const INPUT = {
  breadcrumb: "Open source",
  description: "The whole site is open source.",
  locale: "de-DE",
  pathname: ROUTES.OPEN_SOURCE,
  title: "Open source",
} as const

describe("product page structured data", () => {
  it("describes the localized page inside the website and its breadcrumb", () => {
    const url = `${APP_URL}/de-DE${ROUTES.OPEN_SOURCE}`

    expect(buildProductPageStructuredData(INPUT)).toStrictEqual({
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
    const { __html: html } = buildProductPageStructuredDataHtml({ ...INPUT, about: [about] })

    const data: unknown = JSON.parse(html)

    const { "@graph": graph } = GRAPH_SCHEMA.parse(data)

    expect(graph).toContainEqual(about)
  })
})
