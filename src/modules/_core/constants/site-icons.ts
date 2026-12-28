import { HTTP } from "~/src/modules/_core/constants/http"
import { SEO } from "~/src/modules/_core/constants/seo"
import { THEME } from "~/src/modules/_core/constants/theme"
import { WEB_MANIFEST } from "~/src/modules/_core/constants/web-manifest"
import { iconSizes } from "~/src/modules/_core/utils/seo"

import { APP_LOGO_PATH } from "~/src/presentation/branding"

const APPLE_TOUCH = { PATH: `/apple-touch-icon.${SEO.SOCIAL_IMAGE.FORMAT}`, SIZE: 180 } as const

const FAVICON = {
  PATH: "/favicon.ico",
  SIZE: { DESKTOP: 32, SEARCH_RESULT: 48, TAB: 16 },
  TYPE: HTTP.CONTENT_TYPE.ICO,
} as const

const SVG = { PATH: "/icon.svg", TYPE: HTTP.CONTENT_TYPE.SVG } as const

export const SITE_ICONS = {
  APPLE_TOUCH,
  FAVICON,
  LINKS: [
    { href: FAVICON.PATH, rel: "icon", sizes: iconSizes(FAVICON.SIZE.SEARCH_RESULT) },
    { href: SVG.PATH, rel: "icon", type: SVG.TYPE },
    { href: APPLE_TOUCH.PATH, rel: "apple-touch-icon" },
    { href: WEB_MANIFEST.PATH, rel: "manifest" },
  ],
  SVG,
  SVG_CONTENT: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><style>path{fill:${THEME.COLORS.light.foreground}}@media (prefers-color-scheme:dark){path{fill:${THEME.COLORS.dark.foreground}}}</style><path d="${APP_LOGO_PATH}"/></svg>\n`,
  THEME_COLOR_META: Object.entries(THEME.COLORS).map(([scheme, { background }]) => ({
    content: background,
    media: `(prefers-color-scheme: ${scheme})`,
    name: "theme-color",
  })),
} as const
