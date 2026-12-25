import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ROUTES } from "~/src/routes"

const REFERER_HEADER = "referer"
const REDIRECT_PARAMETER = "redirect"

export const pageCallbackURL = (): string => {
  const request = getRequest()
  const page = URL.parse(request.headers.get(REFERER_HEADER) ?? "")

  if (page?.origin === new URL(request.url).origin) {
    const callback = localizePathname({ locale: localeOfPath(page.pathname), pathname: ROUTES.AUTH.CALLBACK })
    const redirect = page.searchParams.get(REDIRECT_PARAMETER)

    return redirect === null ? callback : `${callback}?${new URLSearchParams({ [REDIRECT_PARAMETER]: redirect }).toString()}`
  }

  return ROUTES.AUTH.CALLBACK
}
