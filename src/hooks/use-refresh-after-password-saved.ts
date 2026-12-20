import { useQueryClient } from "@tanstack/react-query"

import { ACCOUNT_QUERY_KEYS } from "~/src/modules/account/account.constants"
import { SESSION_QUERY_KEYS } from "~/src/modules/session/session.constants"

export const useRefreshAfterPasswordSaved = () => {
  const queryClient = useQueryClient()

  return async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: SESSION_QUERY_KEYS.ALL }),
      queryClient.invalidateQueries({ queryKey: ACCOUNT_QUERY_KEYS.ALL }),
    ])
  }
}
