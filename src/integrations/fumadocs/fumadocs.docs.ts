import { isNotFound, notFound } from "@tanstack/react-router"
import { loadDocsPages } from "virtual:content-indexes"

import { CHANGELOG_DATE_FORMAT } from "~/src/integrations/fumadocs/fumadocs.constants"
import type { DocsPage } from "~/src/integrations/fumadocs/fumadocs.indexes"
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

import {
  changelogDateName,
  changelogMonthOf,
  changelogPageCount,
  changelogPageOf,
  changelogPagePath,
  startsChangelogMonth,
} from "~/src/lib/changelog-page"
import { docsMarkdownPath } from "~/src/lib/docs-markdown-path"
import { notFoundHead } from "~/src/lib/not-found"
import { breadcrumbList, buildPageHead, localizedUrl } from "~/src/lib/seo"

import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const loadDocsPage = async (splat = ""): Promise<DocsPage> => {
  const [{ docsContent }, pages] = await Promise.all([
    import("~/src/presentation/components/custom/docs-content"),
    loadDocsPages(getCurrentLocale()),
  ])
  const page = new Map(Object.entries(pages)).get(splat)

  if (!page) {
    throw notFound()
  }

  await docsContent.preload(page.path)

  return page
}

export const CHANGELOG_SPLAT = ROUTES.DOCS.PROJECT.CHANGELOG.INDEX.slice(`${ROUTES.DOCS.INDEX}/`.length)

const CHANGELOG_NAMESPACE = "pages.changelog"
const PAGE_NUMBER = /^[1-9]\d*$/u
const CHANGELOG_TOC_DEPTH = { DAY: 3, MONTH: 2 } as const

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

    if (!startsChangelogMonth({ dates: days, index })) {
      return [day]
    }

    const month = changelogMonthOf(date)

    return [
      {
        depth: CHANGELOG_TOC_DEPTH.MONTH,
        title: changelogDateName({ date: month, format: CHANGELOG_DATE_FORMAT.MONTH, locale }),
        url: anchor({ id: month, index }),
      },
      day,
    ]
  })
}

export const loadChangelog = async (): Promise<ChangelogPage> => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, page] = await Promise.all([import("virtual:changelog-pages"), loadDocsPage(CHANGELOG_SPLAT)])

  return { ...page, toc: changelogToc({ days: CHANGELOG_DAYS[locale], locale, page: CHANGELOG_FIRST_PAGE }) }
}

export const loadChangelogPage = async (pageParam: string): Promise<ChangelogPage> => {
  const locale = getCurrentLocale()
  const [{ CHANGELOG_DAYS }, { changelogPage }, docsPages] = await Promise.all([
    import("virtual:changelog-pages"),
    import("~/src/presentation/components/custom/changelog-page"),
    loadDocsPages(locale),
  ])
  const page = Number(pageParam)
  const pages = changelogPageCount(CHANGELOG_DAYS[locale].length)
  const changelog = new Map(Object.entries(docsPages)).get(CHANGELOG_SPLAT)

  if (!PAGE_NUMBER.test(pageParam) || page <= CHANGELOG_FIRST_PAGE || page > pages || !changelog) {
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
    toc: changelogToc({ days: CHANGELOG_DAYS[locale], locale, page }),
  }
}

export const docsHead = ({
  loaderData,
  match,
}: {
  readonly loaderData?: DocsPage | undefined
  readonly match: { readonly error: unknown }
}) => {
  if (isNotFound(match.error)) {
    return notFoundHead(getCurrentLocale())
  }

  const locale = loaderData?.locale ?? I18N.DEFAULT_LOCALE
  const pathname = loaderData?.pathname ?? ROUTES.DOCS.INDEX
  const head = buildPageHead({
    description: loaderData?.metaDescription ?? loaderData?.description,
    locale,
    pathname,
    section: loaderData?.section,
    title: loaderData?.metaTitle ?? loaderData?.title,
    type: OPEN_GRAPH_TYPE.ARTICLE,
  })

  return {
    ...head,
    links: [...head.links, { href: `${APP_URL}${docsMarkdownPath({ locale, pathname })}`, rel: "alternate", type: CONTENT_TYPE.MARKDOWN }],
  }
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
        ...(modified.length > 0 ? { dateModified: modified } : {}),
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
