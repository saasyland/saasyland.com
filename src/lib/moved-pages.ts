import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { canonicalizePathname, deLocalizePathname, extractLocaleFromPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { MOVED_PAGES, type MovedPage } from "~/src/data/moved-pages"

import { ROUTES } from "~/src/routes"

const CHANGELOG_DAY = new RegExp(String.raw`^${ROUTES.DOCS.PROJECT.CHANGELOG}/(?<date>\d{4}-\d{2}-\d{2})$`, "u")

export const findMovedPage = (pathname: string): MovedPage | undefined => {
  const page = deLocalizePathname(canonicalizePathname(pathname))
  const day = CHANGELOG_DAY.exec(page)?.groups?.["date"]

  if (day !== undefined) {
    return { from: page, hash: day, to: ROUTES.DOCS.PROJECT.CHANGELOG }
  }

  return MOVED_PAGES.find(({ from }) => from === page)
}

export const redirectToMovedPage = (url: URL, { hash = "", to }: MovedPage): Response => {
  const locale = extractLocaleFromPath(canonicalizePathname(url.pathname)) ?? I18N.DEFAULT_LOCALE
  const location = new URL(localizePathname({ locale, pathname: to }), url)

  location.search = url.search
  location.hash = hash

  return Response.redirect(location.href, HTTP_STATUS.MOVED_PERMANENTLY)
}
