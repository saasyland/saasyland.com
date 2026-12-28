import { env } from "cloudflare:workers"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import type { AnalyticsEngine } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.types"
import { deLocalizePathname, isPagePath } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { LICENSE } from "~/src/modules/license/license.constants"

import { logger } from "~/src/lib/errors/logger"
import { attempt } from "~/src/lib/errors/result"
import { isUnderPath } from "~/src/lib/navigation/under-path"

const ENTRANCE_SITES = new Set<string>([HTTP.FETCH_SITE.CROSS_SITE, HTTP.FETCH_SITE.NONE])

export const isCountedPath = (pathname: string): boolean => {
  const path = deLocalizePathname(pathname)

  return isPagePath(path) && !ANALYTICS_ENGINE.UNCOUNTED_SECTIONS.some((parent) => isUnderPath({ parent, path }))
}

export const tierOf = (url: URL): string => {
  const redirect = URL.parse(url.searchParams.get(AUTH.REDIRECT_PARAMETER) ?? "", url.origin)
  const tier = url.searchParams.get(ANALYTICS_ENGINE.TIER_PARAMETER) ?? redirect?.searchParams.get(ANALYTICS_ENGINE.TIER_PARAMETER)

  return LICENSE.TIERS.find((known) => known === tier) ?? ""
}

export const pageViewOf = (url: URL): { readonly path: string; readonly tier: string } => ({
  path: deLocalizePathname(url.pathname),
  tier: tierOf(url),
})

const isCrawler = (request: Request): boolean => ANALYTICS_ENGINE.CRAWLER_USER_AGENT.test(request.headers.get("User-Agent") ?? "")

const isBrowserNavigation = (request: Request): boolean =>
  request.method === HTTP.METHOD.GET &&
  request.headers.get(HTTP.FETCH_METADATA.DEST) === "document" &&
  request.headers.get(HTTP.FETCH_METADATA.MODE) === "navigate" &&
  !ANALYTICS_ENGINE.PREFETCH_HEADERS.some((name) => request.headers.has(name)) &&
  !isCrawler(request)

const campaignText = ({ param, url }: { readonly param: string; readonly url: URL }): string =>
  (url.searchParams.get(param) ?? "")
    .toLowerCase()
    .replaceAll(ANALYTICS_ENGINE.UNSAFE_SOURCE_TEXT, "")
    .slice(0, ANALYTICS_ENGINE.TEXT_MAX_LENGTH)

const sourceOf = ({ request, url }: { readonly request: Request; readonly url: URL }) => ({
  referrer: URL.parse(request.headers.get("Referer") ?? "")?.hostname ?? "",
  utmCampaign: campaignText({ param: "utm_campaign", url }),
  utmMedium: campaignText({ param: "utm_medium", url }),
  utmSource: campaignText({ param: "utm_source", url }),
})

export const writeAnalyticsEvent = ({
  event,
  fields,
}: {
  readonly event: AnalyticsEngine["event"]
  readonly fields: AnalyticsEngine["fields"]
}): void => {
  const columns: Readonly<Record<AnalyticsEngine["column"], string>> = { ...fields, event }

  const written = attempt(() => {
    env.ANALYTICS.writeDataPoint({ blobs: ANALYTICS_ENGINE.COLUMNS.map((column) => columns[column]), indexes: [fields.host] })
  })

  if (written.ok) {
    return
  }

  logger.error({ error: written.error, event: LOG_EVENT.ANALYTICS.WRITE })
}

export const countPageView = ({ locale, request }: { readonly locale: I18n["locale"]; readonly request: Request }): void => {
  const url = new URL(request.url)
  if (isBrowserNavigation(request) && isCountedPath(url.pathname)) {
    const isEntrance = ENTRANCE_SITES.has(request.headers.get(HTTP.FETCH_METADATA.SITE) ?? "")
    writeAnalyticsEvent({
      event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW,
      fields: {
        country: requestCountry(request.headers) ?? "",
        entrance: isEntrance ? ANALYTICS_ENGINE.ENTRANCE.FIRST_PAGE : ANALYTICS_ENGINE.ENTRANCE.LATER_PAGE,
        host: url.host,
        locale,
        ...pageViewOf(url),
        ...(isEntrance ? sourceOf({ request, url }) : ANALYTICS_ENGINE.NO_TRAFFIC_SOURCE),
      },
    })
  }
}
