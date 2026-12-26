import type { Query } from "@tanstack/react-query"

import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

export type CurrentSession = Awaited<ReturnType<typeof getCurrentSession>>

export const awaitsConfirmation = ({
  awaitsSignIn,
  state,
}: {
  readonly awaitsSignIn: boolean
  readonly state: Pick<Query<CurrentSession>["state"], "data" | "dataUpdatedAt">
}): boolean => {
  if (state.data) {
    return !state.data.user.emailVerified
  }

  return awaitsSignIn && state.dataUpdatedAt > 0
}
