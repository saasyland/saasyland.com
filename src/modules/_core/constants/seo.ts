import { HTTP } from "~/src/modules/_core/constants/http"
import { STATIC_FILES } from "~/src/modules/_core/constants/static-files"
import { withUtf8Charset } from "~/src/modules/_core/utils/content-type"

import { APP_GITHUB_OWNER_URL, APP_INSTAGRAM_URL, APP_NAME, APP_URL, CONTACT_EMAIL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

const NODE_ID = {
  ORGANIZATION: `${APP_URL}/#organization`,
  WEBSITE: `${APP_URL}/#website`,
} as const

const ORGANIZATION_LOGO = {
  PATH: `${STATIC_FILES.PATH_PREFIX.IMAGES}logo.png`,
  SIZE: 512,
} as const

const ORGANIZATION = {
  "@id": NODE_ID.ORGANIZATION,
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
} as const

export const SEO = {
  HOME_BREADCRUMB: { name: APP_NAME, pathname: ROUTES.HOME },
  NODE_ID,
  NOFOLLOW: "nofollow",
  OPEN_GRAPH_TYPE: {
    ARTICLE: "article",
    PROFILE: "profile",
    WEBSITE: "website",
  },
  ORGANIZATION,
  ORGANIZATION_LOGO,
  ORGANIZATION_REFERENCE: {
    "@id": NODE_ID.ORGANIZATION,
    "@type": "Organization",
    name: APP_NAME,
    url: APP_URL,
  },
  ROBOTS: {
    FULL_PREVIEWS: "max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    NOINDEX: "noindex",
    NOINDEX_NOFOLLOW: "noindex, nofollow",
  },
  SCHEMA: {
    APPLICATION_CATEGORY: {
      DEVELOPER: "DeveloperApplication",
    },
    AVAILABILITY: {
      IN_STOCK: "https://schema.org/InStock",
    },
    CONTEXT: "https://schema.org",
    ITEM_CONDITION: {
      NEW: "https://schema.org/NewCondition",
    },
    RETURN_POLICY: {
      FINITE_RETURN_WINDOW: "https://schema.org/MerchantReturnFiniteReturnWindow",
      FREE_RETURN: "https://schema.org/FreeReturn",
      FULL_REFUND: "https://schema.org/FullRefund",
    },
  },
  SEARCH_SNIPPET_COLUMNS: {
    DESCRIPTION: 155,
    MIN_DESCRIPTION: 70,
    MIN_TITLE: 30,
    TITLE: 60,
  },
  SITEMAP_CONTENT_TYPE: withUtf8Charset(HTTP.CONTENT_TYPE.XML),
  SITE_STRUCTURED_DATA: {
    "@context": "https://schema.org",
    "@graph": [
      ORGANIZATION,
      {
        "@id": NODE_ID.WEBSITE,
        "@type": "WebSite",
        name: APP_NAME,
        publisher: { "@id": NODE_ID.ORGANIZATION },
        url: new URL(ROUTES.HOME, APP_URL).toString(),
      },
    ],
  },
  SOCIAL_IMAGE: {
    DIRECTORY: `${STATIC_FILES.PATH_PREFIX.IMAGES}og`,
    FORMAT: "png",
    HEIGHT: 630,
    SITE_PATH: `${STATIC_FILES.PATH_PREFIX.IMAGES}og/site.png`,
    TWITTER_CARD: "summary_large_image",
    TYPE: "image/png",
    WIDTH: 1200,
  },
  WEB_PAGE_TYPE: {
    COLLECTION: "CollectionPage",
    WEB_PAGE: "WebPage",
  },
} as const
