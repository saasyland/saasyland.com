import "@tanstack/react-start/server-only"

import { I18N, type SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { canonicalizePathname, isPagePath, localeOfPath } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { readCookie } from "~/src/lib/http/cookie"
import { isDocumentRequest, isReadRequest } from "~/src/lib/http/http"

export const parseLocaleCookie = (cookieHeader: string | null): SupportedLocale | undefined => {
  const stored = readCookie({ header: cookieHeader, name: I18N.COOKIE_NAME })

  return I18N.SUPPORTED_LOCALES.find((locale) => locale === stored)
}

export const resolveLocale = (
  request: Request,
): { readonly redirect?: Response; readonly setCookie?: { readonly name: string; readonly value: string } } => {
  const url = new URL(request.url)
  const { pathname } = url

  const isPage = isReadRequest(request) && isPagePath(pathname)
  const canonical = canonicalizePathname(pathname)

  if (isPage && canonical !== pathname) {
    url.pathname = canonical

    return { redirect: Response.redirect(url.href, HTTP_STATUS.PERMANENT_REDIRECT) }
  }

  const urlLocale = localeOfPath(pathname)
  const cookieLocale = parseLocaleCookie(request.headers.get("cookie")) ?? I18N.DEFAULT_LOCALE

  if (isPage && isDocumentRequest(request) && urlLocale !== cookieLocale) {
    return { setCookie: { name: I18N.COOKIE_NAME, value: urlLocale } }
  }

  return {}
}
