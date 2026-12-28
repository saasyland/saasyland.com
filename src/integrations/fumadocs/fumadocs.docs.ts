import { notFound } from "@tanstack/react-router"
import { loadDocsPages } from "virtual:content-indexes"

import {
  changelogDateName,
  changelogMonthOf,
  changelogPageCount,
  changelogPageOf,
  changelogPagePath,
  startsChangelogMonth,
} from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import { FUMADOCS } from "~/src/integrations/fumadocs/fumadocs.constants"
import { docsMarkdownPath } from "~/src/integrations/fumadocs/fumadocs.markdown-path"
import type { Fumadocs } from "~/src/integrations/fumadocs/fumadocs.types"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.locale"
import { loadTranslator } from "~/src/integrations/use-intl/i18n.messages"
import { NAMESPACES } from "~/src/integrations/use-intl/i18n.namespaces"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { SEO } from "~/src/modules/_core/constants/seo"
import type { Seo } from "~/src/modules/_core/types/seo"
import { fieldsZodSchemas } from "~/src/modules/_core/zod/fields"

import { breadcrumbList, localizedUrl } from "~/src/lib/seo/seo"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const withMetadata = <Page extends Fumadocs["docsPage"]>({ metaDescription, metaTitle, section, ...page }: Page) => ({
  ...page,
  metadata: {
    description: metaDescription ?? page.description,
    markdown: docsMarkdownPath(page),
    ...(section && { section }),
    title: metaTitle ?? page.title,
    type: SEO.OPEN_GRAPH_TYPE.ARTICLE,
  },
})

export const loadDocsPage = async (splat = "") => {
  const [{ preloadDocsContent }, pages] = await Promise.all([
    import("~/src/integrations/fumadocs/fumadocs.docs-content"),
    loadDocsPages(getCurrentLocale()),
  ])
  const page = new Map(Object.entries(pages)).get(splat)

  if (page) {
    await preloadDocsContent(page.path)

    return withMetadata(page)
  }

  throw notFound()
}

export const CHANGELOG_SPLAT = ROUTES.DOCS.PROJECT.CHANGELOG.INDEX.slice(`${ROUTES.DOCS.INDEX}/`.length)

const changelogToc = ({
  days,
  locale,
  page,
}: {
  readonly days: readonly string[]
  readonly locale: I18n["locale"]
  readonly page: number
}): Fumadocs["changelogTocItem"][] => {
  const anchor = ({ id, index }: { readonly id: string; readonly index: number }): string => {
    const holder = changelogPageOf(index)

    return holder === page ? `#${id}` : `${localizePathname({ locale, pathname: changelogPagePath(holder) })}#${id}`
  }

  return days.flatMap((date, index) => {
    const day = {
      depth: FUMADOCS.CHANGELOG.TOC_DEPTH.DAY,
      title: changelogDateName({ date, format: I18N.FORMATS.dateTime.calendarWeekday, locale }),
      url: anchor({ id: date, index }),
    }

    if (startsChangelogMonth({ dates: days, index })) {
      const month = changelogMonthOf(date)

      return [
        {
          depth: FUMADOCS.CHANGELOG.TOC_DEPTH.MONTH,
          title: changelogDateName({ date: month, format: I18N.FORMATS.dateTime.calendarMonthLong, locale }),
          url: anchor({ id: month, index }),
        },
        day,
      ]
    }

    return [day]
  })
}

export const loadChangelog = async () => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, page] = await Promise.all([import("virtual:changelog-pages"), loadDocsPage(CHANGELOG_SPLAT)])

  return { ...page, toc: changelogToc({ days: CHANGELOG_DAYS[locale], locale, page: FUMADOCS.CHANGELOG.FIRST_PAGE }) }
}

export const loadChangelogPage = async (address: string) => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, { preloadChangelogContent }, docsPages] = await Promise.all([
    import("virtual:changelog-pages"),
    import("~/src/integrations/fumadocs/fumadocs.changelog-content"),
    loadDocsPages(locale),
  ])
  const days = CHANGELOG_DAYS[locale]
  const pages = changelogPageCount(days.length)
  const requested = fieldsZodSchemas.laterPage.safeParse(address)
  const changelog = new Map(Object.entries(docsPages)).get(CHANGELOG_SPLAT)

  if (changelog && requested.success && requested.data <= pages) {
    const page = requested.data
    const path = `${locale}/${page}.mdx`
    const pathname = changelogPagePath(page)
    const t = await loadTranslator({ locale, namespace: NAMESPACES.PAGES.CHANGELOG })
    const description = t("metadata.description", { appName: APP_NAME, page, pages })
    const title = t("metadata.title", { page })
    await preloadChangelogContent(path)

    return withMetadata({
      ...changelog,
      breadcrumbs: [...changelog.breadcrumbs, { name: title, pathname }],
      description,
      metaDescription: description,
      metaTitle: title,
      path,
      pathname,
      title,
      toc: changelogToc({ days, locale, page }),
    })
  }

  throw notFound()
}

export const docsStructuredData = ({
  breadcrumbs,
  description,
  locale,
  modified,
  pathname,
  title,
}: Pick<Fumadocs["docsPage"], "breadcrumbs" | "description" | "locale" | "modified" | "pathname" | "title">): Seo["structuredData"] => {
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })

  return {
    "@context": SEO.SCHEMA.CONTEXT,
    "@graph": [
      {
        "@id": `${url}#article`,
        "@type": "TechArticle",
        author: SEO.ORGANIZATION_REFERENCE,
        ...(modified && { dateModified: modified }),
        description,
        headline: title,
        inLanguage: locale,
        isPartOf: { "@id": SEO.NODE_ID.WEBSITE },
        mainEntityOfPage: url,
        publisher: SEO.ORGANIZATION,
        url,
      },
      breadcrumbList({ baseUrl: APP_URL, items: [SEO.HOME_BREADCRUMB, ...breadcrumbs], locale }),
    ],
  }
}
