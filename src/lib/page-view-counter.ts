import { env } from "cloudflare:workers"

import {
  ANALYTICS_ENTRANCE,
  ANALYTICS_EVENT,
  ANALYTICS_FIELDS,
  ANALYTICS_TEXT_MAX_LENGTH,
  type AnalyticsEvent,
  type AnalyticsFields,
} from "~/src/integrations/cloudflare/analytics-engine.constants"
import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, shouldIgnorePath } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_METHOD } from "~/src/modules/_core/constants/api"
import { requestCountry } from "~/src/modules/_core/constants/country"
import { LICENSE_TIERS } from "~/src/modules/license/license.constants"

import { ROUTES } from "~/src/routes"

export const FETCH_METADATA = {
  DEST: "Sec-Fetch-Dest",
  MODE: "Sec-Fetch-Mode",
  SITE: "Sec-Fetch-Site",
} as const

export const FETCH_SITE = {
  CROSS_SITE: "cross-site",
  NONE: "none",
  SAME_ORIGIN: "same-origin",
} as const

const PREFETCH_HEADERS = ["Sec-Purpose", "Purpose"] as const

const CRAWLER = /bot|crawl|spider|slurp|lighthouse|headless|preview|monitor|scan/iu

const ENTRANCE_SITES = new Set<string>([FETCH_SITE.CROSS_SITE, FETCH_SITE.NONE])

const NO_SOURCE = { referrer: "", utmCampaign: "", utmMedium: "", utmSource: "" } as const

const UNSAFE_TEXT = /[^\w.-]/gu

const TIER_PARAM = "tier"

const REDIRECT_PARAM = "redirect"

const UNCOUNTED_SECTIONS = [ROUTES.ADMIN.INDEX, ROUTES.APP.INDEX] as const

const isWithin = (pathname: string, section: string): boolean => pathname === section || pathname.startsWith(`${section}/`)

export const isCountedPath = (pathname: string): boolean => {
  const path = deLocalizePathname(pathname)

  return !shouldIgnorePath(path) && !UNCOUNTED_SECTIONS.some((section) => isWithin(path, section))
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

const campaignText = (url: URL, param: string): string =>
  (url.searchParams.get(param) ?? "").toLowerCase().replaceAll(UNSAFE_TEXT, "").slice(0, ANALYTICS_TEXT_MAX_LENGTH)

const sourceOf = (request: Request, url: URL) => ({
  referrer: URL.parse(request.headers.get("Referer") ?? "")?.hostname ?? "",
  utmCampaign: campaignText(url, "utm_campaign"),
  utmMedium: campaignText(url, "utm_medium"),
  utmSource: campaignText(url, "utm_source"),
})

export const countryOf = (request: Request): string => requestCountry(request.headers) ?? ""

export const writeAnalyticsEvent = (event: AnalyticsEvent, fields: AnalyticsFields): void => {
  env.ANALYTICS.writeDataPoint({ blobs: ANALYTICS_FIELDS.map((field) => fields[field]), indexes: [event] })
}

export const countPageView = ({ locale, request }: { locale: SupportedLocale; request: Request }): void => {
  const url = new URL(request.url)
  if (!isBrowserNavigation(request) || !isCountedPath(url.pathname)) {
    return
  }

  const isEntrance = ENTRANCE_SITES.has(request.headers.get(FETCH_METADATA.SITE) ?? "")
  writeAnalyticsEvent(ANALYTICS_EVENT.PAGE_VIEW, {
    country: countryOf(request),
    entrance: isEntrance ? ANALYTICS_ENTRANCE.FIRST_PAGE : ANALYTICS_ENTRANCE.LATER_PAGE,
    host: url.host,
    locale,
    ...pageViewOf(url),
    ...(isEntrance ? sourceOf(request, url) : NO_SOURCE),
  })
}
