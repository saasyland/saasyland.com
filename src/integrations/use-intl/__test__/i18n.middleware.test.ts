import { describe, expect, it } from "vite-plus/test"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { parseLocaleCookie, resolveLocale } from "~/src/integrations/use-intl/i18n.middleware"
import { localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP } from "~/src/modules/_core/constants/http"

import { createCookieHeader } from "~/src/lib/testing/lib/test-request"

import { ROUTES } from "~/src/routes"

const polishCookie = `${I18N.COOKIE_NAME}=pl-PL`

describe("locale resolution request boundary", () => {
  it.each([
    ["/@id/virtual:tanstack-start-dev-client-entry", "script"],
    ["/src/presentation/styles/globals.css", "style"],
    ["/@tanstack-start/styles.css?routes=__root__", "style"],
    ["/_build/app-A123.js", "script"],
    ["/favicon.ico", "image"],
    ["/fonts/display.woff2", "font"],
  ])("does not redirect %s or overwrite the document locale", (pathname, destination) => {
    const request = new Request(`https://example.com${pathname}`, {
      headers: { accept: "*/*", cookie: polishCookie, "sec-fetch-dest": destination },
    })

    expect(resolveLocale(request)).toStrictEqual({})
  })

  it.each(["empty", "worker", "unknown", "Document", ""])(
    "ignores non-document or malformed Fetch Metadata destination %j even when HTML is accepted",
    (destination) => {
      const request = new Request("https://example.com/", {
        headers: { accept: "text/html", cookie: polishCookie, "sec-fetch-dest": destination },
      })

      expect(resolveLocale(request)).toStrictEqual({})
    },
  )

  it.each(["document", "iframe", "frame"])("updates the locale for a %s navigation", (destination) => {
    const request = new Request("https://example.com/", {
      headers: { cookie: polishCookie, "sec-fetch-dest": destination },
    })

    expect(resolveLocale(request)).toStrictEqual({ setCookie: { name: I18N.COOKIE_NAME, value: I18N.DEFAULT_LOCALE } })
  })

  it.each(["text/html", "application/xhtml+xml", "application/json, text/html; q=0.9", "TEXT/HTML; charset=utf-8"])(
    "recognizes document Accept %j when Fetch Metadata is unavailable",
    (accept) => {
      const request = new Request("https://example.com/pl-PL/docs", { headers: { accept } })

      expect(resolveLocale(request)).toStrictEqual({ setCookie: { name: I18N.COOKIE_NAME, value: I18N.SUPPORTED_LOCALE.PL_PL } })
    },
  )

  it.each(["*/*", "text/css,*/*;q=0.1", "application/javascript", "application/json", "text/html-invalid", ""])(
    "ignores non-document Accept %j when Fetch Metadata is unavailable",
    (accept) => {
      const request = new Request("https://example.com/src/presentation/styles/globals.css", {
        headers: { accept, cookie: polishCookie },
      })

      expect(resolveLocale(request)).toStrictEqual({})
    },
  )

  it.each([
    ["/pl/_build/logo.svg", "image", "/pl-PL/_build/logo.svg"],
    ["/en-US", "empty", "/"],
    ["/en-US/features", "", "/features"],
    ["/features/", "document", "/features"],
    ["/de-DE/docs//", "", "/de-DE/docs"],
    ["/pl/", "document", "/pl-PL"],
  ])("redirects %s, whatever the request is for, to its canonical address for good", (pathname, destination, canonical) => {
    const request = new Request(`https://example.com${pathname}?ref=feed`, {
      headers: { accept: "*/*", cookie: polishCookie, "sec-fetch-dest": destination },
    })
    const { redirect } = resolveLocale(request)

    expect([redirect?.status, redirect?.headers.get("location")]).toStrictEqual([
      HTTP.STATUS.PERMANENT_REDIRECT,
      `https://example.com${canonical}?ref=feed`,
    ])
  })

  it.each(I18N.SUPPORTED_LOCALES)("redirects the short address of %s to its own", (locale) => {
    const { redirect } = resolveLocale(new Request(`https://example.com/${new Intl.Locale(locale).language}${ROUTES.REFUNDS}`))

    expect(redirect?.headers.get("location")).toBe(`https://example.com${localizePathname({ locale, pathname: ROUTES.REFUNDS })}`)
  })

  it("keeps the root address as it is", () => {
    expect(resolveLocale(new Request("https://example.com/", { headers: { accept: "*/*" } }))).toStrictEqual({})
  })

  it.each([HTTP.METHOD.GET, HTTP.METHOD.HEAD])("preserves headerless %s document requests and canonical redirects", (method) => {
    const response = resolveLocale(new Request("https://example.com/pl/docs?query=one", { method }))

    expect(response.redirect?.status).toBe(HTTP.STATUS.PERMANENT_REDIRECT)
    expect(response.redirect?.headers.get("location")).toBe("https://example.com/pl-PL/docs?query=one")
    expect(resolveLocale(new Request("https://example.com/pl-PL/docs", { method }))).toStrictEqual({
      setCookie: { name: I18N.COOKIE_NAME, value: I18N.SUPPORTED_LOCALE.PL_PL },
    })
  })

  it.each([HTTP.METHOD.POST, HTTP.METHOD.PUT, HTTP.METHOD.DELETE])("does not treat %s requests as locale navigations", (method) => {
    const request = new Request("https://example.com/pl/docs", {
      headers: { accept: "text/html", cookie: polishCookie, "sec-fetch-dest": "document" },
      method,
    })

    expect(resolveLocale(request)).toStrictEqual({})
  })

  it.each([
    "/api/auth/get-session",
    "/_serverFn/messages",
    "/media/abc.def/0195a2b4-6c8d-7e9f-8a0b-1c2d3e4f5a6b/master.m3u8",
    "/bundles/abc.def/1.0.0.tgz",
    ROUTES.SITEMAPS.INDEX,
    ROUTES.SITEMAPS.COURSES,
  ])("keeps locale cookies unchanged for %s even with document headers", (pathname) => {
    const request = new Request(`https://example.com${pathname}`, {
      headers: { accept: "text/html", cookie: polishCookie, "sec-fetch-dest": "document" },
    })

    expect(resolveLocale(request)).toStrictEqual({})
  })

  it("does not rewrite an already matching locale cookie", () => {
    const request = new Request("https://example.com/pl-PL/docs", {
      headers: { accept: "text/html", cookie: polishCookie, "sec-fetch-dest": "document" },
    })

    expect(resolveLocale(request)).toStrictEqual({})
  })
})

describe("locale cookie", () => {
  it("reads a supported locale from the locale cookie", () => {
    expect(parseLocaleCookie(createCookieHeader({ name: I18N.COOKIE_NAME, value: I18N.SUPPORTED_LOCALE.PL_PL }))).toBe(
      I18N.SUPPORTED_LOCALE.PL_PL,
    )
  })

  it.each([
    null,
    createCookieHeader({ name: I18N.COOKIE_NAME, value: "invalid" }),
    createCookieHeader({ name: "other", value: I18N.SUPPORTED_LOCALE.PL_PL }),
  ])("ignores a missing or unsupported locale cookie: %j", (cookie) => {
    expect(parseLocaleCookie(cookie)).toBeUndefined()
  })
})
