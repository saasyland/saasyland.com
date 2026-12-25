import { I18N, LOCALE, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ENVIRONMENT } from "~/src/modules/_core/constants/api"
import {
  type BreadcrumbItem,
  HOME_BREADCRUMB,
  NOFOLLOW,
  OPEN_GRAPH_TYPE,
  type OpenGraphType,
  ROBOTS,
  SCHEMA_CONTEXT,
  SEARCH_SNIPPET_COLUMNS,
  SOCIAL_IMAGE,
  SOCIAL_IMAGE_DIRECTORY,
  SOCIAL_IMAGE_FORMAT,
  type StructuredDataNode,
  WEBSITE_ID,
  WEB_PAGE_TYPE,
  type WebPageType,
} from "~/src/modules/_core/constants/seo"

import { APP_NAME, APP_URL } from "~/src/presentation/branding"
import { ROUTES, isRequestRenderedRoute } from "~/src/routes"

const HOME_IMAGE_NAME = "/index"

const NOINDEX_ROUTES: readonly string[] = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX, ROUTES.AUTH.BASE, ROUTES.NEWSLETTER.BASE]

const HIDDEN_ROUTES: readonly string[] = [ROUTES.PREVIEW.BASE]

const isUnder = ({ href, routes }: { readonly href: string; readonly routes: readonly string[] }): boolean => {
  const pathname = deLocalizePathname(new URL(href, APP_URL).pathname)

  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`))
}

export const isNoindexRoute = (href: string): boolean => isUnder({ href, routes: NOINDEX_ROUTES })

export const documentRobots = ({ mode, pathnames }: { readonly mode: string; readonly pathnames: readonly string[] }): string => {
  if (mode !== ENVIRONMENT.PRODUCTION || pathnames.some((pathname) => isUnder({ href: pathname, routes: HIDDEN_ROUTES }))) {
    return ROBOTS.NOINDEX_NOFOLLOW
  }

  return pathnames.some((pathname) => isNoindexRoute(pathname)) ? ROBOTS.NOINDEX : ROBOTS.FULL_PREVIEWS
}

export const followAttributes = (href: string): { readonly rel?: typeof NOFOLLOW } => (isNoindexRoute(href) ? { rel: NOFOLLOW } : {})

const TITLE_SEPARATORS: Record<SupportedLocale, string> = {
  [LOCALE.DE_DE]: " – ",
  [LOCALE.EN_US]: " — ",
  [LOCALE.ES_ES]: " – ",
  [LOCALE.FR_FR]: " – ",
  [LOCALE.IT_IT]: " – ",
  [LOCALE.JA_JP]: "｜",
  [LOCALE.PL_PL]: " – ",
  [LOCALE.PT_BR]: " – ",
  [LOCALE.UK_UA]: " – ",
}

const WIDE_CHARACTER = /[\p{Script=Han}\p{Script=Hangul}\u3000-\u30FF\uFF00-\uFF60]/u

const WIDE_CHARACTER_COLUMNS = 2

export const snippetColumns = (text: string): number =>
  Array.from(new Intl.Segmenter(undefined, { granularity: "grapheme" }).segment(text), ({ segment }) =>
    WIDE_CHARACTER.test(segment) ? WIDE_CHARACTER_COLUMNS : 1,
  ).reduce((columns, width) => columns + width, 0)

export interface SearchSnippet {
  readonly description: string
  readonly label: string
  readonly locale: string
  readonly title: string
}

export interface LocalizedSnippet extends SearchSnippet {
  readonly page: string
}

const SNIPPET_FIELDS = ["title", "description"] as const

const columnProblems = ({
  field,
  label,
  max,
  min,
  text,
}: {
  readonly field: string
  readonly label: string
  readonly max: number
  readonly min: number
  readonly text: string
}): string[] => {
  const columns = snippetColumns(text)

  if (columns > max) {
    return [`${label} has a search ${field} of ${String(columns)} columns, more than ${String(max)}`]
  }

  return columns < min && columns > 0 ? [`${label} has a search ${field} of ${String(columns)} columns, fewer than ${String(min)}`] : []
}

export const snippetLengthProblems = ({ description, label, title }: SearchSnippet): string[] => [
  ...(description.length === 0 ? [`${label} has no search description`] : []),
  ...columnProblems({ field: "title", label, max: SEARCH_SNIPPET_COLUMNS.TITLE, min: SEARCH_SNIPPET_COLUMNS.MIN_TITLE, text: title }),
  ...columnProblems({
    field: "description",
    label,
    max: SEARCH_SNIPPET_COLUMNS.DESCRIPTION,
    min: SEARCH_SNIPPET_COLUMNS.MIN_DESCRIPTION,
    text: description,
  }),
]

export const sharedSnippetProblems = (snippets: readonly SearchSnippet[]): string[] =>
  SNIPPET_FIELDS.flatMap((field) =>
    [...Map.groupBy(snippets, (snippet) => `${snippet.locale} ${snippet[field]}`).values()]
      .filter((group) => group.length > 1)
      .map((group) => `${group.map(({ label }) => label).join(", ")} share one search ${field}`),
  )

export const untranslatedSnippetProblems = (snippets: readonly LocalizedSnippet[]): string[] => {
  const sources = new Map(snippets.filter(({ locale }) => locale === I18N.DEFAULT_LOCALE).map((snippet) => [snippet.page, snippet]))

  return snippets
    .filter(({ locale }) => locale !== I18N.DEFAULT_LOCALE)
    .flatMap((snippet) => {
      const source = sources.get(snippet.page)

      return SNIPPET_FIELDS.filter((field) => snippet[field] === source?.[field]).map(
        (field) => `${snippet.label} repeats the ${I18N.DEFAULT_LOCALE} search ${field}`,
      )
    })
}

export const toOpenGraphLocale = (locale: SupportedLocale): string => locale.replace("-", "_")

const fitsSearchTitle = (title: string): boolean => snippetColumns(title) <= SEARCH_SNIPPET_COLUMNS.TITLE

export const buildTitle = ({ locale, title }: { readonly locale: SupportedLocale; readonly title: string }): string => {
  const branded = `${title}${TITLE_SEPARATORS[locale]}${APP_NAME}`

  return fitsSearchTitle(branded) ? branded : title
}

export const fittingTitle = ({ full, short }: { readonly full: string; readonly short: string }): string =>
  fitsSearchTitle(full) ? full : short

export const socialImagePath = (canonicalPath: string): string => {
  const name = canonicalPath === ROUTES.HOME ? HOME_IMAGE_NAME : canonicalPath

  return `${SOCIAL_IMAGE_DIRECTORY}${name}.${SOCIAL_IMAGE_FORMAT}`
}

export interface ShareImage {
  readonly alt: string
  readonly height: number
  readonly path: string
  readonly type: string
  readonly width: number
}

const socialImage = ({
  canonicalPath,
  locale,
  section,
  title,
}: {
  readonly canonicalPath: string
  readonly locale: SupportedLocale
  readonly section: string
  readonly title: string
}): ShareImage => {
  const card = { height: SOCIAL_IMAGE.HEIGHT, type: SOCIAL_IMAGE.TYPE, width: SOCIAL_IMAGE.WIDTH }
  if (isRequestRenderedRoute(deLocalizePathname(canonicalPath))) {
    return { ...card, alt: APP_NAME, path: SOCIAL_IMAGE.SITE_PATH }
  }

  const text = [title, section, APP_NAME].filter((part) => part.length > 0)

  return { ...card, alt: text.join(TITLE_SEPARATORS[locale]), path: socialImagePath(canonicalPath) }
}

export type PostDates = Readonly<{
  date: string | Date
  updated?: string | Date
}>

export const toIsoDate = (value: string | Date): string => new Date(value).toISOString()

export const postDates = ({ date, updated = date }: PostDates): { readonly modified: string; readonly published: string } => ({
  modified: toIsoDate(updated),
  published: toIsoDate(date),
})

const articleTimes = (dates: PostDates): { readonly content: string; readonly property: string }[] => {
  const { modified, published } = postDates(dates)

  return [
    { content: published, property: "article:published_time" },
    { content: modified, property: "article:modified_time" },
  ]
}

export const absoluteUrl = ({ baseUrl, path }: { readonly baseUrl: string; readonly path: string }): string =>
  new URL(path, baseUrl).toString()

export const localizedUrl = ({
  baseUrl,
  locale,
  pathname,
}: {
  readonly baseUrl: string
  readonly locale: SupportedLocale
  readonly pathname: string
}): string => absoluteUrl({ baseUrl, path: localizePathname({ locale, pathname }) })

export interface PageAuthor {
  readonly name: string
  readonly pathname: string
}

const authorMeta = ({ author, locale }: { readonly author: PageAuthor; readonly locale: SupportedLocale }) => [
  { content: author.name, name: "author" },
  { content: localizedUrl({ baseUrl: APP_URL, locale, pathname: author.pathname }), property: "article:author" },
]

export interface PageSequence {
  readonly next?: string
  readonly previous?: string
}

interface SequenceLink {
  readonly href: string
  readonly rel: "next" | "prev"
}

const sequenceLinks = ({ locale, next = "", previous = "" }: PageSequence & { readonly locale: SupportedLocale }): SequenceLink[] => {
  const neighbours = [
    { pathname: previous, rel: "prev" },
    { pathname: next, rel: "next" },
  ] as const

  return neighbours
    .filter(({ pathname }) => pathname.length > 0)
    .map(({ pathname, rel }) => ({ href: `${APP_URL}${localizePathname({ locale, pathname })}`, rel }))
}

export interface PageHead {
  readonly author?: PageAuthor
  readonly dates?: PostDates
  readonly description?: string
  readonly image?: ShareImage
  readonly locale?: SupportedLocale
  readonly pathname: string
  readonly robots?: string
  readonly section?: string
  readonly sequence?: PageSequence
  readonly title?: string
  readonly type?: OpenGraphType
}

export const buildPageHead = ({
  author,
  dates,
  description = "",
  image,
  locale = I18N.DEFAULT_LOCALE,
  pathname,
  robots = "",
  section = "",
  sequence = {},
  title = "",
  type = OPEN_GRAPH_TYPE.WEBSITE,
}: PageHead) => {
  const canonicalPath = localizePathname({ locale, pathname })
  const pageTitle = title.length > 0 ? buildTitle({ locale, title }) : APP_NAME
  const shareTitle = title.length > 0 ? title : APP_NAME
  const shareImage = image ?? socialImage({ canonicalPath, locale, section, title })
  const imageUrl = `${APP_URL}${shareImage.path}`

  return {
    links: [...localeLinks({ origin: APP_URL, pathname: canonicalPath }), ...sequenceLinks({ ...sequence, locale })],
    meta: [
      { title: pageTitle },
      { content: description, name: "description" },
      ...(robots.length > 0 ? [{ content: robots, name: "robots" }] : []),
      { content: APP_NAME, property: "og:site_name" },
      { content: shareTitle, property: "og:title" },
      { content: description, property: "og:description" },
      { content: type, property: "og:type" },
      { content: `${APP_URL}${canonicalPath}`, property: "og:url" },
      { content: toOpenGraphLocale(locale), property: "og:locale" },
      ...(section.length > 0 ? [{ content: section, property: "article:section" }] : []),
      ...(dates ? articleTimes(dates) : []),
      ...(author ? authorMeta({ author, locale }) : []),
      { content: imageUrl, property: "og:image" },
      { content: shareImage.type, property: "og:image:type" },
      { content: String(shareImage.width), property: "og:image:width" },
      { content: String(shareImage.height), property: "og:image:height" },
      { content: shareImage.alt, property: "og:image:alt" },
      { content: SOCIAL_IMAGE.TWITTER_CARD, name: "twitter:card" },
      { content: shareTitle, name: "twitter:title" },
      { content: description, name: "twitter:description" },
      { content: imageUrl, name: "twitter:image" },
      { content: shareImage.alt, name: "twitter:image:alt" },
    ],
  }
}

export interface PageLoaderData {
  readonly locale: SupportedLocale
  readonly metadata: { readonly description: string; readonly title: string }
  readonly robots?: string
}

export interface RouteHeadContext<LoaderData> {
  readonly loaderData?: LoaderData
}

export const pageHead =
  (pathname: string) =>
  ({ loaderData }: RouteHeadContext<PageLoaderData | undefined>) => {
    if (loaderData) {
      const { locale, metadata, robots = "" } = loaderData

      return buildPageHead({ ...metadata, locale, pathname, robots })
    }

    return buildPageHead({ pathname })
  }

export const breadcrumbList = ({
  baseUrl,
  items,
  locale,
}: {
  readonly baseUrl: string
  readonly items: readonly BreadcrumbItem[]
  readonly locale: SupportedLocale
}): StructuredDataNode => ({
  "@type": "BreadcrumbList",
  itemListElement: items.map(({ name, pathname }, index) => ({
    "@type": "ListItem",
    item: localizedUrl({ baseUrl, locale, pathname }),
    name,
    position: index + 1,
  })),
})

interface WebPageStructuredDataInput {
  readonly about?: readonly StructuredDataNode[]
  readonly breadcrumb: string
  readonly description: string
  readonly locale: SupportedLocale
  readonly mainEntity?: StructuredDataNode
  readonly parents?: readonly BreadcrumbItem[]
  readonly pathname: string
  readonly title: string
  readonly type?: WebPageType
}

export const buildWebPageStructuredData = ({
  about = [],
  breadcrumb,
  description,
  locale,
  mainEntity,
  parents = [],
  pathname,
  title,
  type = WEB_PAGE_TYPE.WEB_PAGE,
}: WebPageStructuredDataInput): StructuredDataNode => {
  const url = localizedUrl({ baseUrl: APP_URL, locale, pathname })

  return {
    "@context": SCHEMA_CONTEXT,
    "@graph": [
      {
        "@id": url,
        "@type": type,
        description,
        inLanguage: locale,
        isPartOf: { "@id": WEBSITE_ID },
        ...(mainEntity && { mainEntity }),
        name: title,
        url,
      },
      breadcrumbList({ baseUrl: APP_URL, items: [HOME_BREADCRUMB, ...parents, { name: breadcrumb, pathname }], locale }),
      ...about,
    ],
  }
}
