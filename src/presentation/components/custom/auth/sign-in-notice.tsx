import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AUTH_ERRORS, authErrorKeyFromSearch } from "~/src/integrations/better-auth/auth.errors"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { SessionEnded } from "~/src/presentation/components/custom/auth/session-ended"

const route = getRouteApi("/auth/sign-in")

export const SignInNotice = (): JSX.Element | undefined => {
  const t = useTranslations("auth.errors")

  const { error } = route.useSearch()

  const errorKey = authErrorKeyFromSearch(error)

  if (errorKey === undefined) {
    return
  }

  if (errorKey === AUTH_ERRORS.SESSION_EXPIRED) {
    return <SessionEnded />
  }

  return <AuthError message={t(errorKey)} />
}
