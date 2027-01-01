import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ROUTES } from "~/src/routes"

export const pageCallbackURL = (): string => {
  const request = getRequest()
  const page = URL.parse(request.headers.get(AUTH.REFERER_HEADER) ?? "")

  if (page?.origin === new URL(request.url).origin) {
    const callback = localizePathname({ locale: localeOfPath(page.pathname), pathname: ROUTES.AUTH.CALLBACK })
    const redirect = page.searchParams.get(AUTH.REDIRECT_PARAMETER)

    return redirect ? `${callback}?${new URLSearchParams({ [AUTH.REDIRECT_PARAMETER]: redirect })}` : callback
  }

  return ROUTES.AUTH.CALLBACK
}

export const verificationCallbackURL = (verificationLink: string): string => {
  const callbackURL = new URL(verificationLink).searchParams.get("callbackURL") ?? ROUTES.HOME

  return callbackURL === ROUTES.HOME ? pageCallbackURL() : callbackURL
}
