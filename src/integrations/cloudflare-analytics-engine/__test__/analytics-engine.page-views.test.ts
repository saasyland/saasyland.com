import { env } from "cloudflare:workers"

import { describe, expect, it, vi } from "vite-plus/test"

import { ANALYTICS_ENGINE } from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.constants"
import {
  countPageView,
  isCountedPath,
  pageViewOf,
  tierOf,
  writeAnalyticsEvent,
} from "~/src/integrations/cloudflare-analytics-engine/analytics-engine.page-views"
import { I18N } from "~/src/integrations/use-intl/i18n.constants"

import { HTTP } from "~/src/modules/_core/constants/http"
import { LOG_EVENT } from "~/src/modules/_core/constants/log-event"
import { LICENSE } from "~/src/modules/license/license.constants"

import { takeAnalyticsDataPoints } from "~/src/lib/testing/mocks/cloudflare"

import { ROUTES } from "~/src/routes"

const BROWSER = "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Safari/605.1.15"
const IP_ADDRESS = "203.0.113.7"
const ORIGIN = "https://saasyland.com"

const navigation = ({ headers = {}, url }: { readonly headers?: Record<string, string>; readonly url: string }): Request =>
  new Request(url, {
    headers: {
      [HTTP.HEADER.COUNTRY]: "PL",
      [HTTP.FETCH_METADATA.DEST]: "document",
      [HTTP.FETCH_METADATA.MODE]: "navigate",
      [HTTP.FETCH_METADATA.SITE]: HTTP.FETCH_SITE.CROSS_SITE,
      [HTTP.HEADER.IP_ADDRESS]: IP_ADDRESS,
      Referer: "https://www.google.com/search?q=saasy+land",
      "User-Agent": BROWSER,
      ...headers,
    },
  })

const signUpWithTier = (tier: string): URL => {
  const url = new URL(ROUTES.AUTH.SIGN_UP, ORIGIN)
  url.searchParams.set("redirect", `${ROUTES.APP.INDEX}?tier=${tier}`)

  return url
}

const PREVIEW_HOST = "preview.saasyland.com"

const fieldsOf = (blobs: AnalyticsEngineDataPoint["blobs"]) =>
  Object.fromEntries(ANALYTICS_ENGINE.COLUMNS.map((column, index) => [column, blobs?.[index]]))

const fieldsOfHost = (host: string) => ({
  country: "",
  entrance: ANALYTICS_ENGINE.ENTRANCE.FIRST_PAGE,
  host,
  locale: I18N.DEFAULT_LOCALE,
  path: ROUTES.HOME,
  referrer: "",
  tier: "",
  utmCampaign: "",
  utmMedium: "",
  utmSource: "",
})

describe(writeAnalyticsEvent, () => {
  it("indexes each event by its host, so Analytics Engine samples the sites that share the dataset apart, and keeps the event in a column", () => {
    writeAnalyticsEvent({ event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW, fields: fieldsOfHost(new URL(ORIGIN).host) })
    writeAnalyticsEvent({ event: ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED, fields: fieldsOfHost(PREVIEW_HOST) })

    const points = takeAnalyticsDataPoints()

    expect(points.map(({ indexes }) => indexes)).toStrictEqual([[new URL(ORIGIN).host], [PREVIEW_HOST]])
    expect(points.map(({ blobs }) => blobs?.at(-1))).toStrictEqual([
      ANALYTICS_ENGINE.EVENT.PAGE_VIEW,
      ANALYTICS_ENGINE.EVENT.CHECKOUT_STARTED,
    ])
  })

  it("logs an event that Analytics Engine refuses, and lets the page it counts go on", () => {
    const refusal = new TypeError("writeDataPoint(): Cumulative size of blobs exceeds 16384 bytes")
    const logged = vi.spyOn(console, "error").mockReturnValue()
    vi.spyOn(env.ANALYTICS, "writeDataPoint").mockImplementationOnce(() => {
      throw refusal
    })

    writeAnalyticsEvent({ event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW, fields: fieldsOfHost(PREVIEW_HOST) })

    expect(logged).toHaveBeenCalledExactlyOnceWith({ event: LOG_EVENT.ANALYTICS.WRITE }, refusal)
  })
})

