import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"
import { useTranslations } from "use-intl/react"

import { AUTH } from "~/src/integrations/better-auth/auth.constants"
import { authErrorKey } from "~/src/integrations/better-auth/auth.errors"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { SessionEnded } from "~/src/presentation/components/custom/auth/session-ended"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.SIGN_IN)

export const SignInNotice = (): JSX.Element | undefined => {
  const t = useTranslations("auth.errors")

  const { error } = route.useSearch()

  if (!error) {
    return
  }

  const errorKey = authErrorKey({ code: error })

  if (errorKey === AUTH.ERROR_MESSAGES.SESSION_EXPIRED) {
    return <SessionEnded />
  }

  return <AuthError message={t(errorKey)} />
}
