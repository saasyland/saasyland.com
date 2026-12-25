import { env } from "cloudflare:workers"

import {
  ANALYTICS_COLUMNS,
  ANALYTICS_ENTRANCE,
  ANALYTICS_EVENT,
  ANALYTICS_TEXT_MAX_LENGTH,
  type AnalyticsColumn,
  type AnalyticsEvent,
  type AnalyticsFields,
} from "~/src/integrations/cloudflare/analytics-engine.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, shouldIgnorePath } from "~/src/integrations/use-intl/i18n.paths"

import { FETCH_METADATA, FETCH_SITE, HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { requestCountry } from "~/src/modules/_core/utils/country"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { ROUTES } from "~/src/routes"

const PREFETCH_HEADERS = ["Sec-Purpose", "Purpose"] as const

const CRAWLER = /bot|crawl|spider|slurp|lighthouse|headless|preview|monitor|scan/iu

const ENTRANCE_SITES = new Set<string>([FETCH_SITE.CROSS_SITE, FETCH_SITE.NONE])

const NO_SOURCE = { referrer: "", utmCampaign: "", utmMedium: "", utmSource: "" } as const

const UNSAFE_TEXT = /[^\w.-]/gu

const TIER_PARAM = "tier"

const REDIRECT_PARAM = "redirect"

const UNCOUNTED_SECTIONS = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX] as const

const isWithin = ({ pathname, section }: { readonly pathname: string; readonly section: string }): boolean =>
  pathname === section || pathname.startsWith(`${section}/`)

export const isCountedPath = (pathname: string): boolean => {
  const path = deLocalizePathname(pathname)

  return !shouldIgnorePath(path) && !UNCOUNTED_SECTIONS.some((section) => isWithin({ pathname: path, section }))
}

export const tierOf = (url: URL): string => {
  const redirect = URL.parse(url.searchParams.get(REDIRECT_PARAM) ?? "", url.origin)
  const tier = url.searchParams.get(TIER_PARAM) ?? redirect?.searchParams.get(TIER_PARAM)

  return LICENSE_TIERS.find((known) => known === tier) ?? ""
}

export const pageViewOf = (url: URL): { readonly path: string; readonly tier: string } => ({
  path: deLocalizePathname(url.pathname),
  tier: tierOf(url),
})

const isCrawler = (request: Request): boolean => CRAWLER.test(request.headers.get("User-Agent") ?? "")

const isBrowserNavigation = (request: Request): boolean =>
  request.method === HTTP_METHOD.GET &&
  request.headers.get(FETCH_METADATA.DEST) === "document" &&
  request.headers.get(FETCH_METADATA.MODE) === "navigate" &&
  !PREFETCH_HEADERS.some((name) => request.headers.has(name)) &&
  !isCrawler(request)

const campaignText = ({ param, url }: { readonly param: string; readonly url: URL }): string =>
  (url.searchParams.get(param) ?? "").toLowerCase().replaceAll(UNSAFE_TEXT, "").slice(0, ANALYTICS_TEXT_MAX_LENGTH)

const sourceOf = ({ request, url }: { readonly request: Request; readonly url: URL }) => ({
  referrer: URL.parse(request.headers.get("Referer") ?? "")?.hostname ?? "",
  utmCampaign: campaignText({ param: "utm_campaign", url }),
  utmMedium: campaignText({ param: "utm_medium", url }),
  utmSource: campaignText({ param: "utm_source", url }),
})

export const countryOf = (request: Request): string => requestCountry(request.headers) ?? ""

export const writeAnalyticsEvent = ({ event, fields }: { readonly event: AnalyticsEvent; readonly fields: AnalyticsFields }): void => {
  const columns: Readonly<Record<AnalyticsColumn, string>> = { ...fields, event }

  env.ANALYTICS.writeDataPoint({ blobs: ANALYTICS_COLUMNS.map((column) => columns[column]), indexes: [fields.host] })
}

export const countPageView = ({ locale, request }: { readonly locale: SupportedLocale; readonly request: Request }): Promise<void> => {
  const url = new URL(request.url)
  if (isBrowserNavigation(request) && isCountedPath(url.pathname)) {
    const isEntrance = ENTRANCE_SITES.has(request.headers.get(FETCH_METADATA.SITE) ?? "")
    writeAnalyticsEvent({
      event: ANALYTICS_EVENT.PAGE_VIEW,
      fields: {
        country: countryOf(request),
        entrance: isEntrance ? ANALYTICS_ENTRANCE.FIRST_PAGE : ANALYTICS_ENTRANCE.LATER_PAGE,
        host: url.host,
        locale,
        ...pageViewOf(url),
        ...(isEntrance ? sourceOf({ request, url }) : NO_SOURCE),
      },
    })
  }

  return Promise.resolve()
}
