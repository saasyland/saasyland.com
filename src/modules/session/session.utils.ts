import type { Query } from "@tanstack/react-query"

import { SESSION } from "~/src/modules/session/session.constants"
import type { Session } from "~/src/modules/session/session.types"

const nameIn = ({
  patterns,
  userAgent,
}: {
  readonly patterns: readonly { readonly name: string; readonly pattern: RegExp }[]
  readonly userAgent: string
}): string | undefined => patterns.find(({ pattern }) => pattern.test(userAgent))?.name

export const sessionDevice = (session: Pick<Session["select"], "userAgent">) => {
  const userAgent = session.userAgent ?? ""

  return {
    browser: nameIn({ patterns: SESSION.BROWSERS, userAgent }),
    isMobile: SESSION.MOBILE_USER_AGENT_PATTERN.test(userAgent),
    os: nameIn({ patterns: SESSION.SYSTEMS, userAgent }),
  }
}

export const awaitsConfirmation = ({
  awaitsSignIn,
  state,
}: {
  readonly awaitsSignIn: boolean
  readonly state: Pick<Query<Session["current"]>["state"], "data" | "dataUpdatedAt">
}): boolean => {
  if (state.data) {
    return !state.data.user.emailVerified
  }

  return awaitsSignIn && state.dataUpdatedAt > 0
}
