import { type Query, useQuery } from "@tanstack/react-query"

import type { Session } from "~/src/modules/session/session.types"
import { awaitsConfirmation } from "~/src/modules/session/session.utils"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"
import { VERIFICATION } from "~/src/modules/verification/verification.constants"

export const useEmailVerification = ({
  awaitsSignIn = false,
}: {
  readonly awaitsSignIn?: boolean
} = {}) => {
  const isAwaiting = ({ state }: Pick<Query<Session["current"]>, "state">): boolean => awaitsConfirmation({ awaitsSignIn, state })

  const { data } = useQuery({
    ...getCurrentSessionQuery,
    refetchInterval: (query) => (isAwaiting(query) ? VERIFICATION.POLL_MS : false),
    refetchOnWindowFocus: isAwaiting,
  })

  if (data?.user.emailVerified === false) {
    return { confirmed: false, unconfirmedEmail: data.user.email }
  }

  return { confirmed: data?.user.emailVerified === true }
}
