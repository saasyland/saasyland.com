import { getRouteApi } from "@tanstack/react-router"

import { authZodSchemas } from "~/src/integrations/better-auth/auth.zod"

import { VERIFICATION } from "~/src/modules/verification/verification.constants"
import { verifyEmailStatus } from "~/src/modules/verification/verification.utils"

import { useEmailVerification } from "~/src/hooks/auth/use-email-verification"

const routeApi = getRouteApi("/auth/verify-email")

export const useVerifyEmailState = () => {
  const { email, error, unverified = false, verified = false } = routeApi.useSearch()

  const { confirmed, unconfirmedEmail } = useEmailVerification({ awaitsSignIn: true })

  const awaitsConfirmation = Boolean(unconfirmedEmail)
  const signedIn = confirmed || awaitsConfirmation
  const status = verifyEmailStatus({ failed: Boolean(error), signedIn, verified })

  return {
    address: unconfirmedEmail ?? authZodSchemas.email.safeParse(email?.trim()).data,
    resentOnSignIn: status === VERIFICATION.VERIFY_EMAIL_STATUS.PENDING && unverified,
    signedIn,
    status,
    unconfirmedEmail,
  }
}
