import { I18N } from "~/src/integrations/use-intl/i18n.config"
import { canonicalizePathname, deLocalizePathname, extractLocaleFromPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP_STATUS } from "~/src/modules/_core/constants/api"

import { MOVED_PAGES, type MovedPage } from "~/src/data/moved-pages"

export const findMovedPage = (pathname: string): MovedPage | undefined => {
  const page = deLocalizePathname(canonicalizePathname(pathname))

  return MOVED_PAGES.find(({ from }) => from === page)
}

export const redirectToMovedPage = ({
  movedPage: { hash = "", to },
  url,
}: {
  readonly movedPage: MovedPage
  readonly url: URL
}): Response => {
  const locale = extractLocaleFromPath(canonicalizePathname(url.pathname)) ?? I18N.DEFAULT_LOCALE
  const location = new URL(localizePathname({ locale, pathname: to }), url)

  location.search = url.search
  location.hash = hash

  return Response.redirect(location.href, HTTP_STATUS.MOVED_PERMANENTLY)
}
