import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import type { SupportedLocale } from "~/src/integrations/use-intl/i18n.config"
import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"

import { ROUTES } from "~/src/routes"

interface VerifyEmailLink {
  readonly locale: SupportedLocale
  readonly verifyUrl: string
}

export const verifyEmailLink = ({ callbackURL, token }: { readonly callbackURL: string; readonly token: string }): VerifyEmailLink => {
  const callback = new URL(callbackURL, getRequest().url)
  const locale = localeOfPath(callback.pathname)
  const verifyUrl = new URL(localizePathname({ locale, pathname: ROUTES.AUTH.VERIFY_EMAIL }), getRequest().url)
  verifyUrl.search = callback.search
  verifyUrl.searchParams.set("token", token)

  return { locale, verifyUrl: verifyUrl.toString() }
}
