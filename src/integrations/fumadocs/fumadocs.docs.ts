import { isNotFound, notFound } from "@tanstack/react-router"
import { createFormatter } from "use-intl"
import { loadDocsIndex } from "virtual:content-indexes"

import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { changelogDayPath } from "~/src/lib/changelog-day"
import { notFoundHead } from "~/src/lib/not-found"
import {
  HOME_BREADCRUMB,
  ORGANIZATION,
  ORGANIZATION_REFERENCE,
  ROBOTS,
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

const CHANGELOG_SPLAT = ROUTES.DOCS.PROJECT.CHANGELOG.slice(`${ROUTES.DOCS.INDEX}/`.length)
const CHANGELOG_NAMESPACE = "pages.changelog"
const CHANGELOG_DATE = { day: "numeric", month: "long", timeZone: I18N.DEFAULT_TIMEZONE, year: "numeric" } as const

interface PageLink {
  readonly name: string
  readonly url: string
}

export interface ChangelogDayPage extends DocsPage {
  readonly changelog: PageLink
  readonly footer: { readonly items: { readonly next?: PageLink; readonly previous?: PageLink } }
  readonly robots: string
}

export const loadChangelogDay = async (date: string): Promise<ChangelogDayPage> => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, { changelogDay }, { pages }] = await Promise.all([
    import("virtual:changelog-days"),
    import("~/src/presentation/components/custom/changelog-day"),
    loadDocsIndex(locale),
  ])
  const days = CHANGELOG_DAYS[locale]
  const index = days.indexOf(date)
  const changelog = new Map(Object.entries(pages)).get(CHANGELOG_SPLAT)

  if (!days.includes(date) || changelog === undefined) {
    throw notFound()
  }

  const format = createFormatter({ locale })
  const link = (day: string): PageLink => ({
    name: format.dateTime(new Date(day), CHANGELOG_DATE),
    url: localizePathname({ locale, pathname: changelogDayPath(day) }),
  })
  const older = days[index + 1]
  const newer = days.find((_, position) => position + 1 === index)
  const path = `${locale}/${date}.mdx`
  const [{ description, title }] = await Promise.all([
    loadPageMetadata({ locale, namespace: CHANGELOG_NAMESPACE, values: { date: link(date).name } }),
    changelogDay.preload(path),
  ])

  return {
    breadcrumbs: [...changelog.breadcrumbs, { name: link(date).name, pathname: changelogDayPath(date) }],
    changelog: { name: changelog.title, url: localizePathname({ locale, pathname: changelog.pathname }) },
    description,
    footer: { items: { ...(older !== undefined && { previous: link(older) }), ...(newer !== undefined && { next: link(newer) }) } },
    locale,
    metaDescription: description,
    metaTitle: title,
    path,
    pathname: changelogDayPath(date),
    robots: ROBOTS.NOINDEX_FOLLOW,
    section: changelog.section,
    title,
  }
}

export const docsHead = ({
  loaderData,
  match,
}: {
  loaderData?: (DocsPage & { readonly robots?: string }) | undefined
  match: { error: unknown }
}) => {
  if (isNotFound(match.error)) {
    return notFoundHead(getCurrentLocale())
  }

  return buildPageHead({
    description: loaderData?.metaDescription ?? loaderData?.description,
    locale: loaderData?.locale,
    pathname: loaderData?.pathname ?? ROUTES.DOCS.INDEX,
    robots: loaderData?.robots,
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
