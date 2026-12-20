import { useQuery } from "@tanstack/react-query"

import { getCurrentSessionQuery } from "~/src/modules/session/use-cases/get-current-session"

export const useRole = () => useQuery({ ...getCurrentSessionQuery, enabled: false, select: (session) => session?.user.role }).data
