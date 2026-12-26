import { env } from "cloudflare:workers"

import { REDIRECT_PARAMETER } from "~/src/integrations/better-auth/auth.constants"
import {
  ANALYTICS_COLUMNS,
  ANALYTICS_ENTRANCE,
  ANALYTICS_EVENT,
  ANALYTICS_TEXT_MAX_LENGTH,
  type AnalyticsColumn,
  type AnalyticsEvent,
  type AnalyticsFields,
  CRAWLER_USER_AGENT,
  NO_TRAFFIC_SOURCE,
  PREFETCH_HEADERS,
  TIER_PARAMETER,
  UNCOUNTED_SECTIONS,
  UNSAFE_SOURCE_TEXT,
} from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, isPagePath } from "~/src/integrations/use-intl/i18n.paths"

import { FETCH_METADATA, FETCH_SITE, HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-events"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { logger } from "~/src/lib/errors/logger"
import { attempt } from "~/src/lib/errors/result"
import { isUnderPath } from "~/src/lib/navigation/under-path"

const ENTRANCE_SITES = new Set<string>([FETCH_SITE.CROSS_SITE, FETCH_SITE.NONE])

export const isCountedPath = (pathname: string): boolean => {
  const path = deLocalizePathname(pathname)

  return isPagePath(path) && !UNCOUNTED_SECTIONS.some((parent) => isUnderPath({ parent, path }))
}

export const tierOf = (url: URL): string => {
  const redirect = URL.parse(url.searchParams.get(REDIRECT_PARAMETER) ?? "", url.origin)
  const tier = url.searchParams.get(TIER_PARAMETER) ?? redirect?.searchParams.get(TIER_PARAMETER)

  return LICENSE_TIERS.find((known) => known === tier) ?? ""
}

export const pageViewOf = (url: URL): { readonly path: string; readonly tier: string } => ({
  path: deLocalizePathname(url.pathname),
  tier: tierOf(url),
})

const isCrawler = (request: Request): boolean => CRAWLER_USER_AGENT.test(request.headers.get("User-Agent") ?? "")

const isBrowserNavigation = (request: Request): boolean =>
  request.method === HTTP_METHOD.GET &&
  request.headers.get(FETCH_METADATA.DEST) === "document" &&
  request.headers.get(FETCH_METADATA.MODE) === "navigate" &&
  !PREFETCH_HEADERS.some((name) => request.headers.has(name)) &&
  !isCrawler(request)

const campaignText = ({ param, url }: { readonly param: string; readonly url: URL }): string =>
  (url.searchParams.get(param) ?? "").toLowerCase().replaceAll(UNSAFE_SOURCE_TEXT, "").slice(0, ANALYTICS_TEXT_MAX_LENGTH)

const sourceOf = ({ request, url }: { readonly request: Request; readonly url: URL }) => ({
  referrer: URL.parse(request.headers.get("Referer") ?? "")?.hostname ?? "",
  utmCampaign: campaignText({ param: "utm_campaign", url }),
  utmMedium: campaignText({ param: "utm_medium", url }),
  utmSource: campaignText({ param: "utm_source", url }),
})

export const writeAnalyticsEvent = ({ event, fields }: { readonly event: AnalyticsEvent; readonly fields: AnalyticsFields }): void => {
  const columns: Readonly<Record<AnalyticsColumn, string>> = { ...fields, event }

  const written = attempt(() => {
    env.ANALYTICS.writeDataPoint({ blobs: ANALYTICS_COLUMNS.map((column) => columns[column]), indexes: [fields.host] })
  })

  if (written.ok) {
    return
  }

  logger.error({ error: written.error, event: LOG_EVENT.ANALYTICS.WRITE })
}

export const countPageView = ({ locale, request }: { readonly locale: SupportedLocale; readonly request: Request }): void => {
  const url = new URL(request.url)
  if (isBrowserNavigation(request) && isCountedPath(url.pathname)) {
    const isEntrance = ENTRANCE_SITES.has(request.headers.get(FETCH_METADATA.SITE) ?? "")
    writeAnalyticsEvent({
      event: ANALYTICS_EVENT.PAGE_VIEW,
      fields: {
        country: requestCountry(request.headers) ?? "",
        entrance: isEntrance ? ANALYTICS_ENTRANCE.FIRST_PAGE : ANALYTICS_ENTRANCE.LATER_PAGE,
        host: url.host,
        locale,
        ...pageViewOf(url),
        ...(isEntrance ? sourceOf({ request, url }) : NO_TRAFFIC_SOURCE),
      },
    })
  }
}
