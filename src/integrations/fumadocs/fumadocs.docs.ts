import { isNotFound, notFound } from "@tanstack/react-router"
import { loadDocsPages } from "virtual:content-indexes"

import {
  changelogDateName,
  changelogMonthOf,
  changelogPageCount,
  changelogPageOf,
  changelogPagePath,
  startsChangelogMonth,
} from "~/src/integrations/fumadocs/fumadocs.changelog-page"
import {
  CHANGELOG_DATE_FORMAT,
  CHANGELOG_NAMESPACE,
  CHANGELOG_PAGE_NUMBER,
  CHANGELOG_TOC_DEPTH,
} from "~/src/integrations/fumadocs/fumadocs.constants"
import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"
import { docsMarkdownPath } from "~/src/integrations/fumadocs/fumadocs.markdown-path"
import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { loadPageMetadata } from "~/src/integrations/use-intl/i18n.messages"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import { getCurrentLocale } from "~/src/integrations/use-intl/i18n.utils"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"
import {
  HOME_BREADCRUMB,
  OPEN_GRAPH_TYPE,
  ORGANIZATION,
  ORGANIZATION_REFERENCE,
  SCHEMA_CONTEXT,
  type StructuredDataNode,
  WEBSITE_ID,
} from "~/src/modules/_core/constants/seo"

import { CHANGELOG_FIRST_PAGE } from "~/src/data/changelog"

import { notFoundHead } from "~/src/lib/seo/not-found"
import { type PageHead, type RouteHeadContext, breadcrumbList, buildPageHead, localizedUrl } from "~/src/lib/seo/seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const loadDocsPage = async (splat = ""): Promise<DocsPage> => {
  const [{ preloadDocsContent }, pages] = await Promise.all([
    import("~/src/integrations/fumadocs/fumadocs.docs-content"),
    loadDocsPages(getCurrentLocale()),
  ])
  const page = new Map(Object.entries(pages)).get(splat)

  if (page) {
    await preloadDocsContent(page.path)

    return page
  }

  throw notFound()
}

export const CHANGELOG_SPLAT = ROUTES.DOCS.PROJECT.CHANGELOG.INDEX.slice(`${ROUTES.DOCS.INDEX}/`.length)

export interface ChangelogTocItem {
  readonly depth: number
  readonly title: string
  readonly url: string
}

export interface ChangelogPage extends DocsPage {
  readonly toc: ChangelogTocItem[]
}

const changelogToc = ({
  days,
  locale,
  page,
}: {
  readonly days: readonly string[]
  readonly locale: SupportedLocale
  readonly page: number
}): ChangelogTocItem[] => {
  const anchor = ({ id, index }: { readonly id: string; readonly index: number }): string => {
    const holder = changelogPageOf(index)

    return holder === page ? `#${id}` : `${localizePathname({ locale, pathname: changelogPagePath(holder) })}#${id}`
  }

  return days.flatMap((date, index) => {
    const day = {
      depth: CHANGELOG_TOC_DEPTH.DAY,
      title: changelogDateName({ date, format: CHANGELOG_DATE_FORMAT.DAY_OF_MONTH, locale }),
      url: anchor({ id: date, index }),
    }

    if (startsChangelogMonth({ dates: days, index })) {
      const month = changelogMonthOf(date)

      return [
        {
          depth: CHANGELOG_TOC_DEPTH.MONTH,
          title: changelogDateName({ date: month, format: CHANGELOG_DATE_FORMAT.MONTH, locale }),
          url: anchor({ id: month, index }),
        },
        day,
      ]
    }

    return [day]
  })
}

export const loadChangelog = async (): Promise<ChangelogPage> => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, page] = await Promise.all([import("virtual:changelog-pages"), loadDocsPage(CHANGELOG_SPLAT)])

  return { ...page, toc: changelogToc({ days: CHANGELOG_DAYS[locale], locale, page: CHANGELOG_FIRST_PAGE }) }
}

export const loadChangelogPage = async (pageParam: string): Promise<ChangelogPage> => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, { preloadChangelogContent }, docsPages] = await Promise.all([
    import("virtual:changelog-pages"),
    import("~/src/integrations/fumadocs/fumadocs.changelog-content"),
    loadDocsPages(locale),
  ])
  const page = Number(pageParam)
  const pages = changelogPageCount(CHANGELOG_DAYS[locale].length)
  const changelog = new Map(Object.entries(docsPages)).get(CHANGELOG_SPLAT)

  if (!CHANGELOG_PAGE_NUMBER.test(pageParam) || page <= CHANGELOG_FIRST_PAGE || page > pages || !changelog) {
    throw notFound()
  }

  const path = `${locale}/${pageParam}.mdx`
  const pathname = changelogPagePath(page)
  const [{ description, title }] = await Promise.all([
    loadPageMetadata({ locale, namespace: CHANGELOG_NAMESPACE, values: { page, pages } }),
    preloadChangelogContent(path),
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
    toc: changelogToc({ days: CHANGELOG_DAYS[locale], locale, page }),
  }
}

const articleHead = ({ locale, pathname, ...page }: PageHead & Pick<DocsPage, "locale">) => {
  const head = buildPageHead({ ...page, locale, pathname, type: OPEN_GRAPH_TYPE.ARTICLE })

  return {
    ...head,
    links: [...head.links, { href: `${APP_URL}${docsMarkdownPath({ locale, pathname })}`, rel: "alternate", type: CONTENT_TYPE.MARKDOWN }],
  }
}

interface DocsHeadContext extends RouteHeadContext<DocsPage | undefined> {
  readonly match: { readonly error: unknown }
}

export const docsHead = async ({ loaderData, match }: DocsHeadContext) => {
  if (isNotFound(match.error)) {
    return notFoundHead(getCurrentLocale())
  }

  if (loaderData) {
    const { description, locale, metaDescription, metaTitle, pathname, section = "", title } = loaderData

    return articleHead({ description: metaDescription ?? description, locale, pathname, section, title: metaTitle ?? title })
  }

  return articleHead({ locale: I18N.DEFAULT_LOCALE, pathname: ROUTES.DOCS.INDEX })
}

export const docsStructuredData = ({
  breadcrumbs,
  description,
  locale,
  modified = "",
  pathname,
  title,
}: Pick<DocsPage, "breadcrumbs" | "description" | "locale" | "modified" | "pathname" | "title">): StructuredDataNode => {
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })

  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      {
        "@id": `${url}#article`,
        "@type": "TechArticle",
        author: ORGANIZATION_REFERENCE,
        ...(modified !== "" && { dateModified: modified }),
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
  }
}
