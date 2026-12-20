import { getRouteApi } from "@tanstack/react-router"

import { emailSchema } from "~/src/integrations/better-auth/auth.zod"

import { VERIFY_EMAIL_STATUS, type VerifyEmailStatus } from "~/src/modules/verification/verification.constants"
import { verifyEmailStatus } from "~/src/modules/verification/verification.utils"

import { useEmailVerification } from "~/src/hooks/use-email-verification"

const routeApi = getRouteApi("/auth/verify-email")

interface VerifyEmailState {
  readonly address: string
  readonly resentOnSignIn: boolean
  readonly signedIn: boolean
  readonly status: VerifyEmailStatus
  readonly unconfirmedEmail: string
}

export const useVerifyEmailState = (): VerifyEmailState => {
  const { email, error = "", unverified = false, verified = false } = routeApi.useSearch()

  const { confirmed, unconfirmedEmail = "" } = useEmailVerification({ awaitsSignIn: true })
  const { data: linkedEmail = "" } = emailSchema.safeParse(email?.trim())

  const awaitsConfirmation = unconfirmedEmail.length > 0
  const signedIn = confirmed || awaitsConfirmation
  const status = verifyEmailStatus({ failed: error.length > 0, signedIn, verified })

  return {
    address: awaitsConfirmation ? unconfirmedEmail : linkedEmail,
    resentOnSignIn: status === VERIFY_EMAIL_STATUS.PENDING && unverified,
    signedIn,
    status,
    unconfirmedEmail,
  }
}
