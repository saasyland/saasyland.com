import type { JSX } from "react"

import { useQuery } from "@tanstack/react-query"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const SessionZone = (): JSX.Element => (
  <p data-testid="session-zone">{useQuery({ ...getCurrentSessionQuery, enabled: false }).data?.user.timezone}</p>
)
