import { canonicalizePathname, deLocalizePathname, localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { HTTP } from "~/src/modules/_core/constants/http"
import { MOVED_PAGES } from "~/src/modules/_core/constants/moved-pages"

type MovedPage = keyof typeof MOVED_PAGES

export const pageOfPath = (pathname: string): string => deLocalizePathname(canonicalizePathname(pathname))

export const isMovedPage = (page: string): page is MovedPage => Object.hasOwn(MOVED_PAGES, page)

export const redirectToSuccessor = ({ page, url }: { readonly page: MovedPage; readonly url: URL }): Response => {
  const { hash, pathname } = new URL(MOVED_PAGES[page], url)
  const locale = localeOfPath(canonicalizePathname(url.pathname))

  const location = new URL(localizePathname({ locale, pathname }), url)
  location.search = url.search
  location.hash = hash

  return Response.redirect(location.href, HTTP.STATUS.MOVED_PERMANENTLY)
}
