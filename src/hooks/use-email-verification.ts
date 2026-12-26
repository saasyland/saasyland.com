import { type Query, useQuery } from "@tanstack/react-query"

import { type CurrentSession, awaitsConfirmation } from "~/src/modules/session/session.email-confirmation"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { VERIFICATION_POLL_MS } from "~/src/modules/verification/verification.constants"

interface EmailVerification {
  readonly confirmed: boolean
  readonly unconfirmedEmail?: string
}

interface EmailVerificationOptions {
  readonly awaitsSignIn?: boolean
}

export const useEmailVerification = ({ awaitsSignIn = false }: EmailVerificationOptions = {}): EmailVerification => {
  const isAwaiting = ({ state }: Pick<Query<CurrentSession>, "state">): boolean => awaitsConfirmation({ awaitsSignIn, state })

  const { data } = useQuery({
    ...getCurrentSessionQuery,
    refetchInterval: (query) => (isAwaiting(query) ? VERIFICATION_POLL_MS : false),
    refetchOnWindowFocus: isAwaiting,
  })

  if (data?.user.emailVerified === false) {
    return { confirmed: false, unconfirmedEmail: data.user.email }
  }

  return { confirmed: data?.user.emailVerified === true }
}
