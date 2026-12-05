import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"

import { SCHEMA_CONTEXT, type StructuredDataNode, WEBSITE_ID, breadcrumbList, localizedUrl, toStructuredDataHtml } from "~/src/lib/seo"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

interface ProductPageStructuredDataInput {
  readonly about?: readonly StructuredDataNode[]
  readonly breadcrumb: string
  readonly description: string
  readonly locale: SupportedLocale
  readonly pathname: string
  readonly title: string
}

export const buildProductPageStructuredData = ({
  about = [],
  breadcrumb,
  description,
  locale,
  pathname,
  title,
}: ProductPageStructuredDataInput): StructuredDataNode => {
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })

  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      {
        "@id": url,
        "@type": "WebPage",
        description,
        inLanguage: locale,
        isPartOf: { "@id": WEBSITE_ID },
        name: title,
        url,
      },
      breadcrumbList({
        baseUrl: APP_URL,
        items: [
          { name: APP_NAME, pathname: ROUTES.HOME },
          { name: breadcrumb, pathname },
        ],
        locale,
      }),
      ...about,
    ],
  }
}

export const buildProductPageStructuredDataHtml = (input: ProductPageStructuredDataInput): { __html: string } =>
  toStructuredDataHtml(buildProductPageStructuredData(input))
