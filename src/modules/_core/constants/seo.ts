import { IMAGES_PATH_PREFIX } from "~/src/platform/static-files"

import { CONTENT_TYPE } from "~/src/modules/_core/constants/api"

import { THEME } from "~/src/presentation/theme"

import { APP_GITHUB_OWNER_URL, APP_INSTAGRAM_URL, APP_LOGO_PATH, APP_NAME, APP_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const NOFOLLOW = "nofollow"

export const ROBOTS = {
  FULL_PREVIEWS: "max-image-preview:large, max-snippet:-1, max-video-preview:-1",
  NOINDEX: "noindex",
  NOINDEX_NOFOLLOW: "noindex, nofollow",
} as const

export const SOCIAL_IMAGE_DIRECTORY = `${IMAGES_PATH_PREFIX}og`

export const SOCIAL_IMAGE_FORMAT = "png"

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

export const SEARCH_SNIPPET_COLUMNS = {
  DESCRIPTION: 155,
  MIN_DESCRIPTION: 70,
  MIN_TITLE: 30,
  TITLE: 60,
} as const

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

export const WEBSITE_ID = `${APP_URL}/#website`

export const WEB_PAGE_TYPE = {
  COLLECTION: "CollectionPage",
  WEB_PAGE: "WebPage",
} as const

export type WebPageType = (typeof WEB_PAGE_TYPE)[keyof typeof WEB_PAGE_TYPE]

export const NON_PRODUCTION_ROBOTS_TXT = "User-agent: *\nDisallow: /*\n"

export const SVG_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><style>path{fill:${THEME.COLORS.light.foreground}}@media (prefers-color-scheme:dark){path{fill:${THEME.COLORS.dark.foreground}}}</style><path d="${APP_LOGO_PATH}"/></svg>\n`
