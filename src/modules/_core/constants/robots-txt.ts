import { APP_URL } from "~/src/presentation/branding"
import { ROUTES } from "~/src/routes"

export const ROBOTS_TXT = {
  ANY_AGENT: "*",
  NON_PRODUCTION: "User-agent: *\nDisallow: /*\n",
  PRODUCTION: `User-agent: *\nAllow: /\nDisallow: /_landing\nDisallow: /_site\n\nSitemap: ${APP_URL}${ROUTES.SITEMAPS.INDEX}\n`,
} as const
