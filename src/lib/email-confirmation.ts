import type { getCurrentSession } from "~/src/modules/session/use-cases/get-current-session"

export type CurrentSession = Awaited<ReturnType<typeof getCurrentSession>>

export const awaitsConfirmation = ({
  awaitsSignIn,
  session,
}: {
  readonly awaitsSignIn: boolean
  readonly session: CurrentSession | undefined
}): boolean => session?.user.emailVerified === false || (awaitsSignIn && session === null)
