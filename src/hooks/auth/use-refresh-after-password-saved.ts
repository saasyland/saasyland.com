import { useQueryClient } from "@tanstack/react-query"

import { ACCOUNT } from "~/src/modules/account/account.constants"
import { SESSION } from "~/src/modules/session/session.constants"

export const useRefreshAfterPasswordSaved = () => {
  const queryClient = useQueryClient()

  return async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: SESSION.QUERY_KEYS.ALL }),
      queryClient.invalidateQueries({ queryKey: ACCOUNT.QUERY_KEYS.ALL }),
    ])
  }
}
