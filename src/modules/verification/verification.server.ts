import "@tanstack/react-start/server-only"

import { getRequest } from "@tanstack/react-start/server"

import { localeOfPath, localizePathname } from "~/src/integrations/use-intl/i18n.paths"
import type { I18n } from "~/src/integrations/use-intl/i18n.types"

import { ROUTES } from "~/src/routes"

export const verifyEmailLink = ({
  callbackURL,
  token,
}: {
  readonly callbackURL: string
  readonly token: string
}): {
  readonly locale: I18n["locale"]
  readonly verifyUrl: string
} => {
  const callback = new URL(callbackURL, getRequest().url)
  const locale = localeOfPath(callback.pathname)
  const verifyUrl = new URL(localizePathname({ locale, pathname: ROUTES.AUTH.VERIFY_EMAIL }), getRequest().url)
  verifyUrl.search = callback.search
  verifyUrl.searchParams.set("token", token)

  return { locale, verifyUrl: verifyUrl.toString() }
}
