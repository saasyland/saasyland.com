import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { getActiveSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { RevokeOtherSessions } from "~/src/presentation/components/custom/settings/revoke-other-sessions"
import { SessionRow } from "~/src/presentation/components/custom/settings/session-row"

export const SessionsCard = (): JSX.Element => {
  const sessions = useSuspenseQuery(getActiveSessionsQuery).data
  const currentSessionId = useSuspenseQuery(getCurrentSessionQuery).data?.session.id

  const current = sessions.filter(({ id }) => id === currentSessionId)
  const others = sessions.filter(({ id }) => id !== currentSessionId)

  return (
    <>
      <ul className="divide-y divide-border">
        {[...current, ...others].map((session) => (
          <SessionRow isCurrent={session.id === currentSessionId} key={session.id} session={session} />
        ))}
      </ul>
      <RevokeOtherSessions />
    </>
  )
}
