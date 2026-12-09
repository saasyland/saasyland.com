import { isNotFound, notFound } from "@tanstack/react-router"
import { loadDocsIndex } from "virtual:content-indexes"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { changelogPageCount, changelogPagePath } from "~/src/lib/changelog-page"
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

export const CHANGELOG_SPLAT = ROUTES.DOCS.PROJECT.CHANGELOG.INDEX.slice(`${ROUTES.DOCS.INDEX}/`.length)

const CHANGELOG_NAMESPACE = "pages.changelog"
const PAGE_NUMBER = /^[1-9]\d*$/u

export const loadChangelogPage = async (pageParam: string): Promise<DocsPage> => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, { changelogPage }, { pages: docsPages }] = await Promise.all([
    import("virtual:changelog-pages"),
    import("~/src/presentation/components/custom/changelog-page"),
    loadDocsIndex(locale),
  ])
  const page = Number(pageParam)
  const pages = changelogPageCount(CHANGELOG_DAYS[locale].length)
  const changelog = new Map(Object.entries(docsPages)).get(CHANGELOG_SPLAT)

  if (!PAGE_NUMBER.test(pageParam) || page <= CHANGELOG_FIRST_PAGE || page > pages || changelog === undefined) {
    throw notFound()
  }

  const path = `${locale}/${pageParam}.mdx`
  const pathname = changelogPagePath(page)
  const [{ description, title }] = await Promise.all([
    loadPageMetadata({ locale, namespace: CHANGELOG_NAMESPACE, values: { page, pages } }),
    changelogPage.preload(path),
  ])

  return {
    ...changelog,
    breadcrumbs: [...changelog.breadcrumbs, { name: title, pathname }],
    description,
    metaDescription: description,
    metaTitle: title,
    path,
    pathname,
    title,
  }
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
