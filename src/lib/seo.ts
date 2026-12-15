import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localeLinks, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { CONTENT_TYPE, ENVIRONMENT } from "~/src/modules/_core/constants/api"

import { IMAGES_PATH_PREFIX } from "~/src/data/static-files"
import { THEME } from "~/src/presentation/theme"

import { toScriptJson } from "~/src/lib/script-json"

import { APP_GITHUB_OWNER_URL, APP_INSTAGRAM_URL, APP_NAME, APP_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES, isRequestRenderedRoute } from "~/src/routes"

export const NOFOLLOW = "nofollow"

export const ROBOTS = {
  FULL_PREVIEWS: "max-image-preview:large, max-snippet:-1, max-video-preview:-1",
  NOINDEX: "noindex",
  NOINDEX_NOFOLLOW: "noindex, nofollow",
} as const

const SOCIAL_IMAGE_DIRECTORY = `${IMAGES_PATH_PREFIX}og`
const SOCIAL_IMAGE_FORMAT = "png"
const HOME_IMAGE_NAME = "/index"

export const SOCIAL_IMAGE = {
  FORMAT: SOCIAL_IMAGE_FORMAT,
  HEIGHT: 630,
  SITE_PATH: `${SOCIAL_IMAGE_DIRECTORY}/site.${SOCIAL_IMAGE_FORMAT}`,
  TWITTER_CARD: "summary_large_image",
  TYPE: `image/${SOCIAL_IMAGE_FORMAT}`,
  WIDTH: 1200,
} as const

export const ORGANIZATION_LOGO = {
  PATH: `${IMAGES_PATH_PREFIX}logo.${SOCIAL_IMAGE_FORMAT}`,
  SIZE: 512,
} as const

const FAVICON_SIZE = { DESKTOP: 32, SEARCH_RESULT: 48, TAB: 16 } as const

export const SITE_ICONS = {
  APPLE_TOUCH: { PATH: `/apple-touch-icon.${SOCIAL_IMAGE_FORMAT}`, SIZE: 180 },
  FAVICON: {
    PATH: "/favicon.ico",
    SIZES: [FAVICON_SIZE.TAB, FAVICON_SIZE.DESKTOP, FAVICON_SIZE.SEARCH_RESULT],
    TYPE: CONTENT_TYPE.ICO,
  },
  MANIFEST: [{ PATH: `${IMAGES_PATH_PREFIX}icon-192.${SOCIAL_IMAGE_FORMAT}`, SIZE: 192 }, ORGANIZATION_LOGO],
  SVG: { PATH: "/icon.svg", TYPE: CONTENT_TYPE.SVG },
} as const

export const WEB_MANIFEST = { PATH: "/manifest.webmanifest", TYPE: CONTENT_TYPE.WEB_MANIFEST } as const

export const iconSizes = (size: number): string => `${String(size)}x${String(size)}`

export const SITE_ICON_LINKS = [
  { href: SITE_ICONS.FAVICON.PATH, rel: "icon", sizes: iconSizes(Math.max(...SITE_ICONS.FAVICON.SIZES)) },
  { href: SITE_ICONS.SVG.PATH, rel: "icon", type: SITE_ICONS.SVG.TYPE },
  { href: SITE_ICONS.APPLE_TOUCH.PATH, rel: "apple-touch-icon" },
  { href: WEB_MANIFEST.PATH, rel: "manifest" },
]

export const THEME_COLOR_META = Object.entries(THEME.COLORS).map(([scheme, { background }]) => ({
  content: background,
  media: `(prefers-color-scheme: ${scheme})`,
  name: "theme-color",
}))

const NOINDEX_ROUTES: readonly string[] = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX, ROUTES.AUTH.BASE, ROUTES.NEWSLETTER.BASE]

const HIDDEN_ROUTES: readonly string[] = [ROUTES.PREVIEW.BASE]

const isUnder = (routes: readonly string[], href: string): boolean => {
  const pathname = deLocalizePathname(new URL(href, APP_URL).pathname)

  return routes.some((route) => pathname === route || pathname.startsWith(`${route}/`))
}

export const isNoindexRoute = (href: string): boolean => isUnder(NOINDEX_ROUTES, href)

export const documentRobots = ({ mode, pathnames }: { readonly mode: string; readonly pathnames: readonly string[] }): string => {
  if (mode !== ENVIRONMENT.PRODUCTION || pathnames.some((pathname) => isUnder(HIDDEN_ROUTES, pathname))) {
    return ROBOTS.NOINDEX_NOFOLLOW
  }

  return pathnames.some((pathname) => isNoindexRoute(pathname)) ? ROBOTS.NOINDEX : ROBOTS.FULL_PREVIEWS
}

