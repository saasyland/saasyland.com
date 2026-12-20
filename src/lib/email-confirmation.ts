import type { Query } from "@tanstack/react-query"

import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

export type CurrentSession = Awaited<ReturnType<typeof getCurrentSession>>

export const awaitsConfirmation = ({
  awaitsSignIn,
  session,
}: {
  readonly awaitsSignIn: boolean
  readonly session: Query<CurrentSession>["state"]["data"]
}): boolean => session?.user.emailVerified === false || (awaitsSignIn && session === null)