describe(countPageView, () => {
  it("counts a visit from another site with its source, campaign, country and tier, and nothing that identifies the visitor", () => {
    const request = navigation({
      url: `https://saasyland.com/de-DE${ROUTES.AUTH.SIGN_UP}?redirect=%2Fapp%3Ftier%3Dcomplete&utm_source=News+Letter!&utm_medium=Email&utm_campaign=launch_2026`,
    })

    countPageView({ locale: I18N.SUPPORTED_LOCALE.DE_DE, request })

    const [point, ...others] = takeAnalyticsDataPoints()

    expect(others).toStrictEqual([])
    expect(fieldsOf(point?.blobs)).toStrictEqual({
      country: "PL",
      entrance: ANALYTICS_ENGINE.ENTRANCE.FIRST_PAGE,
      event: ANALYTICS_ENGINE.EVENT.PAGE_VIEW,
      host: "saasyland.com",
      locale: I18N.SUPPORTED_LOCALE.DE_DE,
      path: ROUTES.AUTH.SIGN_UP,
      referrer: "www.google.com",
      tier: LICENSE.TIER.COMPLETE,
      utmCampaign: "launch_2026",
      utmMedium: "email",
      utmSource: "newsletter",
    })
    expect(JSON.stringify(point)).not.toMatch(new RegExp(`${IP_ADDRESS}|Safari|search\\?q`, "u"))
  })

  it("counts a page a link inside the site loads from the Worker, such as one opened in a new tab, as a later page of a visit, without a source", () => {
    countPageView({
      locale: I18N.DEFAULT_LOCALE,
      request: navigation({
        headers: { [HTTP.FETCH_METADATA.SITE]: HTTP.FETCH_SITE.SAME_ORIGIN },
        url: "https://saasyland.com/docs?utm_source=ignored",
      }),
    })

    expect(fieldsOf(takeAnalyticsDataPoints()[0]?.blobs)).toMatchObject({
      entrance: ANALYTICS_ENGINE.ENTRANCE.LATER_PAGE,
      path: ROUTES.DOCS.INDEX,
      referrer: "",
      utmSource: "",
    })
  })

  it("counts a typed-in address as a visit without a referrer or country", () => {
    countPageView({
      locale: I18N.DEFAULT_LOCALE,
      request: navigation({
        headers: { [HTTP.HEADER.COUNTRY]: "", [HTTP.FETCH_METADATA.SITE]: HTTP.FETCH_SITE.NONE, Referer: "" },
        url: "https://saasyland.com/",
      }),
    })

    expect(fieldsOf(takeAnalyticsDataPoints()[0]?.blobs)).toMatchObject({
      country: "",
      entrance: ANALYTICS_ENGINE.ENTRANCE.FIRST_PAGE,
      referrer: "",
    })
  })

  it("counts a navigation that does not say where it came from as a later page of a visit", () => {
    const request = navigation({ url: "https://saasyland.com/blog" })
    request.headers.delete(HTTP.FETCH_METADATA.SITE)

    countPageView({ locale: I18N.DEFAULT_LOCALE, request })

    expect(fieldsOf(takeAnalyticsDataPoints()[0]?.blobs)).toMatchObject({ entrance: ANALYTICS_ENGINE.ENTRANCE.LATER_PAGE, referrer: "" })
  })

  it.each([
    {
      kind: "a crawler",
      request: navigation({ headers: { "User-Agent": "Mozilla/5.0 (compatible; Googlebot/2.1)" }, url: "https://saasyland.com/" }),
    },
    {
      kind: "Lighthouse",
      request: navigation({ headers: { "User-Agent": `${BROWSER} Chrome-Lighthouse` }, url: "https://saasyland.com/" }),
    },
    { kind: "a prefetch", request: navigation({ headers: { "Sec-Purpose": "prefetch" }, url: "https://saasyland.com/" }) },
    {
      kind: "a fetch from a script",
      request: navigation({
        headers: { [HTTP.FETCH_METADATA.DEST]: "empty", [HTTP.FETCH_METADATA.MODE]: "cors" },
        url: "https://saasyland.com/",
      }),
    },
    { kind: "a request without fetch metadata", request: new Request("https://saasyland.com/", { headers: { "User-Agent": BROWSER } }) },
    { kind: "a HEAD request", request: new Request("https://saasyland.com/", { method: HTTP.METHOD.HEAD }) },
    { kind: "the admin console", request: navigation({ url: `https://saasyland.com${ROUTES.ADMIN.ANALYTICS}` }) },
  ])("counts nothing for $kind", ({ request }) => {
    countPageView({ locale: I18N.DEFAULT_LOCALE, request })

    expect(takeAnalyticsDataPoints()).toStrictEqual([])
  })
})

describe(isCountedPath, () => {
  it.each([
    ROUTES.HOME,
    ROUTES.DOCS.INDEX,
    "/pl-PL/blog",
    ROUTES.AUTH.SIGN_UP,
    ROUTES.ADMIN.ANALYTICS.replace(ROUTES.ADMIN.INDEX, "/administration"),
  ])("counts the public page %s", (path) => {
    expect(isCountedPath(path)).toBe(true)
  })

  it.each([
    ROUTES.ADMIN.INDEX,
    ROUTES.ADMIN.ANALYTICS,
    ROUTES.APP.INDEX,
    "/de-DE/app/license",
    ROUTES.API.AUTH.VERIFY_EMAIL,
    "/media/video.m3u8",
  ])("leaves out %s, which is no public page", (path) => {
    expect(isCountedPath(path)).toBe(false)
  })
})

describe(pageViewOf, () => {
  it("keeps the path without its locale or query string, and the tier a pricing link chose", () => {
    const url = signUpWithTier(LICENSE.TIER.COMPLETE)
    url.pathname = `/de-DE${ROUTES.AUTH.SIGN_UP}`
    url.searchParams.set("token", "secret")

    expect(pageViewOf(url)).toStrictEqual({ path: ROUTES.AUTH.SIGN_UP, tier: LICENSE.TIER.COMPLETE })
  })

  it("reads a tier from the address itself and ignores one that is no tier", () => {
    expect(tierOf(new URL(`${ROUTES.HOME}?tier=${LICENSE.TIER.AGENCY}`, ORIGIN))).toBe(LICENSE.TIER.AGENCY)
    expect(tierOf(signUpWithTier("gold"))).toBe("")
    expect(tierOf(new URL(ROUTES.HOME, ORIGIN))).toBe("")
  })
})