export const followAttributes = (href: string): { readonly rel?: typeof NOFOLLOW } => (isNoindexRoute(href) ? { rel: NOFOLLOW } : {})

const TITLE_SEPARATORS: Record<SupportedLocale, string> = {
  "de-DE": " – ",
  "en-US": " — ",
  "es-ES": " – ",
  "fr-FR": " – ",
  "it-IT": " – ",
  "ja-JP": "｜",
  "pl-PL": " – ",
  "pt-BR": " – ",
  "uk-UA": " – ",
}

export const SEARCH_SNIPPET_COLUMNS = {
  DESCRIPTION: 155,
  MIN_DESCRIPTION: 70,
  MIN_TITLE: 30,
  TITLE: 60,
} as const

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

export const buildTitle = ({ locale, title }: { locale: SupportedLocale; title: string }): string => {
  const branded = `${title}${TITLE_SEPARATORS[locale]}${APP_NAME}`

  return fitsSearchTitle(branded) ? branded : title
}

export const fittingTitle = ({ full, short }: { full: string; short: string }): string => (fitsSearchTitle(full) ? full : short)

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
  readonly section: string | undefined
  readonly title: string | undefined
}): ShareImage => {
  const card = { height: SOCIAL_IMAGE.HEIGHT, type: SOCIAL_IMAGE.TYPE, width: SOCIAL_IMAGE.WIDTH }
  if (isRequestRenderedRoute(deLocalizePathname(canonicalPath))) {
    return { ...card, alt: APP_NAME, path: SOCIAL_IMAGE.SITE_PATH }
  }

  const text = [title, section, APP_NAME].filter((part) => part !== undefined)

  return { ...card, alt: text.join(TITLE_SEPARATORS[locale]), path: socialImagePath(canonicalPath) }
}

