import "@tanstack/react-start/server-only"

import { I18N } from "~/src/integrations/use-intl/i18n.constants"
import { canonicalizePathname, isPagePath, localeOfPath } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { HTTP } from "~/src/modules/_core/constants/http"
import type { Http } from "~/src/modules/_core/types/http"

import { readCookie } from "~/src/lib/http/cookie"
import { isDocumentRequest, isReadRequest } from "~/src/lib/http/http"

export const parseLocaleCookie = (cookieHeader: string | null): I18n["locale"] | undefined => {
  const stored = readCookie({ header: cookieHeader, name: I18N.COOKIE_NAME })

  return I18N.SUPPORTED_LOCALES.find((locale) => locale === stored)
}

export const resolveLocale = (request: Request): { readonly redirect?: Response; readonly setCookie?: Http["cookie"] } => {
  const url = new URL(request.url)
  const { pathname } = url

  const isPage = isReadRequest(request) && isPagePath(pathname)
  const canonical = canonicalizePathname(pathname)

  if (isPage && canonical !== pathname) {
    url.pathname = canonical

    return { redirect: Response.redirect(url.href, HTTP.STATUS.PERMANENT_REDIRECT) }
  }

  const urlLocale = localeOfPath(pathname)
  const cookieLocale = parseLocaleCookie(request.headers.get("cookie")) ?? I18N.DEFAULT_LOCALE

  if (isPage && isDocumentRequest(request) && urlLocale !== cookieLocale) {
    return { setCookie: { name: I18N.COOKIE_NAME, value: urlLocale } }
  }

  return {}
}
