import type { LocationRewrite } from "@tanstack/react-router"
import { createIsomorphicFn } from "@tanstack/react-start"
import { getRequest } from "@tanstack/react-start/server"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { deLocalizePathname, localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

const withPathname = ({ pathname, url }: { readonly pathname: string; readonly url: URL }): URL => {
  const rewritten = new URL(url)
  rewritten.pathname = pathname

  return rewritten
}

export const getCurrentLocale = createIsomorphicFn()
  .server((): SupportedLocale => localeOfPath(new URL(getRequest().url).pathname))
  .client((): SupportedLocale => localeOfPath(globalThis.location.pathname))

export const localizeUrl = (url: URL): URL =>
  withPathname({ pathname: localizePathname({ locale: getCurrentLocale(), pathname: url.pathname }), url })

export const deLocalizeUrl = (url: URL): URL => withPathname({ pathname: deLocalizePathname(url.pathname), url })

export const LOCALE_REWRITE: LocationRewrite = {
  input: ({ url }) => deLocalizeUrl(url),
  output: ({ url }) => localizeUrl(url),
}