export type PostDates = Readonly<{
  date: string | Date
  updated?: string | Date | undefined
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

export const absoluteUrl = (baseUrl: string, path: string): string => new URL(path, baseUrl).toString()

export const localizedUrl = ({ baseUrl, locale, pathname }: { baseUrl: string; locale: SupportedLocale; pathname: string }): string =>
  absoluteUrl(baseUrl, localizePathname({ locale, pathname }))

export interface PageAuthor {
  readonly name: string
  readonly pathname: string
}

const authorMeta = ({ author, locale }: { author: PageAuthor; locale: SupportedLocale }) => [
  { content: author.name, name: "author" },
  { content: localizedUrl({ baseUrl: APP_URL, locale, pathname: author.pathname }), property: "article:author" },
]

export interface PageSequence {
  readonly next?: string | undefined
  readonly previous?: string | undefined
}

interface SequenceLink {
  readonly href: string
  readonly hrefLang?: string
  readonly rel: "next" | "prev"
}

const sequenceLink = ({
  locale,
  pathname,
  rel,
}: {
  locale: SupportedLocale
  pathname: string | undefined
  rel: SequenceLink["rel"]
}): SequenceLink[] => (pathname === undefined ? [] : [{ href: `${APP_URL}${localizePathname({ locale, pathname })}`, rel }])

export const buildPageHead = ({
  author,
  dates,
  description = "",
  image: shareImage,
  locale = I18N.DEFAULT_LOCALE,
  pathname,
  robots,
  section,
  sequence = {},
  title,
  type = "website",
}: {
  readonly author?: PageAuthor | undefined
  readonly dates?: PostDates | undefined
  readonly description?: string | undefined
  readonly image?: ShareImage | undefined
  readonly locale?: SupportedLocale | undefined
  readonly pathname: string
  readonly robots?: string | undefined
  readonly section?: string | undefined
  readonly sequence?: PageSequence | undefined
  readonly title?: string | undefined
  readonly type?: "article" | "profile" | "website"
}) => {
  const canonicalPath = localizePathname({ locale, pathname })
  const pageTitle = title === undefined ? APP_NAME : buildTitle({ locale, title })
  const shareTitle = title ?? APP_NAME
  const image = shareImage ?? socialImage({ canonicalPath, locale, section, title })
  const imageUrl = `${APP_URL}${image.path}`

  return {
    links: [
      ...localeLinks({ origin: APP_URL, pathname: canonicalPath }),
      ...sequenceLink({ locale, pathname: sequence.previous, rel: "prev" }),
      ...sequenceLink({ locale, pathname: sequence.next, rel: "next" }),
    ],
    meta: [
      { title: pageTitle },
      { content: description, name: "description" },
      ...(robots === undefined ? [] : [{ content: robots, name: "robots" }]),
      { content: APP_NAME, property: "og:site_name" },
      { content: shareTitle, property: "og:title" },
      { content: description, property: "og:description" },
      { content: type, property: "og:type" },
      { content: `${APP_URL}${canonicalPath}`, property: "og:url" },
      { content: toOpenGraphLocale(locale), property: "og:locale" },
      ...(section === undefined ? [] : [{ content: section, property: "article:section" }]),
      ...(dates === undefined ? [] : articleTimes(dates)),
      ...(author === undefined ? [] : authorMeta({ author, locale })),
      { content: imageUrl, property: "og:image" },
      { content: image.type, property: "og:image:type" },
      { content: String(image.width), property: "og:image:width" },
      { content: String(image.height), property: "og:image:height" },
      { content: image.alt, property: "og:image:alt" },
      { content: SOCIAL_IMAGE.TWITTER_CARD, name: "twitter:card" },
      { content: shareTitle, name: "twitter:title" },
      { content: description, name: "twitter:description" },
      { content: imageUrl, name: "twitter:image" },
      { content: image.alt, name: "twitter:image:alt" },
    ],
  }
}

export interface PageLoaderData {
  readonly locale: SupportedLocale
  readonly metadata: { readonly description: string; readonly title: string }
}

export const pageHead =
  (pathname: string) =>
  ({ loaderData }: { loaderData?: PageLoaderData | undefined }) =>
    buildPageHead({ ...loaderData?.metadata, locale: loaderData?.locale, pathname })

export type StructuredDataNode = Record<string, unknown>

export const SCHEMA_CONTEXT = "https://schema.org"

export const SCHEMA_AVAILABILITY = {
  IN_STOCK: `${SCHEMA_CONTEXT}/InStock`,
} as const

export const SCHEMA_APPLICATION_CATEGORY = {
  DEVELOPER: "DeveloperApplication",
} as const

export const SCHEMA_ITEM_CONDITION = {
  NEW: `${SCHEMA_CONTEXT}/NewCondition`,
} as const

export const SCHEMA_RETURN_POLICY = {
  FINITE_RETURN_WINDOW: `${SCHEMA_CONTEXT}/MerchantReturnFiniteReturnWindow`,
  FREE_RETURN: `${SCHEMA_CONTEXT}/FreeReturn`,
  FULL_REFUND: `${SCHEMA_CONTEXT}/FullRefund`,
} as const

export const ORGANIZATION_ID = `${APP_URL}/#organization`

export const ORGANIZATION: StructuredDataNode = {
  "@id": ORGANIZATION_ID,
  "@type": "Organization",
  email: CONTACT_EMAIL,
  logo: {
    "@type": "ImageObject",
    height: ORGANIZATION_LOGO.SIZE,
    url: `${APP_URL}${ORGANIZATION_LOGO.PATH}`,
    width: ORGANIZATION_LOGO.SIZE,
  },
  name: APP_NAME,
  sameAs: [APP_GITHUB_OWNER_URL, APP_INSTAGRAM_URL],
  url: APP_URL,
}

export const ORGANIZATION_REFERENCE: StructuredDataNode = { "@id": ORGANIZATION_ID, "@type": "Organization", name: APP_NAME, url: APP_URL }

export interface BreadcrumbItem {
  readonly name: string
  readonly pathname: string
}

export const HOME_BREADCRUMB: BreadcrumbItem = { name: APP_NAME, pathname: ROUTES.HOME }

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

export const toStructuredDataHtml = (data: StructuredDataNode): { __html: string } => ({
  __html: toScriptJson(data),
})

export const WEBSITE_ID = `${APP_URL}/#website`

const WEBSITE: StructuredDataNode = {
  "@id": WEBSITE_ID,
  "@type": "WebSite",
  name: APP_NAME,
  publisher: { "@id": ORGANIZATION_ID },
  url: absoluteUrl(APP_URL, ROUTES.HOME),
}

export const SITE_STRUCTURED_DATA_HTML = toStructuredDataHtml({ "@context": SCHEMA_CONTEXT, "@graph": [ORGANIZATION, WEBSITE] })

export const WEB_PAGE_TYPE = {
  COLLECTION: "CollectionPage",
  WEB_PAGE: "WebPage",
} as const

export type WebPageType = (typeof WEB_PAGE_TYPE)[keyof typeof WEB_PAGE_TYPE]

interface WebPageStructuredDataInput {
  readonly about?: readonly StructuredDataNode[]
  readonly breadcrumb: string
  readonly description: string
  readonly locale: SupportedLocale
  readonly mainEntity?: StructuredDataNode | undefined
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
        ...(mainEntity === undefined ? {} : { mainEntity }),
        name: title,
        url,
      },
      breadcrumbList({ baseUrl: APP_URL, items: [HOME_BREADCRUMB, ...parents, { name: breadcrumb, pathname }], locale }),
      ...about,
    ],
  }
}

export const buildWebPageStructuredDataHtml = (input: WebPageStructuredDataInput): { __html: string } =>
  toStructuredDataHtml(buildWebPageStructuredData(input))
