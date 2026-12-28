import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { SEO } from "~/src/modules/_core/constants/seo"
import { testingZodSchemas } from "~/src/modules/_core/zod/testing"

import { buildWebPageStructuredData } from "~/src/lib/seo/seo"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"

const INPUT = {
  breadcrumb: "Conventions",
  description: "How the code is written.",
  locale: I18N.SUPPORTED_LOCALE.DE_DE,
  pathname: "/docs/conventions",
  title: "Conventions",
} as const

describe("web page structured data", () => {
  it("describes the localized page inside the website and its breadcrumb", () => {
    const url = `${APP_URL}/de-DE${INPUT.pathname}`

    expect(buildWebPageStructuredData(INPUT)).toStrictEqual({
      "@context": SEO.SCHEMA.CONTEXT,
      "@graph": [
        {
          "@id": url,
          "@type": "WebPage",
          description: INPUT.description,
          inLanguage: INPUT.locale,
          isPartOf: { "@id": SEO.NODE_ID.WEBSITE },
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

  it("adds the nodes the page is about to the graph", () => {
    const about = { "@type": "SoftwareSourceCode", name: APP_NAME }

    const { "@graph": graph } = testingZodSchemas.structuredDataGraph.parse(buildWebPageStructuredData({ ...INPUT, about: [about] }))

    expect(graph).toContainEqual(about)
  })
})
