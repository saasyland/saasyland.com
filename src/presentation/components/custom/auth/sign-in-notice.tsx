import type { JSX } from "react"

import { getRouteApi } from "@tanstack/react-router"

import { ERROR_CODES } from "~/src/modules/_core/constants/error-codes"
import { AppError } from "~/src/modules/_core/utils/errors"

import { useErrorMessage } from "~/src/hooks/intl/use-error-message"

import { AuthError } from "~/src/presentation/components/custom/auth/auth-error"
import { SessionEnded } from "~/src/presentation/components/custom/auth/session-ended"

import { ROUTES } from "~/src/routes"

const route = getRouteApi(ROUTES.AUTH.SIGN_IN)

export const SignInNotice = (): JSX.Element | undefined => {
  const errorMessage = useErrorMessage()

  const { error } = route.useSearch()

  if (error === ERROR_CODES.SESSION_EXPIRED.code) {
    return <SessionEnded />
  }

  if (error) {
    return <AuthError message={errorMessage(new AppError({ code: error.toUpperCase() }))} />
  }
}
