import { isNotFound, notFound } from "@tanstack/react-router"
import { loadDocsIndex } from "virtual:content-indexes"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { notFoundHead } from "~/src/lib/not-found"
import {
  HOME_BREADCRUMB,
  ORGANIZATION,
  ORGANIZATION_REFERENCE,
  SCHEMA_CONTEXT,
  WEBSITE_ID,
  breadcrumbList,
  buildPageHead,
  localizedUrl,
  toStructuredDataHtml,
} from "~/src/lib/seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const loadDocsPage = async (splat = ""): Promise<DocsPage> => {
  const [{ docsContent }, { pages }] = await Promise.all([
    import("~/src/presentation/components/custom/docs-content"),
    loadDocsIndex(getCurrentLocale()),
  ])
  const page = new Map(Object.entries(pages)).get(splat)

  if (page === undefined) {
    throw notFound()
  }

  await docsContent.preload(page.path)

  return page
}

export const docsHead = ({ loaderData, match }: { loaderData?: DocsPage | undefined; match: { error: unknown } }) => {
  if (isNotFound(match.error)) {
    return notFoundHead(getCurrentLocale())
  }

  return buildPageHead({
    description: loaderData?.metaDescription ?? loaderData?.description,
    locale: loaderData?.locale,
    pathname: loaderData?.pathname ?? ROUTES.DOCS.INDEX,
    section: loaderData?.section,
    title: loaderData?.metaTitle ?? loaderData?.title,
    type: "article",
  })
}

export const docsStructuredDataHtml = ({
  breadcrumbs,
  description,
  locale,
  modified,
  pathname,
  title,
}: Pick<DocsPage, "breadcrumbs" | "description" | "locale" | "modified" | "pathname" | "title">): { __html: string } => {
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })

  return toStructuredDataHtml({
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      {
        "@id": `${url}#article`,
        "@type": "TechArticle",
        author: ORGANIZATION_REFERENCE,
        ...(modified === undefined ? {} : { dateModified: modified }),
        description,
        headline: title,
        inLanguage: locale,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntityOfPage: url,
        publisher: ORGANIZATION,
        url,
      },
      breadcrumbList({ baseUrl: APP_URL, items: [HOME_BREADCRUMB, ...breadcrumbs], locale }),
    ],
  })
}
