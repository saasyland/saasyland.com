import type { JSX } from "react"

import { useSuspenseQuery } from "@tanstack/react-query"

import { activeSessionsQuery } from "~/src/modules/session/use-cases/get-active-sessions"
import { currentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

import { RevokeOtherSessions } from "~/src/presentation/components/custom/settings/revoke-other-sessions"
import { SessionRow } from "~/src/presentation/components/custom/settings/session-row"

export const SessionsCard = (): JSX.Element => {
  const sessions = useSuspenseQuery(activeSessionsQuery).data
  const currentSessionId = useSuspenseQuery(currentSessionQuery).data?.session.id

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
