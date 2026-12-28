import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ROUTES } from "~/src/routes"

export const accountEmailLinks = (
  callbackURL: string,
): {
  readonly locale: I18n["locale"]
  readonly resetPasswordUrl: string
  readonly signInUrl: string
} => {
  const callback = new URL(callbackURL, getRequest().url)
  const locale = localeOfPath(callback.pathname)
  const signInUrl = new URL(localizePathname({ locale, pathname: ROUTES.AUTH.SIGN_IN }), getRequest().url)
  signInUrl.search = callback.search

  return {
    locale,
    resetPasswordUrl: new URL(localizePathname({ locale, pathname: ROUTES.AUTH.FORGOT_PASSWORD }), getRequest().url).toString(),
    signInUrl: signInUrl.toString(),
  }
}
