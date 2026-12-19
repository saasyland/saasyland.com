import { type Query, useQuery } from "@tanstack/react-query"

import { type getCurrentSession, getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { VERIFICATION_POLL_MS } from "~/src/modules/verification/verification.constants"

type CurrentSession = Awaited<ReturnType<typeof getCurrentSession>>

interface EmailVerification {
  readonly confirmed: boolean
  readonly unconfirmedEmail: string | undefined
}

interface EmailVerificationOptions {
  readonly awaitsSignIn?: boolean
}

export const awaitsConfirmation = ({
  awaitsSignIn,
  session,
}: {
  readonly awaitsSignIn: boolean
  readonly session: CurrentSession | undefined
}): boolean => session?.user.emailVerified === false || (awaitsSignIn && session === null)

export const useEmailVerification = ({ awaitsSignIn = false }: EmailVerificationOptions = {}): EmailVerification => {
  const isAwaiting = ({ state }: Pick<Query<CurrentSession>, "state">): boolean => awaitsConfirmation({ awaitsSignIn, session: state.data })

  const { data } = useQuery({
    ...getCurrentSessionQuery,
    refetchInterval: (query) => (isAwaiting(query) ? VERIFICATION_POLL_MS : false),
    refetchOnWindowFocus: isAwaiting,
  })

  if (data?.user.emailVerified === false) {
    return { confirmed: false, unconfirmedEmail: data.user.email }
  }

  return { confirmed: data?.user.emailVerified === true, unconfirmedEmail: undefined }
}
