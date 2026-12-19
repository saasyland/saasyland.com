import { getRouteApi } from "@tanstack/react-router"

import { emailSchema } from "~/src/integrations/better-auth/auth.zod"

import { VERIFY_EMAIL_STATUS, type VerifyEmailStatus } from "~/src/modules/verification/verification.constants"
import { verifyEmailStatus } from "~/src/modules/verification/verification.utils"

import { useEmailVerification } from "~/src/hooks/use-email-verification"

const routeApi = getRouteApi("/auth/verify-email")

interface VerifyEmailState {
  readonly address: string | undefined
  readonly resentOnSignIn: boolean
  readonly signedIn: boolean
  readonly status: VerifyEmailStatus
  readonly unconfirmedEmail: string | undefined
}

export const useVerifyEmailState = (): VerifyEmailState => {
  const search = routeApi.useSearch()

  const { confirmed, unconfirmedEmail } = useEmailVerification({ awaitsSignIn: true })

  const signedIn = confirmed || unconfirmedEmail !== undefined
  const status = verifyEmailStatus({ failed: search.error !== undefined, signedIn, verified: search.verified === true })

  return {
    address: unconfirmedEmail ?? emailSchema.safeParse(search.email?.trim()).data,
    resentOnSignIn: status === VERIFY_EMAIL_STATUS.PENDING && search.unverified === true,
    signedIn,
    status,
    unconfirmedEmail,
  }
}
