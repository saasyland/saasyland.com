import { getRouteApi } from "@tanstack/react-router"

import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import { verifyEmailStatus } from "~/src/modules/verification/verification.utils"

import { useEmailVerification } from "~/src/hooks/auth/use-email-verification"

import { ROUTES } from "~/src/routes"

const routeApi = getRouteApi(ROUTES.AUTH.VERIFY_EMAIL)

export const useVerifyEmailState = () => {
  const { email, error, unverified = false, verified = false } = routeApi.useSearch()

  const { confirmed, unconfirmedEmail } = useEmailVerification({ awaitsSignIn: true })

  const awaitsConfirmation = Boolean(unconfirmedEmail)
  const signedIn = confirmed || awaitsConfirmation
  const status = verifyEmailStatus({ failed: Boolean(error), signedIn, verified })

  return {
    address: unconfirmedEmail ?? email,
    resentOnSignIn: status === VERIFICATION.VERIFY_EMAIL_STATUS.PENDING && unverified,
    signedIn,
    status,
    unconfirmedEmail,
  }
}
